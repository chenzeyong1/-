/**
 * WebSshDialog — SSH 终端对话框
 * 顶部设备信息栏 + 工具栏（清空/复制内容/保存日志）+ 模拟终端输出
 */
import { useState, useRef, useEffect, useCallback } from 'react'
import { Device } from '@/store/deviceStore'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Trash2, Copy, Save, CheckCircle2, Wifi, WifiOff, Loader2,
  X, Terminal, RefreshCw,
} from 'lucide-react'

// ─── 模拟 SSH 连接输出 ────────────────────────────────────────────────────────
const MOTD = (device: Device) => `
Trying ${device.ip}...
Connected to ${device.ip}.
Escape character is '^]'.

******************************************************************************
*         ${device.vendor} ${device.model || 'Network Device'}
*         Version: ${device.version || 'Unknown'}
*         WARNING: Unauthorized access is prohibited!
******************************************************************************

login: ${device.username}
Password:

<${device.name}>`.trim()

const PROMPT = (name: string) => `<${name}>`

const MOCK_RESPONSES: Record<string, string> = {
  'display version': `H3C Comware Software, Version 7.1.070, Release 6636
Copyright (c) 2004-2024 New H3C Technologies Co., Ltd.
${PROMPT('')} uptime is 0 weeks, 3 days, 2 hours, 18 minutes
Last reboot reason: User reboot

CPU type: Cortex A57
512M bytes SDRAM
256M bytes Flash Memory`,
  'display cpu': `Slot 1 CPU 0 CPU usage:
  1% in last 5 seconds
  2% in last 1 minute
  3% in last 5 minutes`,
  'display memory': `The statistics about memory is measured in KB:
Slot 1:
Total      : 524288
Used       : 204800
Free       : 319488
Shared     : 0
Buffers    : 20480
Cached     : 40960`,
  'display vlan': `The total number of VLANs is: 3
 VLAN ID  Name               Status    Ports
 1        VLAN0001           active    GE1/0/1 GE1/0/2
 10       Management         active    GE1/0/3
 100      Production         active    GE1/0/4 GE1/0/5`,
  'display interface brief': `Brief information on interfaces in route mode:
Link: ADM - administratively down; Stby - standby
Speed or Duplex: (a) - auto
Interface            Link Speed   Duplex Type
GE1/0/1              UP   1G(a)  F(a)
GE1/0/2              UP   1G(a)  F(a)
GE1/0/3              UP   1G(a)  F(a)`,
}

interface SshSession {
  lines: SshLine[]
  inputBuf: string
  connected: boolean
  connecting: boolean
}

interface SshLine {
  type: 'system' | 'input' | 'output' | 'error' | 'prompt'
  text: string
}

interface WebSshDialogProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  device: Device | null
}

