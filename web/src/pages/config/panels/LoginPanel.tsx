import { useState } from 'react'
import { Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

/**
 * 登录设备配置 Panel
 * 来源：H3C S5570S-EI 配置指导 - 基础配置指导 第3章 登录设备
 * 支持：Console/AUX口、Telnet(VTY)、SSH 三种登录方式配置
 */

interface LoginConfig {
  consoleAuthMode: 'none' | 'password' | 'scheme'
  consolePassword: string
  consoleRole: 'network-admin' | 'network-operator'
  vtyEnable: boolean
  vtyAuthMode: 'password' | 'scheme'
  vtyPassword: string
  vtyRole: 'network-admin' | 'network-operator'
  vtyProtocol: 'telnet' | 'ssh' | 'all'
  vtyLines: string
  idleTimeout: string
  sysname: string
}

function generateCli(c: LoginConfig): string {
  const lines: string[] = ['system-view', '']

  if (c.sysname) {
    lines.push(`sysname ${c.sysname}`)
    lines.push('')
  }

  // Console 口 (AUX)
  lines.push('# Console 口登录配置')
  lines.push('line aux 0')
  lines.push(` authentication-mode ${c.consoleAuthMode}`)
  if (c.consoleAuthMode === 'password' && c.consolePassword) {
    lines.push(` set authentication password simple ${c.consolePassword}`)
  }
  lines.push(` user-role ${c.consoleRole}`)
  if (c.idleTimeout) lines.push(` idle-timeout ${c.idleTimeout} 0`)
  lines.push('quit')

  // VTY 线路
  if (c.vtyEnable) {
    lines.push('')
    lines.push('# VTY 远程登录配置')
    lines.push(`line vty 0 ${c.vtyLines || '4'}`)
    lines.push(` authentication-mode ${c.vtyAuthMode}`)
    if (c.vtyAuthMode === 'password' && c.vtyPassword) {
      lines.push(` set authentication password simple ${c.vtyPassword}`)
    }
    lines.push(` user-role ${c.vtyRole}`)
    if (c.idleTimeout) lines.push(` idle-timeout ${c.idleTimeout} 0`)
    if (c.vtyProtocol === 'ssh') {
      lines.push(' protocol inbound ssh')
    } else if (c.vtyProtocol === 'telnet') {
      lines.push(' protocol inbound telnet')
    }
    lines.push('quit')
  }

  return lines.join('\n')
}

const DEFAULT: LoginConfig = {
  consoleAuthMode: 'none', consolePassword: '', consoleRole: 'network-admin',
  vtyEnable: true, vtyAuthMode: 'scheme', vtyPassword: '', vtyRole: 'network-admin',
  vtyProtocol: 'ssh', vtyLines: '4', idleTimeout: '10', sysname: '',
}

export default function LoginPanel() {
  const [cfg, setCfg] = useState<LoginConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const update = (u: Partial<LoginConfig>) => setCfg(p => ({ ...p, ...u }))
  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        {/* 设备名称 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>基本设置</h3>
          <div>
            <div className="text-xs mb-1" style={{ color: '#999' }}>设备名称（sysname）</div>
            <Input className="h-8 text-sm w-64" value={cfg.sysname} onChange={e => update({ sysname: e.target.value })} placeholder="Switch" />
          </div>
        </div>

        {/* Console 口配置 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>Console 口登录（line aux 0）</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>认证方式</div>
              <Select value={cfg.consoleAuthMode} onValueChange={v => update({ consoleAuthMode: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">none（无认证，直接登录）</SelectItem>
                  <SelectItem value="password">password（密码认证）</SelectItem>
                  <SelectItem value="scheme">scheme（AAA认证）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {cfg.consoleAuthMode === 'password' && (
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>登录密码</div>
                <Input className="h-8 text-sm" type="password" value={cfg.consolePassword} onChange={e => update({ consolePassword: e.target.value })} />
              </div>
            )}
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>用户角色</div>
              <Select value={cfg.consoleRole} onValueChange={v => update({ consoleRole: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="network-admin">network-admin（管理员）</SelectItem>
                  <SelectItem value="network-operator">network-operator（只读）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>空闲超时（分钟，0=不超时）</div>
              <Input className="h-8 text-sm" value={cfg.idleTimeout} onChange={e => update({ idleTimeout: e.target.value })} placeholder="10" />
            </div>
          </div>
        </div>

        {/* VTY 远程登录 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center gap-3 mb-4">
            <h3 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>VTY 远程登录（line vty）</h3>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer ml-4" style={{ color: '#555' }}>
              <input type="checkbox" checked={cfg.vtyEnable} onChange={e => update({ vtyEnable: e.target.checked })} />
              启用远程登录
            </label>
          </div>
          {cfg.vtyEnable && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>VTY 线路数（0~N）</div>
                <Input className="h-8 text-sm" value={cfg.vtyLines} onChange={e => update({ vtyLines: e.target.value })} placeholder="4" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>认证方式</div>
                <Select value={cfg.vtyAuthMode} onValueChange={v => update({ vtyAuthMode: v as any })}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="password">password（密码认证）</SelectItem>
                    <SelectItem value="scheme">scheme（AAA认证，推荐）</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {cfg.vtyAuthMode === 'password' && (
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>登录密码</div>
                  <Input className="h-8 text-sm" type="password" value={cfg.vtyPassword} onChange={e => update({ vtyPassword: e.target.value })} />
                </div>
              )}
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>用户角色</div>
                <Select value={cfg.vtyRole} onValueChange={v => update({ vtyRole: v as any })}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="network-admin">network-admin（管理员）</SelectItem>
                    <SelectItem value="network-operator">network-operator（只读）</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>允许协议</div>
                <Select value={cfg.vtyProtocol} onValueChange={v => update({ vtyProtocol: v as any })}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ssh">仅 SSH（安全推荐）</SelectItem>
                    <SelectItem value="telnet">仅 Telnet</SelectItem>
                    <SelectItem value="all">Telnet + SSH</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{ background: '#0D1117', borderColor: '#30363D' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#30363D' }}>
            <h4 className="text-sm font-semibold" style={{ color: '#E6EDF3' }}>配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>
                {copied ? <><CheckCircle2 size={10} className="text-green-500" />已复制</> : <><Copy size={10} />复制</>}
              </Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('login.cfg', cli)}>
                <Download size={10} />下载
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-6 gap-1 text-xs"
                onClick={() => setShowAddDialog(true)}
                disabled={!cli}
              >
                <BookmarkPlus size={10} />存入
              </Button>
            </div>
          </div>
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{ maxHeight: 'calc(100vh - 280px)', background: '#0D1117', color: '#3FB950', fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>
            {cli}
          </pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`登录-配置`}
        configType={"登录"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}