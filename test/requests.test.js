import { before, after, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { connect } from '../server/database.js'
import { createApp } from '../server/app.js'
import { day } from '../server/domain.js'

let db, server, url, now
const form = {
  resource: 'Figma',
  days: 3,
  justification: 'Check the design tokens.',
}

before(async () => {
  db = await connect({ test: true })
  server = createApp(db.requests, () => new Date(now)).listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = 'http://127.0.0.1:' + server.address().port + '/api/requests'
})
beforeEach(async () => {
  now = Date.UTC(2026, 1, 1)
  await db.requests.deleteMany({})
})
after(async () => {
  server?.close()
  await db?.close()
})
async function call(user, method = 'GET', fields, id) {
  const response = await fetch(url + (id ? '/' + id : ''), {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Demo-User': user },
    body: JSON.stringify(fields),
  })
  return { status: response.status, data: await response.json() }
}
const submit = () => call('maya', 'POST', form)
const approve = (id) => call('alex', 'PATCH', { decision: 'Approved' }, id)

test('explains when the body is not JSON', async () => {
  const id = (await submit()).data._id
  for (const method of ['POST', 'PATCH']) {
    const response = await fetch(url + (method === 'PATCH' ? '/' + id : ''), {
      method,
      headers: { 'X-Demo-User': method === 'POST' ? 'maya' : 'alex' },
      body: JSON.stringify(
        method === 'POST' ? form : { decision: 'Approved' },
      ),
    })
    assert.equal(response.status, 400)
    assert.match((await response.json()).error, /Content-Type/)
  }
  assert.equal(await db.requests.countDocuments(), 1)
})

test('stores an employee request and scopes the employee list', async () => {
  const result = await call('maya', 'POST', {
    ...form,
    employee: 'sam',
    status: 'Active',
  })
  assert.equal(result.status, 201)
  assert.equal(result.data.status, 'Pending')
  assert.equal((await db.requests.findOne({})).employee, 'maya')
  assert.equal((await call('sam')).data.items.length, 0)
  assert.equal((await call('alex')).data.items.length, 1)
})
test('rejects invalid identity, wrong roles, invalid IDs and unknown records', async () => {
  assert.equal((await call('unknown')).status, 401)
  const anonymous = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
  })
  assert.equal(anonymous.status, 401)
  assert.equal((await call('alex', 'POST', form)).status, 403)
  const id = (await submit()).data._id
  assert.equal(
    (await call('maya', 'PATCH', { decision: 'Approved' }, id)).status,
    403,
  )
  assert.equal((await approve('bad')).status, 400)
  assert.equal((await approve('0'.repeat(24))).status, 404)
  assert.equal(
    (await call('alex', 'PATCH', { decision: 'Expired' }, id)).status,
    400,
  )
})
test('validates types, bounds and trimmed text without inserting invalid records', async () => {
  for (const patch of [
    { days: 0 },
    { days: 91 },
    { days: 1.2 },
    { days: '2' },
    { justification: '     short    ' },
    { justification: 'x'.repeat(501) },
    { resource: 'unknown' },
    { resource: {} },
  ])
    assert.equal(
      (await call('maya', 'POST', { ...form, ...patch })).status,
      400,
    )
  assert.equal(await db.requests.countDocuments(), 0)
})
test('accepts boundary values for duration and justification', async () => {
  for (const [resource, days, size] of [
    ['Figma', 1, 10],
    ['Slack', 90, 500],
  ]) {
    const result = await call('maya', 'POST', {
      resource,
      days,
      justification: 'x'.repeat(size),
    })
    assert.equal(result.status, 201)
    assert.equal(result.data.days, days)
    assert.equal(result.data.justification.length, size)
  }
  assert.equal(await db.requests.countDocuments(), 2)
})
test('simultaneous submissions leave exactly one pending record per employee and resource', async () => {
  const results = await Promise.all([submit(), submit()])
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409])
  assert.equal(await db.requests.countDocuments(), 1)
  assert.equal((await call('sam', 'POST', form)).status, 201)
})
test('rejection requires a reason, preserves audit history and permits reapplication', async () => {
  const id = (await submit()).data._id
  const reject = (reason) =>
    call('alex', 'PATCH', { decision: 'Rejected', reason }, id)
  assert.equal((await reject('  ')).status, 400)
  const { data } = await reject(' Missing project details ')
  assert.equal(data.reason, 'Missing project details')
  assert.equal(data.history[1].actor, 'alex')
  assert.equal((await approve(id)).status, 409)
  assert.equal((await submit()).status, 201)
})
test('expiry uses approval time, releases the resource and logs only once', async () => {
  const id = (await submit()).data._id
  now += day
  const approval = await approve(id)
  assert.equal(approval.data.status, 'Active')
  assert.equal(Date.parse(approval.data.expiresAt), now + 3 * day)
  now += 3 * day - 1
  assert.equal((await submit()).status, 409)
  now++
  await call('maya')
  const item = (await call('maya')).data.items[0]
  assert.equal(item.status, 'Expired')
  assert.deepEqual(
    item.history.map((h) => h.action),
    ['Requested', 'Approved', 'Expired'],
  )
  assert.equal(item.history[2].at, item.expiresAt)
  assert.equal((await submit()).status, 201)
})
test('concurrent decisions record one outcome', async () => {
  const id = (await submit()).data._id
  const results = await Promise.all([
    approve(id),
    call('alex', 'PATCH', { decision: 'Rejected', reason: 'Wrong team' }, id),
  ])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  assert.equal((await db.requests.findOne({})).history.length, 2)
})
