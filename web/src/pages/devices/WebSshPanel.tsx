/**
 * WebSshPanel — 内嵌 SSH 终端面板
 * 多设备 Tab 切换，直接在终端区键盘输入（无底部输入栏）
 */
import { useState, useRef, useEffect, useCallback, KeyboardEvent } from 'react'
import { Device } from '@/store/deviceStore'
import { Button } from '@/components/ui/button'
import {
  Trash2, Copy, Save, CheckCircle2, Loader2, Terminal, X,
} from 'lucide-react'

// ─── 常量 ─────────────────────────────────────────────────────────────────────
const PROMPT = (name: string) => `<${name}>`

const MOTD = (device: Device) =>
  `Trying ${device.ip}...\nConnected to ${device.ip}.\n\n` +
  `******************************************************************************\n` +
  `*  ${device.vendor} ${device.model || 'Network Device'} | Ver: ${device.version || 'Unknown'}\n` +
  `*  WARNING: Unauthorized access is prohibited!\n` +
  `******************************************************************************\n\n` +
  `login: ${device.username}\nPassword:\n`

const MOCK_RESPONSES: Record<string, string> = {
  'display version': `H3C Comware Software, Version 7.1.070, Release 6636\nCopyright (c) 2004-2024 New H3C Technologies Co., Ltd.\nCPU type: Cortex A57 | 512M SDRAM | 256M Flash`,
  'display cpu': `Slot 1 CPU 0 usage:\n  1% in last 5 seconds\n  2% in last 1 minute`,
  'display memory': `Slot 1 Memory (KB):\n  Total: 524288  Used: 204800  Free: 319488`,
  'display vlan': `Total VLANs: 3\n VLAN1   VLAN0001  active  GE1/0/1 GE1/0/2\n VLAN10  Mgmt      active  GE1/0/3\n VLAN100 Prod      active  GE1/0/4`,
  'display interface brief': `Interface     Link  Speed  Duplex\nGE1/0/1       UP    1G(a)  F(a)\nGE1/0/2       UP    1G(a)  F(a)\nGE1/0/3       UP    1G(a)  F(a)`,
  'system-view': `System View: return to User View with Ctrl+Z.`,
  'quit': ``,
  'save': `The current configuration will be written to the device. Are you sure? [Y/N]:y\nSaved to device successfully.`,
}

// ─── 单个终端会话 State ───────────────────────────────────────────────────────
interface SshLine { type: 'system' | 'input' | 'output' | 'error'; text: string }
interface Session {
  deviceId: string
  device: Device
  lines: SshLine[]
  inputBuf: string
  connected: boolean
  connecting: boolean
}

