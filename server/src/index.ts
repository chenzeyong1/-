import http from 'http'
import express from 'express'
import cors from 'cors'
import h3cRouter from './routes/h3c.js'
import { attachSshProxy } from './ssh-proxy.js'

const app = express()
app.use(cors())
app.use(express.json({ limit: '1mb' }))

// ── 本地访问限制：只允许 127.0.0.1 / ::1 来源 ──────────────────────────────
const LOCAL_IPS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
app.use((req, res, next) => {
  const ip = req.socket.remoteAddress ?? ''
  if (!LOCAL_IPS.has(ip)) {
    res.status(403).json({ error: '访问被拒绝：仅允许本地访问', remoteIp: ip })
    return
  }
  next()
})

app.get('/health', (_req, res) => res.json({ ok: true, ts: Date.now() }))
app.use('/api/h3c', h3cRouter)

// 用 http.Server 包装，以便 WebSocketServer 挂载
const server = http.createServer(app)
attachSshProxy(server)

const PORT = Number(process.env.PORT) || 4000
server.listen(PORT, '127.0.0.1', () => {
  console.log(`[h3c-studio server] listening on http://127.0.0.1:${PORT} (local only)`)
})
