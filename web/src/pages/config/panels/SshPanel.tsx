import { useState } from 'react'
import { Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface SshConfig {
  enable: boolean
  version: '1.99' | '2.0'
  timeout: string
  authRetry: string
  localUser: string
  localPwd: string
  sftpEnable: boolean
  telnetDisable: boolean
}

function generateCli(c: SshConfig): string {
  const lines: string[] = ['system-view', '']
  if (c.telnetDisable) lines.push('undo telnet server enable')
  if (c.enable) {
    lines.push('ssh server enable')
    lines.push(`ssh server version ${c.version}`)
    if (c.timeout) lines.push(`ssh server timeout ${c.timeout}`)
    if (c.authRetry) lines.push(`ssh server authentication-retries ${c.authRetry}`)
    if (c.sftpEnable) lines.push('sftp server enable')
  }
  if (c.localUser) {
    lines.push('')
    lines.push('# 配置本地用户（示例）')
    lines.push(`local-user ${c.localUser} class manage`)
    if (c.localPwd) lines.push(` password simple ${c.localPwd}`)
    lines.push(' service-type ssh')
    lines.push(' authorization-attribute user-role network-admin')
    lines.push(' quit')
  }
  lines.push('')
  lines.push('# 配置 VTY 线路支持 SSH 登录')
  lines.push('line vty 0 4')
  lines.push(' authentication-mode scheme')
  lines.push(' protocol inbound ssh')
  lines.push(' quit')
  return lines.join('\n')
}

const DEFAULT: SshConfig = { enable: true, version: '2.0', timeout: '60', authRetry: '3', localUser: 'admin', localPwd: '', sftpEnable: false, telnetDisable: true }

export default function SshPanel() {
  const [cfg, setCfg] = useState<SshConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const update = (u: Partial<SshConfig>) => setCfg(p => ({ ...p, ...u }))
  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>SSH 服务器配置</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>SSH 版本</div>
              <Select value={cfg.version} onValueChange={v => update({ version: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1.99">1.99（兼容模式）</SelectItem>
                  <SelectItem value="2.0">2.0（推荐）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>超时时间（秒）</div>
              <Input className="h-8 text-sm" value={cfg.timeout} onChange={e => update({ timeout: e.target.value })} placeholder="60" />
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>最大认证重试次数</div>
              <Input className="h-8 text-sm" value={cfg.authRetry} onChange={e => update({ authRetry: e.target.value })} placeholder="3" />
            </div>
          </div>
          <div className="flex gap-4 mt-3">
            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: '#555' }}>
              <input type="checkbox" checked={cfg.sftpEnable} onChange={e => update({ sftpEnable: e.target.checked })} />
              启用 SFTP
            </label>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: '#d00' }}>
              <input type="checkbox" checked={cfg.telnetDisable} onChange={e => update({ telnetDisable: e.target.checked })} />
              同时禁用 Telnet（安全推荐）
            </label>
          </div>
        </div>

        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h4 className="text-sm font-semibold mb-3" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>本地用户配置</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>用户名</div>
              <Input className="h-8 text-sm" value={cfg.localUser} onChange={e => update({ localUser: e.target.value })} placeholder="admin" />
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>密码（明文，配置后修改）</div>
              <Input className="h-8 text-sm" type="password" value={cfg.localPwd} onChange={e => update({ localPwd: e.target.value })} placeholder="留空则不配置密码行" />
            </div>
          </div>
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('ssh.cfg', cli)}>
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
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{ maxHeight: 'calc(100vh - 320px)', background: '#0D1117', color: '#3FB950', fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>
            {cli}
          </pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`SSH-配置`}
        configType={"SSH"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}