export default function WebSshDialog({ open, onOpenChange, device }: WebSshDialogProps) {
  const [session, setSession] = useState<SshSession>({
    lines: [],
    inputBuf: '',
    connected: false,
    connecting: false,
  })
  const [copied, setCopied] = useState(false)
  const termRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // 自动滚动到底部
  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      if (termRef.current) {
        termRef.current.scrollTop = termRef.current.scrollHeight
      }
    }, 20)
  }, [])

  // 初始化连接
  useEffect(() => {
    if (!open || !device) return
    setSession({ lines: [], inputBuf: '', connected: false, connecting: true })

    const connectLines: SshLine[] = [
      { type: 'system', text: `正在连接到设备：${device.name} (${device.ip})...` },
    ]
    setSession(s => ({ ...s, lines: connectLines }))

    const timer1 = setTimeout(() => {
      setSession(s => ({
        ...s,
        lines: [...s.lines, { type: 'system', text: 'WebSocket 连接已建立' }],
      }))
    }, 400)

    const timer2 = setTimeout(() => {
      if (device.status === 'offline') {
        setSession(s => ({
          ...s,
          connecting: false,
          connected: false,
          lines: [...s.lines,
            { type: 'error', text: `连接失败：${device.ip} - Connection refused (设备离线)` },
          ],
        }))
        return
      }
      const motdLines = MOTD(device).split('\n').map(t => ({ type: 'output' as const, text: t }))
      setSession(s => ({
        ...s,
        connecting: false,
        connected: true,
        lines: [...s.lines, ...motdLines, { type: 'prompt', text: `${PROMPT(device.name)} ` }],
      }))
      scrollToBottom()
      setTimeout(() => inputRef.current?.focus(), 100)
    }, 1200)

    return () => { clearTimeout(timer1); clearTimeout(timer2) }
  }, [open, device])

  const handleInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!device || !session.connected) return
    if (e.key === 'Enter') {
      const cmd = session.inputBuf.trim()
      // Echo input line
      const newLines: SshLine[] = [
        ...session.lines.filter(l => l.type !== 'prompt'),  // remove last prompt
        { type: 'input', text: `${PROMPT(device.name)} ${cmd}` },
      ]
      if (cmd) {
        const response = MOCK_RESPONSES[cmd.toLowerCase()] ?? `  ${cmd}: command not found`
        const respLines = response.split('\n').map(t => ({ type: 'output' as const, text: t }))
        newLines.push(...respLines)
      }
      newLines.push({ type: 'prompt', text: `${PROMPT(device.name)} ` })
      setSession(s => ({ ...s, lines: newLines, inputBuf: '' }))
      scrollToBottom()
    }
  }

  const handleClear = () => {
    setSession(s => ({
      ...s,
      lines: [{ type: 'prompt', text: `${PROMPT(device?.name ?? '')} ` }],
    }))
  }

  const handleCopy = () => {
    const text = session.lines.map(l => l.text).join('\n')
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleSaveLog = () => {
    const text = session.lines.map(l => l.text).join('\n')
    const blob = new Blob([text], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${device?.name ?? 'device'}-ssh-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.log`
    a.click()
    URL.revokeObjectURL(url)
  }

  // 点击终端区域 → focus 输入框
  const handleTermClick = () => {
    if (session.connected) inputRef.current?.focus()
  }

  const lineColor = (type: SshLine['type']) => {
    if (type === 'system') return '#58A6FF'
    if (type === 'error') return '#F87171'
    if (type === 'input') return '#E6EDF3'
    if (type === 'prompt') return '#E6EDF3'
    return '#3FB950'
  }

  if (!device) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        style={{ maxWidth: '90vw', width: 900, maxHeight: '90vh', padding: 0, overflow: 'hidden' }}
        className="flex flex-col"
      >
        {/* ── 顶部标题栏（关闭按钮由 Dialog 内置） ── */}
        <div className="flex items-center gap-0 px-4 py-2.5 border-b" style={{ background: '#161B22', borderColor: '#30363D' }}>
          <Terminal size={15} style={{ color: '#58A6FF', marginRight: 8, flexShrink: 0 }} />
          <span className="text-sm font-semibold" style={{ color: '#E6EDF3', marginRight: 16 }}>WebSSH 登录</span>

          {/* 设备信息 */}
          <div className="flex items-center gap-4 text-xs" style={{ color: '#8B949E' }}>
            <span>设备名称：<strong style={{ color: '#E6EDF3' }}>{device.name}</strong></span>
            <span>IP地址：<strong style={{ color: '#E6EDF3', fontFamily: 'monospace' }}>{device.ip}</strong></span>
            <span>厂商：<strong style={{ color: '#E6EDF3' }}>{device.vendor}</strong></span>
            <span>型号：<strong style={{ color: '#E6EDF3' }}>{device.model || '—'}</strong></span>
            <span>
              状态：
              <strong style={{ color: session.connected ? '#3FB950' : session.connecting ? '#F59E0B' : '#F87171' }}>
                {session.connecting ? '连接中' : session.connected ? '已连接' : '未连接'}
              </strong>
            </span>
          </div>

          <div className="flex-1" />

          {/* 状态指示 */}
          {session.connecting && <Loader2 size={14} className="animate-spin mr-3" style={{ color: '#F59E0B' }} />}
          {session.connected && <span className="w-2 h-2 rounded-full bg-green-500 mr-3 animate-pulse" />}
        </div>

        {/* ── 工具栏 ── */}
        <div className="flex items-center gap-2 px-4 py-2 border-b" style={{ background: '#0D1117', borderColor: '#21262D' }}>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={handleClear}
            style={{ borderColor: '#30363D', background: 'transparent', color: '#8B949E' }}
          >
            <Trash2 size={12} />清空回现
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={handleCopy}
            style={{ borderColor: '#30363D', background: 'transparent', color: '#8B949E' }}
          >
            {copied ? <CheckCircle2 size={12} className="text-green-500" /> : <Copy size={12} />}
            {copied ? '已复制' : '复制内容'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={handleSaveLog}
            style={{ borderColor: '#30363D', background: 'transparent', color: '#8B949E' }}
          >
            <Save size={12} />保存日志
          </Button>
          <div className="flex-1" />
          {session.connected && (
            <span className="text-xs" style={{ color: '#3FB950' }}>
              ● 已连接 {device.ip}:{device.sshPort}
            </span>
          )}
        </div>

        {/* ── 终端输出区 ── */}
        <div
          ref={termRef}
          className="flex-1 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed cursor-text"
          style={{ background: '#0D1117', minHeight: 380, maxHeight: '60vh' }}
          onClick={handleTermClick}
        >
          {session.lines.map((line, i) => (
            <div
              key={i}
              style={{ color: lineColor(line.type), whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
            >
              {line.type === 'prompt' ? (
                <span>
                  {line.text}
                  {i === session.lines.length - 1 && session.connected && (
                    <span style={{ borderLeft: '2px solid #E6EDF3', marginLeft: 1, animation: 'blink 1s step-end infinite' }}>&nbsp;</span>
                  )}
                </span>
              ) : line.text}
            </div>
          ))}

          {/* 隐藏输入框 */}
          <input
            ref={inputRef}
            className="opacity-0 absolute w-0 h-0"
            value={session.inputBuf}
            onChange={e => setSession(s => ({ ...s, inputBuf: e.target.value }))}
            onKeyDown={handleInput}
            style={{ position: 'absolute', left: -9999 }}
            disabled={!session.connected}
          />
        </div>

        {/* ── 底部输入栏 ── */}
        {session.connected && (
          <div className="flex items-center gap-2 px-4 py-2 border-t" style={{ background: '#161B22', borderColor: '#30363D' }}>
            <span className="text-xs font-mono shrink-0" style={{ color: '#3FB950' }}>
              {PROMPT(device.name)}
            </span>
            <input
              className="flex-1 bg-transparent text-xs font-mono outline-none"
              style={{ color: '#E6EDF3', caretColor: '#E6EDF3' }}
              value={session.inputBuf}
              onChange={e => setSession(s => ({ ...s, inputBuf: e.target.value }))}
              onKeyDown={handleInput}
              placeholder="输入命令..."
              autoFocus
            />
            <span className="text-xs" style={{ color: '#444' }}>Enter 执行</span>
          </div>
        )}
      </DialogContent>

      <style>{`
        @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
      `}</style>
    </Dialog>
  )
}
