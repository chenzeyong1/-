/**
 * ssh-proxy.ts — WebSocket ↔ SSH 代理
 *
 * 协议（前端发送 JSON）：
 *   { type: 'connect', ip, port, username, password, cols?, rows? }
 *   { type: 'input',   data: string }   ← 键盘输入
 *   { type: 'resize',  cols, rows }     ← 终端尺寸变化
 *
 * 后端推送（字符串，直接是终端输出）或 JSON：
 *   原始字节流（terminal output）
 *   { type: 'error', message }
 *   { type: 'close' }
 */
import { WebSocketServer, WebSocket } from 'ws'
import { Client as SshClient } from 'ssh2'
import type { IncomingMessage } from 'http'

export function attachSshProxy(server: import('http').Server) {
  const wss = new WebSocketServer({ server, path: '/ws/ssh' })

  // 仅允许本地来源（127.0.0.1 / ::1 / ::ffff:127.0.0.1）
  const ALLOWED = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
    const remoteIp = _req.socket.remoteAddress ?? ''
    if (!ALLOWED.has(remoteIp)) {
      ws.send(JSON.stringify({ type: 'error', message: `访问被拒绝：仅允许本地连接（来源 IP：${remoteIp}）` }))
      ws.close(1008, 'Local access only')
      return
    }
    let ssh: SshClient | null = null
    let stream: import('ssh2').ClientChannel | null = null

    const send = (data: string) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(data)
    }
    const sendJson = (obj: object) => send(JSON.stringify(obj))

    ws.on('message', (raw: Buffer | string) => {
      let msg: any
      try { msg = JSON.parse(raw.toString()) } catch { return }

      if (msg.type === 'connect') {
        const { ip, port = 22, username, password, cols = 220, rows = 50 } = msg

        ssh = new SshClient()

        ssh.on('ready', () => {
          send('\r\n\x1b[32m[WebSSH] 连接成功\x1b[0m\r\n')

          ssh!.shell({ term: 'xterm-256color', cols, rows }, (err, s) => {
            if (err) {
              sendJson({ type: 'error', message: err.message })
              return
            }
            stream = s

            // 设备 → 浏览器
            stream.on('data', (chunk: Buffer) => {
              send(chunk.toString('binary'))
            })
            stream.stderr.on('data', (chunk: Buffer) => {
              send(chunk.toString('binary'))
            })
            stream.on('close', () => {
              sendJson({ type: 'close' })
              ws.close()
            })
          })
        })

        ssh.on('error', (err: Error) => {
          sendJson({ type: 'error', message: `SSH 连接失败: ${err.message}` })
          ws.close()
        })

        ssh.on('end', () => {
          sendJson({ type: 'close' })
        })

        ssh.connect({
          host: ip,
          port: Number(port),
          username,
          password,
          readyTimeout: 10000,
          keepaliveInterval: 30000,
          // 允许已知算法较旧的设备（H3C 常用）
          algorithms: {
            kex: [
              'diffie-hellman-group14-sha256',
              'diffie-hellman-group14-sha1',
              'diffie-hellman-group1-sha1',
              'ecdh-sha2-nistp256',
              'ecdh-sha2-nistp384',
              'ecdh-sha2-nistp521',
            ],
            cipher: [
              'aes128-ctr', 'aes192-ctr', 'aes256-ctr',
              'aes128-cbc', 'aes256-cbc', '3des-cbc',
            ],
            hmac: ['hmac-sha2-256', 'hmac-sha1', 'hmac-md5'],
            serverHostKey: ['ssh-rsa', 'ssh-dss', 'ecdsa-sha2-nistp256'],
          },
        })
      }

      else if (msg.type === 'input' && stream) {
        stream.write(msg.data)
      }

      else if (msg.type === 'resize' && stream) {
        stream.setWindow(msg.rows, msg.cols, 0, 0)
      }
    })

    ws.on('close', () => {
      stream?.end()
      ssh?.end()
      stream = null
      ssh = null
    })

    ws.on('error', () => {
      stream?.end()
      ssh?.end()
    })
  })

  console.log('[ssh-proxy] WebSocket SSH proxy attached at /ws/ssh')
}
