import express from 'express'
import { ObjectId } from 'mongodb'
import {
  createRequest,
  expire,
  people,
  resources,
  day,
  problem,
  note,
} from './domain.js'

export function createApp(requests, clock = () => new Date()) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.static('public'))
  app.use(express.json({ limit: '8kb' }))

  app.use('/api', async (req, res, next) => {
    // Local demonstration only. Replace this identity selector with verified sign-in before hosting.
    const actor = req.get('X-Demo-User')
    if (!actor || !Object.hasOwn(people, actor))
      throw problem(401, 'Select a demo profile.')
    req.actor = actor
    req.reviewer = people[actor].role === 'Reviewer'
    res.set('Cache-Control', 'no-store')
    req.now = clock()
    await expire(requests, req.now)
    next()
  })

  app.get('/api/requests', async (req, res) => {
    const filter = req.reviewer ? {} : { employee: req.actor }
    const items = await requests.find(filter).sort({ createdAt: -1 }).toArray()
    res.json({ items, people, resources })
  })

  app.post('/api/requests', async (req, res) => {
    if (req.reviewer) throw problem(403, 'Only employees can request access.')
    // Express 5 leaves req.body undefined when the content type is not JSON.
    if (req.body === undefined)
      throw problem(400, 'Send JSON with Content-Type: application/json.')
    const item = createRequest(req.actor, req.body, req.now)
    await requests.insertOne(item)
    res.status(201).json(item)
  })

  app.patch('/api/requests/:id', async (req, res) => {
    if (!req.reviewer) throw problem(403, 'Only reviewers can make decisions.')
    if (!ObjectId.isValid(req.params.id))
      throw problem(400, 'Invalid request ID.')
    if (req.body === undefined)
      throw problem(400, 'Send JSON with Content-Type: application/json.')
    const { decision, reason } = req.body
    if (!['Approved', 'Rejected'].includes(decision))
      throw problem(400, 'Invalid decision.')
    const _id = new ObjectId(req.params.id)
    const item = await requests.findOne({ _id })
    if (!item) throw problem(404, 'Request not found.')
    const changes =
      decision === 'Approved'
        ? { status: 'Active', expiresAt: new Date(+req.now + item.days * day) }
        : { status: 'Rejected', reason: note(reason, 1, 'Reason'), open: false }
    // Matching Pending here prevents two reviewers from recording conflicting decisions.
    const result = await requests.findOneAndUpdate(
      { _id, status: 'Pending' },
      {
        $set: changes,
        $push: { history: { actor: req.actor, action: decision, at: req.now } },
      },
      { returnDocument: 'after' },
    )
    if (!result) throw problem(409, 'Already reviewed. Refresh the list.')
    res.json(result)
  })
  app.use((req, res) => res.status(404).json({ error: 'Route not found.' }))
  app.use((err, req, res, next) => {
    if (err.code === 11000)
      return res
        .status(409)
        .json({
          error:
            'You already have a pending or active request for this resource.',
        })
    if (err.type === 'entity.parse.failed')
      return res.status(400).json({ error: 'Invalid JSON.' })
    if (err.status === 413)
      return res.status(413).json({ error: 'Request too large.' })
    if (err.status >= 400 && err.status < 500)
      return res.status(err.status).json({ error: err.message })
    console.error(err.name, err.code)
    res.status(500).json({ error: 'Service unavailable. Please retry.' })
  })
  return app
}
