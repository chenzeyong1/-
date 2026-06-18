import { useState } from 'react'
import { Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface AaaConfig {
  authScheme: 'local' | 'radius' | 'radius-local'
  radiusServerIp: string
  radiusAuthPort: string
  radiusAcctPort: string
  radiusKey: string
  localUser: string
  localPwd: string
  localRole: 'network-admin' | 'network-operator'
  domainName: string
}

function generateCli(c: AaaConfig): string {
  const lines: string[] = ['system-view', '']
  lines.push('# AAA 配置')
  lines.push('aaa')

  if (c.authScheme !== 'local') {
    lines.push(` authentication-scheme radius_scheme`)
    lines.push(`  authentication-mode ${c.authScheme === 'radius-local' ? 'radius local' : 'radius'}`)
    lines.push(' quit')
    lines.push(` accounting-scheme radius_acct`)
    lines.push(`  accounting-mode radius`)
    lines.push(' quit')
  } else {
    lines.push(' authentication-scheme local_scheme')
    lines.push('  authentication-mode local')
    lines.push(' quit')
  }

  if (c.domainName) {
    lines.push(` domain ${c.domainName}`)
    if (c.authScheme !== 'local') {
      lines.push(`  authentication-scheme radius_scheme`)
      lines.push(`  accounting-scheme radius_acct`)
      if (c.radiusServerIp) lines.push(`  radius-server group radius_grp`)
    } else {
      lines.push(`  authentication-scheme local_scheme`)
    }
    lines.push(' quit')
  }
  lines.push('quit')

  if (c.authScheme !== 'local' && c.radiusServerIp) {
    lines.push('')
    lines.push('# RADIUS 服务器配置')
    lines.push('radius scheme radius_grp')
    lines.push(` primary authentication ${c.radiusServerIp} ${c.radiusAuthPort || '1812'}`)
    lines.push(` primary accounting ${c.radiusServerIp} ${c.radiusAcctPort || '1813'}`)
    if (c.radiusKey) lines.push(` key authentication cipher ${c.radiusKey}`)
    lines.push('quit')
  }

  if (c.localUser) {
    lines.push('')
    lines.push('# 本地用户配置')
    lines.push(`local-user ${c.localUser} class manage`)
    if (c.localPwd) lines.push(` password simple ${c.localPwd}`)
    lines.push(` service-type ssh telnet terminal`)
    lines.push(` authorization-attribute user-role ${c.localRole}`)
    lines.push(' quit')
  }
  return lines.join('\n')
}

const DEFAULT: AaaConfig = { authScheme: 'local', radiusServerIp: '', radiusAuthPort: '1812', radiusAcctPort: '1813', radiusKey: '', localUser: 'admin', localPwd: '', localRole: 'network-admin', domainName: 'default' }

export default function AaaPanel() {
  const [cfg, setCfg] = useState<AaaConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const update = (u: Partial<AaaConfig>) => setCfg(p => ({ ...p, ...u }))
  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>AAA 认证配置</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>认证方式</div>
              <Select value={cfg.authScheme} onValueChange={v => update({ authScheme: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">本地认证</SelectItem>
                  <SelectItem value="radius">RADIUS 认证</SelectItem>
                  <SelectItem value="radius-local">RADIUS + 本地兜底</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>域名</div>
              <Input className="h-8 text-sm" value={cfg.domainName} onChange={e => update({ domainName: e.target.value })} placeholder="default" />
            </div>
          </div>

          {cfg.authScheme !== 'local' && (
            <div className="mt-4 pt-4 border-t grid grid-cols-2 gap-4" style={{ borderColor: '#F0F0F0' }}>
              <div className="text-xs font-medium col-span-2" style={{ color: '#555' }}>RADIUS 服务器</div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>服务器 IP</div>
                <Input className="h-8 text-sm" value={cfg.radiusServerIp} onChange={e => update({ radiusServerIp: e.target.value })} placeholder="10.0.0.100" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>认证端口</div>
                <Input className="h-8 text-sm" value={cfg.radiusAuthPort} onChange={e => update({ radiusAuthPort: e.target.value })} placeholder="1812" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>计费端口</div>
                <Input className="h-8 text-sm" value={cfg.radiusAcctPort} onChange={e => update({ radiusAcctPort: e.target.value })} placeholder="1813" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>共享密钥</div>
                <Input className="h-8 text-sm" type="password" value={cfg.radiusKey} onChange={e => update({ radiusKey: e.target.value })} placeholder="radius_secret" />
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h4 className="text-sm font-semibold mb-3" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>本地用户</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>用户名</div>
              <Input className="h-8 text-sm" value={cfg.localUser} onChange={e => update({ localUser: e.target.value })} placeholder="admin" />
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>密码</div>
              <Input className="h-8 text-sm" type="password" value={cfg.localPwd} onChange={e => update({ localPwd: e.target.value })} />
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>用户角色</div>
              <Select value={cfg.localRole} onValueChange={v => update({ localRole: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="network-admin">network-admin（管理员）</SelectItem>
                  <SelectItem value="network-operator">network-operator（只读）</SelectItem>
                </SelectContent>
              </Select>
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('aaa.cfg', cli)}>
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
        defaultName={`AAA-配置`}
        configType={"AAA"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}