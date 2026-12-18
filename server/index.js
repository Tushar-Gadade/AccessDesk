import { connect } from './database.js'
import { seed } from './seed.js'
import { createApp } from './app.js'

const port = Number(process.env.PORT || 3000)
const db = await connect()
await seed(db.requests)
const server = createApp(db.requests).listen(port, '127.0.0.1', () => {
  console.log('AccessDesk running at http://127.0.0.1:' + port)
})
function shutdown() {
  server.close(() => db.close())
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
