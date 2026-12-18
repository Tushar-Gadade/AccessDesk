import { MongoClient } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { mkdir } from 'node:fs/promises'

export async function connect({ test = false } = {}) {
  let local
  let uri = test ? undefined : process.env.MONGODB_URI
  if (!uri) {
    if (!test) await mkdir('.data', { recursive: true })
    local = await MongoMemoryServer.create({
      binary: { version: '7.0.24' },
      instance: {
        args: process.platform === 'win32' ? [] : ['--nounixsocket'],
        ...(test ? {} : { dbPath: '.data', storageEngine: 'wiredTiger' }),
      },
    })
    uri = local.getUri()
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 6000 })
  async function close() {
    await client.close()
    await local?.stop({ doCleanup: test })
  }
  try {
    await client.connect()
    const requests = client.db('accessdesk').collection('requests')
    // Only one open record can exist per person and resource, even for simultaneous submissions.
    await requests.createIndex(
      { employee: 1, resource: 1 },
      {
        unique: true,
        partialFilterExpression: { open: true },
      },
    )
    return { requests, close }
  } catch (error) {
    await close()
    throw error
  }
}