function useSession(device: Device) {
  const [sess, setSess] = useState<Session>({
    deviceId: device.id,
    device,
    lines: [],
    inputBuf: '',
    connected: false,
    connecting: true,
  })

  useEffect(() => {
    setSess(s => ({ ...s, lines: [{ type: 'system', text: `正在连接到设备：${device.name} (${device.ip})...` }], connecting: true, connected: false }))
    const t1 = setTimeout(() => {
      setSess(s => ({ ...s, lines: [...s.lines, { type: 'system', text: 'WebSocket 连接已建立' }] }))
    }, 300)
    const t2 = setTimeout(() => {
      if (device.status === 'offline') {
        setSess(s => ({
          ...s, connecting: false, connected: false,
          lines: [...s.lines, { type: 'error', text: `连接失败：${device.ip} — Connection refused (设备离线)` }],
        }))
        return
      }
      const motdLines = MOTD(device).split('\n').map(t => ({ type: 'output' as const, text: t }))
      setSess(s => ({
        ...s, connecting: false, connected: true,
        lines: [...s.lines, ...motdLines, { type: 'input', text: `${PROMPT(device.name)} ` }],
      }))
    }, 900)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [device.id])

  const execCmd = useCallback((cmd: string) => {
    setSess(s => {
      const lines = [...s.lines.slice(0, -1)] // remove last prompt line
      lines.push({ type: 'input', text: `${PROMPT(s.device.name)} ${cmd}` })
      if (cmd.trim()) {
        const resp = MOCK_RESPONSES[cmd.trim().toLowerCase()] ?? `  Error: ${cmd}: unrecognized command`
        if (resp) resp.split('\n').forEach(t => lines.push({ type: 'output', text: t }))
      }
      lines.push({ type: 'input', text: `${PROMPT(s.device.name)} ` })
      return { ...s, lines, inputBuf: '' }
    })
  }, [])

  const appendInput = useCallback((ch: string) => {
    setSess(s => {
      const lines = [...s.lines]
      const last = lines[lines.length - 1]
      if (last?.type === 'input') {
        lines[lines.length - 1] = { ...last, text: last.text + ch }
      }
      return { ...s, lines, inputBuf: s.inputBuf + ch }
    })
  }, [])

  const backspace = useCallback(() => {
    setSess(s => {
      if (!s.inputBuf) return s
      const lines = [...s.lines]
      const last = lines[lines.length - 1]
      if (last?.type === 'input' && last.text.length > PROMPT(s.device.name).length + 1) {
        lines[lines.length - 1] = { ...last, text: last.text.slice(0, -1) }
      }
      return { ...s, lines, inputBuf: s.inputBuf.slice(0, -1) }
    })
  }, [])

  const clear = useCallback(() => {
    setSess(s => ({ ...s, lines: [{ type: 'input', text: `${PROMPT(s.device.name)} ` }], inputBuf: '' }))
  }, [])

  return { sess, execCmd, appendInput, backspace, clear }
}

// ─── 单设备终端 ───────────────────────────────────────────────────────────────
function SshTerminal({ device, onClose }: { device: Device; onClose: () => void }) {
  const { sess, execCmd, appendInput, backspace, clear } = useSession(device)
  const termRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)

  // 自动滚底
  useEffect(() => {
    const el = termRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [sess.lines])

  // 键盘捕获
  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (!sess.connected) return
    e.preventDefault()
    if (e.key === 'Enter') {
      execCmd(sess.inputBuf)
    } else if (e.key === 'Backspace') {
      backspace()
    } else if (e.key === 'c' && e.ctrlKey) {
      // Ctrl+C — 中断
      execCmd('')
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      appendInput(e.key)
    }
  }, [sess.connected, sess.inputBuf, execCmd, appendInput, backspace])

  const handleCopy = () => {
    navigator.clipboard.writeText(sess.lines.map(l => l.text).join('\n'))
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }
  const handleSave = () => {
    const blob = new Blob([sess.lines.map(l => l.text).join('\n')], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${device.name}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.log`; a.click()
    URL.revokeObjectURL(url)
  }

  const lineColor = (type: SshLine['type']) => ({
    system: '#58A6FF', error: '#F87171', input: '#E6EDF3', output: '#3FB950',
  }[type])

  return (
    <div className="flex flex-col h-full" style={{ background: '#0D1117' }}>
      {/* 设备信息栏 */}
      <div className="flex items-center gap-3 px-3 py-2 border-b text-xs shrink-0" style={{ background: '#161B22', borderColor: '#30363D' }}>
        <Terminal size={13} style={{ color: '#58A6FF', flexShrink: 0 }} />
        <span style={{ color: '#8B949E' }}>
          <span style={{ color: '#E6EDF3', fontWeight: 600 }}>{device.name}</span>
          <span className="mx-1.5" style={{ color: '#444' }}>|</span>
          <span className="font-mono">{device.ip}</span>
          <span className="mx-1.5" style={{ color: '#444' }}>|</span>
          {device.vendor} {device.model}
          <span className="mx-1.5" style={{ color: '#444' }}>|</span>
          <span style={{ color: sess.connected ? '#3FB950' : sess.connecting ? '#F59E0B' : '#F87171' }}>
            {sess.connecting ? '连接中...' : sess.connected ? '● 已连接' : '✕ 未连接'}
          </span>
          {sess.connecting && <Loader2 size={10} className="inline animate-spin ml-1.5" style={{ color: '#F59E0B' }} />}
        </span>
        <div className="flex-1" />
        {/* 工具按钮 */}
        <button onClick={clear} className="flex items-center gap-1 px-2 py-0.5 rounded text-xs hover:bg-gray-800" style={{ color: '#8B949E' }}>
          <Trash2 size={11} />清空
        </button>
        <button onClick={handleCopy} className="flex items-center gap-1 px-2 py-0.5 rounded text-xs hover:bg-gray-800" style={{ color: '#8B949E' }}>
          {copied ? <CheckCircle2 size={11} className="text-green-500" /> : <Copy size={11} />}
          {copied ? '已复制' : '复制'}
        </button>
        <button onClick={handleSave} className="flex items-center gap-1 px-2 py-0.5 rounded text-xs hover:bg-gray-800" style={{ color: '#8B949E' }}>
          <Save size={11} />保存日志
        </button>
      </div>

      {/* 终端输出区（可聚焦，键盘输入） */}
      <div
        ref={termRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="flex-1 overflow-y-auto px-3 py-2 font-mono text-xs leading-relaxed outline-none cursor-text"
        style={{ background: '#0D1117', minHeight: 0, fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}
        onClick={() => termRef.current?.focus()}
      >
        {sess.lines.map((line, i) => {
          const isLast = i === sess.lines.length - 1
          return (
            <div key={i} style={{ color: lineColor(line.type), whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
              {line.text}
              {isLast && line.type === 'input' && sess.connected && (
                <span style={{ borderLeft: '2px solid #E6EDF3', display: 'inline-block', height: '1em', verticalAlign: 'text-bottom', animation: 'ssh-blink 1s step-end infinite', marginLeft: 1 }} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── 多 Tab SSH 面板 ──────────────────────────────────────────────────────────
interface WebSshPanelProps {
  sessions: Device[]   // 当前打开的设备列表
  onClose: (deviceId: string) => void
}

export default function WebSshPanel({ sessions, onClose }: WebSshPanelProps) {
  const [activeId, setActiveId] = useState<string>(sessions[0]?.id ?? '')

  // 新 session 打开时自动切换到它
  useEffect(() => {
    if (sessions.length > 0 && !sessions.find(s => s.id === activeId)) {
      setActiveId(sessions[sessions.length - 1].id)
    }
  }, [sessions])

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full" style={{ background: '#0D1117' }}>
        <Terminal size={40} style={{ color: '#30363D' }} className="mb-3" />
        <p className="text-sm" style={{ color: '#444' }}>点击设备「登录」按钮开启 SSH 会话</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full" style={{ background: '#0D1117' }}>
      {/* Tab 栏 */}
      <div className="flex items-center overflow-x-auto shrink-0 border-b" style={{ background: '#161B22', borderColor: '#30363D', minHeight: 36 }}>
        {sessions.map(dev => (
          <div
            key={dev.id}
            className="flex items-center gap-1.5 px-3 py-1.5 border-r cursor-pointer select-none shrink-0 text-xs"
            style={{
              borderColor: '#30363D',
              background: activeId === dev.id ? '#0D1117' : 'transparent',
              color: activeId === dev.id ? '#E6EDF3' : '#8B949E',
              borderBottom: activeId === dev.id ? '2px solid #3FB950' : '2px solid transparent',
            }}
            onClick={() => setActiveId(dev.id)}
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ background: dev.status === 'online' ? '#3FB950' : dev.status === 'offline' ? '#F87171' : '#F59E0B' }} />
            <span className="max-w-[120px] truncate">{dev.name}</span>
            <span className="font-mono opacity-60 text-xs">{dev.ip}</span>
            <button
              onClick={e => { e.stopPropagation(); onClose(dev.id) }}
              className="ml-1 rounded hover:bg-gray-700 p-0.5"
              style={{ color: '#666' }}
            >
              <X size={11} />
            </button>
          </div>
        ))}
      </div>

      {/* 当前 Tab 终端 */}
      <div className="flex-1 min-h-0">
        {sessions.map(dev => (
          <div key={dev.id} className="h-full" style={{ display: activeId === dev.id ? 'flex' : 'none', flexDirection: 'column' }}>
            <SshTerminal device={dev} onClose={() => onClose(dev.id)} />
          </div>
        ))}
      </div>

      <style>{`@keyframes ssh-blink { 0%,100%{opacity:1} 50%{opacity:0} }`}</style>
    </div>
  )
}
