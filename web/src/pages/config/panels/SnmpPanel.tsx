import { useState } from 'react'
import { Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface SnmpConfig {
  version: 'v2c' | 'v3'
  community: string
  communityAccess: 'read' | 'write'
  trapEnable: boolean
  trapHost: string
  trapPort: string
  sysContact: string
  sysLocation: string
  v3User: string
  v3AuthMode: 'none' | 'md5' | 'sha'
  v3AuthPwd: string
  v3PrivMode: 'none' | 'des56' | 'aes128'
  v3PrivPwd: string
}

function generateCli(c: SnmpConfig): string {
  const lines: string[] = ['system-view', '']
  lines.push('snmp-agent')
  if (c.sysContact) lines.push(`snmp-agent sys-info contact ${c.sysContact}`)
  if (c.sysLocation) lines.push(`snmp-agent sys-info location ${c.sysLocation}`)
  lines.push('')
  if (c.version === 'v2c') {
    lines.push(`snmp-agent community ${c.communityAccess} ${c.community}`)
    lines.push('snmp-agent sys-info version v2c')
  } else {
    lines.push('snmp-agent sys-info version v3')
    if (c.v3User) {
      const authStr = c.v3AuthMode !== 'none' ? ` authentication-mode ${c.v3AuthMode} cipher ${c.v3AuthPwd}` : ''
      const privStr = c.v3PrivMode !== 'none' ? ` privacy-mode ${c.v3PrivMode} cipher ${c.v3PrivPwd}` : ''
      lines.push(`snmp-agent usm-user v3 ${c.v3User}${authStr}${privStr}`)
    }
  }
  if (c.trapEnable && c.trapHost) {
    lines.push('')
    lines.push(`snmp-agent trap enable`)
    if (c.version === 'v2c') {
      lines.push(`snmp-agent target-host trap address udp-domain ${c.trapHost} udp-port ${c.trapPort || '162'} params securityname ${c.community}`)
    } else {
      lines.push(`snmp-agent target-host trap address udp-domain ${c.trapHost} udp-port ${c.trapPort || '162'} params securityname ${c.v3User} v3 privacy`)
    }
  }
  return lines.join('\n')
}

const DEFAULT: SnmpConfig = { version: 'v2c', community: 'my_community', communityAccess: 'read', trapEnable: false, trapHost: '', trapPort: '162', sysContact: '', sysLocation: '', v3User: '', v3AuthMode: 'md5', v3AuthPwd: '', v3PrivMode: 'aes128', v3PrivPwd: '' }

export default function SnmpPanel() {
  const [cfg, setCfg] = useState<SnmpConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const update = (u: Partial<SnmpConfig>) => setCfg(p => ({ ...p, ...u }))
  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>SNMP 基本配置</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>SNMP 版本</div>
              <Select value={cfg.version} onValueChange={v => update({ version: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="v2c">SNMPv2c</SelectItem>
                  <SelectItem value="v3">SNMPv3</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {cfg.version === 'v2c' ? (
              <>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>Community 字符串</div>
                  <Input className="h-8 text-sm" value={cfg.community} onChange={e => update({ community: e.target.value })} placeholder="my_community（勿用 public）" />
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>访问权限</div>
                  <Select value={cfg.communityAccess} onValueChange={v => update({ communityAccess: v as any })}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="read">只读（read）</SelectItem>
                      <SelectItem value="write">读写（write）</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>v3 用户名</div>
                  <Input className="h-8 text-sm" value={cfg.v3User} onChange={e => update({ v3User: e.target.value })} placeholder="snmpv3user" />
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>认证方式</div>
                  <Select value={cfg.v3AuthMode} onValueChange={v => update({ v3AuthMode: v as any })}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">不认证</SelectItem>
                      <SelectItem value="md5">MD5</SelectItem>
                      <SelectItem value="sha">SHA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {cfg.v3AuthMode !== 'none' && (
                  <div>
                    <div className="text-xs mb-1" style={{ color: '#999' }}>认证密码</div>
                    <Input className="h-8 text-sm" type="password" value={cfg.v3AuthPwd} onChange={e => update({ v3AuthPwd: e.target.value })} />
                  </div>
                )}
              </>
            )}
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>系统联系人</div>
              <Input className="h-8 text-sm" value={cfg.sysContact} onChange={e => update({ sysContact: e.target.value })} placeholder="admin@company.com" />
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>系统位置</div>
              <Input className="h-8 text-sm" value={cfg.sysLocation} onChange={e => update({ sysLocation: e.target.value })} placeholder="机房-机柜A1" />
            </div>
          </div>
        </div>

        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h4 className="text-sm font-semibold mb-3" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>Trap 配置</h4>
          <label className="flex items-center gap-2 text-xs mb-3 cursor-pointer" style={{ color: '#555' }}>
            <input type="checkbox" checked={cfg.trapEnable} onChange={e => update({ trapEnable: e.target.checked })} />
            启用 Trap 上报
          </label>
          {cfg.trapEnable && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>Trap 目标主机</div>
                <Input className="h-8 text-sm" value={cfg.trapHost} onChange={e => update({ trapHost: e.target.value })} placeholder="10.0.0.1" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>Trap 端口</div>
                <Input className="h-8 text-sm" value={cfg.trapPort} onChange={e => update({ trapPort: e.target.value })} placeholder="162" />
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('snmp.cfg', cli)}>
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
        defaultName={`SNMP-配置`}
        configType={"SNMP"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}