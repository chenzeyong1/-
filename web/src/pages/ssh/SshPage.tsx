/**
 * SshPage — 全屏真实 SSH 终端
 * 前端通过 WebSocket 连接后端 /ws/ssh，后端用 ssh2 库建真实 SSH 通道
 * 每次只挂载当前激活的 Terminal，多会话通过底部 Tab 切换
 */
import React, { useRef, useEffect, useCallback, useState } from 'react'
import { useSshSessionStore } from '@/store/sshSessionStore'
import { useDeviceStore, Device } from '@/store/deviceStore'
import { Trash2, Copy, Save, CheckCircle2, Loader2, X, Terminal, WifiOff } from 'lucide-react'

// ─── WS 地址 ─────────────────────────────────────────────────────────────────
// 开发时后端在 :4000，生产时同域
const WS_BASE = (() => {
  const loc = window.location
  if (loc.hostname === 'localhost' || loc.hostname === '127.0.0.1') {
    return `ws://localhost:4000`
  }
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}`
})()

// ─── 终端视图 ─────────────────────────────────────────────────────────────────
interface TermLine { text: string; binary?: boolean }

function TerminalView({ device, isActive }: { device: Device; isActive: boolean }) {
  const termRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const [lines, setLines] = useState<TermLine[]>([])
  const [status, setStatus] = useState<'connecting' | 'connected' | 'closed' | 'error'>('connecting')
  const statusRef = useRef<'connecting' | 'connected' | 'closed' | 'error'>('connecting')
  const [statusMsg, setStatusMsg] = useState('')
  const [copied, setCopied] = useState(false)
  const rawBufRef = useRef('')
  const { updateStatus } = useDeviceStore()

  const setStatusSynced = (s: 'connecting' | 'connected' | 'closed' | 'error') => {
    statusRef.current = s
    setStatus(s)
  }

  // 把原始终端输出追加到 lines，并处理退格序列
  const appendRaw = useCallback((raw: string) => {
    rawBufRef.current += raw
    let text = rawBufRef.current
      .replace(/\x1b\[[0-9;]*[mGKHJA-Za-z]/g, '')  // 去 ANSI 控制码
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')

    // 处理退格："X\b" 或单独 \b 均视为删除前一字符
    // eslint-disable-next-line no-control-regex
    while (/[^\x08]\x08/.test(text)) {
      // eslint-disable-next-line no-control-regex
      text = text.replace(/[^\x08]\x08/g, '')
    }
    // eslint-disable-next-line no-control-regex
    text = text.replace(/\x08/g, '')  // 删剩余孤立退格

    rawBufRef.current = ''
    const parts = text.split('\n')
    setLines(prev => {
      const next = [...prev]
      parts.forEach((part, i) => {
        if (i === 0 && next.length > 0) {
          next[next.length - 1] = { text: next[next.length - 1].text + part }
        } else {
          next.push({ text: part })
        }
      })
      return next
    })
  }, [])

  // 建立 WebSocket SSH 连接
  useEffect(() => {
    const ws = new WebSocket(`${WS_BASE}/ws/ssh`)
    wsRef.current = ws
    setStatus('connecting')
    setLines([{ text: `正在连接到设备：${device.name} (${device.ip}:${device.sshPort})...` }])

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: 'connect',
        ip: device.ip,
        port: device.sshPort,
        username: device.username,
        password: device.password,
        cols: Math.floor((termRef.current?.offsetWidth ?? 800) / 8),
        rows: Math.floor((termRef.current?.offsetHeight ?? 400) / 18),
      }))
    }

    ws.onmessage = (e) => {
      const data = e.data as string
      // 检测是否是 JSON 控制消息
      if (data.startsWith('{')) {
        try {
          const msg = JSON.parse(data)
          if (msg.type === 'error') {
            setStatusSynced('error')
            setStatusMsg(msg.message)
            setLines(prev => [...prev, { text: `\n连接失败：${msg.message}` }])
            return
          }
          if (msg.type === 'close') {
            setStatusSynced('closed')
            updateStatus(device.id, 'offline')
            setLines(prev => [...prev, { text: '\n连接已断开。' }])
            return
          }
        } catch { /* 不是 JSON，当普通输出处理 */ }
      }
      // 收到设备输出 → 标记已连接
      if (statusRef.current !== 'connected') {
        setStatusSynced('connected')
        updateStatus(device.id, 'online')
      }
      appendRaw(data)
    }

    ws.onclose = () => {
      if (statusRef.current !== 'error') {
        setStatusSynced('closed')
        updateStatus(device.id, 'offline')
      }
    }

    ws.onerror = () => {
      setStatus('error')
      setStatusMsg('WebSocket 连接失败，请确认后端服务已启动')
      setLines(prev => [...prev, { text: '\nWebSocket 连接失败，请确认后端服务（port 4000）已启动。' }])
    }

    return () => {
      ws.close()
      wsRef.current = null
    }
  }, [device.id])

  // 自动滚底
  useEffect(() => {
    if (termRef.current) termRef.current.scrollTop = termRef.current.scrollHeight
  }, [lines])

  // isActive 变化时自动聚焦（切 Tab 后立即可用键盘）
  useEffect(() => {
    if (isActive) {
      // 延迟一帧确保 display:block 已生效
      requestAnimationFrame(() => termRef.current?.focus())
    }
  }, [isActive])

  // 键盘输入处理 — 只发送，不做本地回显（服务器会 echo 回来）
  const onKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    e.preventDefault()

    if (e.key === 'Enter') {
      ws.send(JSON.stringify({ type: 'input', data: '\r\n' }))
    } else if (e.key === 'Backspace') {
      // 同时发 BS(\b) 和 DEL(\x7f)，兼容不同设备
      ws.send(JSON.stringify({ type: 'input', data: '\b' }))
    } else if (e.ctrlKey && e.key === 'c') {
      ws.send(JSON.stringify({ type: 'input', data: '\x03' }))
    } else if (e.ctrlKey && e.key === 'z') {
      ws.send(JSON.stringify({ type: 'input', data: '\x1a' }))
    } else if (e.key === 'Tab') {
      ws.send(JSON.stringify({ type: 'input', data: '\t' }))
    } else if (e.key === 'ArrowUp') {
      ws.send(JSON.stringify({ type: 'input', data: '\x1b[A' }))
    } else if (e.key === 'ArrowDown') {
      ws.send(JSON.stringify({ type: 'input', data: '\x1b[B' }))
    } else if (e.key === 'ArrowRight') {
      ws.send(JSON.stringify({ type: 'input', data: '\x1b[C' }))
    } else if (e.key === 'ArrowLeft') {
      ws.send(JSON.stringify({ type: 'input', data: '\x1b[D' }))
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      ws.send(JSON.stringify({ type: 'input', data: e.key }))
    }
  }, [])

  const doClear = () => { setLines([]); rawBufRef.current = '' }

  const copyAll = () => {
    navigator.clipboard.writeText(lines.map(l => l.text).join('\n'))
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const saveLog = () => {
    const blob = new Blob([lines.map(l => l.text).join('\n')], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url
    a.download = `${device.name}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.log`
    a.click(); URL.revokeObjectURL(url)
  }

  const statusColor = { connecting: '#F59E0B', connected: '#3FB950', closed: '#8B949E', error: '#F87171' }[status]
  const statusLabel = { connecting: '连接中...', connected: '已连接', closed: '已断开', error: '连接失败' }[status]

  return (
    <div className="flex flex-col h-full">
      {/* ── 工具栏 ── */}
      <div className="shrink-0 flex items-center gap-2 px-4 py-2 flex-wrap" style={{ background: '#1A1F2E', borderBottom: '1px solid #2A3040' }}>
        {[
          { icon: <Trash2 size={13} />, label: '清空回现', action: doClear, color: '#6366F1' },
          { icon: copied ? <CheckCircle2 size={13} /> : <Copy size={13} />, label: copied ? '已复制' : '复制内容', action: copyAll, color: '#10B981' },
          { icon: <Save size={13} />, label: '保存日志', action: saveLog, color: '#F59E0B' },
        ].map(btn => (
          <button key={btn.label} onClick={btn.action}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-80"
            style={{ background: btn.color + '22', color: btn.color, border: `1px solid ${btn.color}44` }}>
            {btn.icon}&nbsp;{btn.label}
          </button>
        ))}
        {status === 'error' && (
          <span className="text-xs ml-2" style={{ color: '#F87171' }}>{statusMsg}</span>
        )}
      </div>

      {/* ── 设备信息栏 ── */}
      <div className="shrink-0 flex items-center gap-6 px-4 py-2.5 text-sm" style={{ background: '#141820', borderBottom: '1px solid #2A3040' }}>
        <span style={{ color: '#8B949E' }}>设备名称：<strong style={{ color: '#E6EDF3' }}>{device.name}</strong></span>
        <span style={{ color: '#8B949E' }}>IP地址：<strong style={{ color: '#E6EDF3', fontFamily: 'monospace' }}>{device.ip}</strong></span>
        <span style={{ color: '#8B949E' }}>厂商：<strong style={{ color: '#E6EDF3' }}>{device.vendor || '未知厂商'}</strong></span>
        <span style={{ color: '#8B949E' }}>状态：
          <strong className="ml-1 px-2 py-0.5 rounded text-xs"
            style={{ background: statusColor + '22', color: statusColor, border: `1px solid ${statusColor}55` }}>
            {statusLabel}
          </strong>
        </span>
        {status === 'connecting' && <Loader2 size={13} className="animate-spin" style={{ color: '#F59E0B' }} />}
      </div>

      {/* ── 终端区 ── */}
      <div
        ref={termRef}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="flex-1 overflow-y-auto px-4 py-3 outline-none cursor-text"
        style={{
          background: '#0A0E16',
          fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace',
          fontSize: 13,
          minHeight: 0,
        }}
        onClick={() => {
          window.getSelection()?.removeAllRanges()
          termRef.current?.focus()
        }}
      >
        {lines.map((line, i) => {
          const isLast = i === lines.length - 1
          return (
            <div key={i} style={{ color: '#E6EDF3', whiteSpace: 'pre-wrap', wordBreak: 'break-all', lineHeight: '1.65' }}>
              {line.text}
              {isLast && status === 'connected' && (
                <span style={{
                  display: 'inline-block', width: 8, height: '1em',
                  verticalAlign: 'text-bottom', background: '#E6EDF3',
                  animation: 'ssh-blink 1s step-end infinite', marginLeft: 1,
                }} />
              )}            </div>
          )
        })}
        {(status === 'closed' || status === 'error') && (
          <div className="flex items-center gap-2 mt-4 text-xs" style={{ color: '#8B949E' }}>
            <WifiOff size={14} />
            <span>连接已断开。</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── 整页 SSH 视图 ────────────────────────────────────────────────────────────
export default function SshPage() {
  const { sessions, activeSessionId, closeSession, setActiveSession } = useSshSessionStore()
  const activeSess = sessions.find(s => s.device.id === activeSessionId)

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full" style={{ background: '#0A0E16' }}>
        <Terminal size={48} style={{ color: '#2A3040' }} className="mb-3" />
        <p className="text-sm" style={{ color: '#555' }}>暂无 SSH 会话，请在「设备管理」页点击「登录」</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full" style={{ background: '#0A0E16' }}>
      {/* 所有 session 始终挂载，只用 display 切换，保持 WS 连接不中断 */}
      <div className="flex-1 min-h-0 relative">
        {sessions.map(sess => (
          <div
            key={sess.device.id}
            style={{ position: 'absolute', inset: 0, display: activeSessionId === sess.device.id ? 'flex' : 'none', flexDirection: 'column' }}
          >
            <TerminalView device={sess.device} isActive={activeSessionId === sess.device.id} />
          </div>
        ))}
      </div>

      {/* ── 底部 Tab 栏 ── */}
      <div className="shrink-0 flex items-center gap-1 px-3 py-2 overflow-x-auto" style={{ background: '#141820', borderTop: '1px solid #2A3040', minHeight: 44 }}>
        {sessions.map(sess => {
          const isActive = activeSessionId === sess.device.id
          return (
            <div key={sess.device.id}
              onClick={() => setActiveSession(sess.device.id)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer shrink-0 select-none text-xs transition-colors"
              style={{
                background: isActive ? '#1A6B3C' : '#1A1F2E',
                border: `1px solid ${isActive ? '#3FB950' : '#2A3040'}`,
                color: isActive ? '#E6EDF3' : '#8B949E',
              }}>
              <span className="w-2 h-2 rounded-full shrink-0"
                style={{ background: sess.device.status === 'online' ? '#3FB950' : sess.device.status === 'offline' ? '#F87171' : '#F59E0B' }} />
              <span style={{ fontFamily: 'monospace' }}>{sess.device.name}&nbsp;({sess.device.ip})</span>
              <button onClick={e => { e.stopPropagation(); closeSession(sess.device.id) }}
                className="ml-1 rounded p-0.5 hover:bg-red-900" style={{ color: '#666' }}>
                <X size={11} />
              </button>
            </div>
          )
        })}
      </div>

      <style>{`@keyframes ssh-blink { 0%,100%{opacity:1} 50%{opacity:0} }`}</style>
    </div>
  )
}
