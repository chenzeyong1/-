import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, Trash2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface NtpServer { id: string; ip: string; prefer: boolean }
interface NtpConfig { mode: 'unicast' | 'broadcast'; servers: NtpServer[]; timezone: string; offset: string; authEnable: boolean; authKey: string; authKeyId: string }

function generateCli(c: NtpConfig): string {
  const lines: string[] = ['system-view', '']
  if (c.timezone && c.offset) {
    lines.push(`clock timezone ${c.timezone} add ${c.offset}:00:00`)
  }
  if (c.authEnable && c.authKeyId && c.authKey) {
    lines.push(`ntp-service authentication enable`)
    lines.push(`ntp-service authentication-keyid ${c.authKeyId} authentication-mode md5 cipher ${c.authKey}`)
    lines.push(`ntp-service reliable authentication-keyid ${c.authKeyId}`)
  }
  c.servers.forEach(s => {
    const prefer = s.prefer ? ' prefer' : ''
    const auth = c.authEnable && c.authKeyId ? ` authentication-keyid ${c.authKeyId}` : ''
    lines.push(`ntp-service unicast-server ${s.ip}${auth}${prefer}`)
  })
  return lines.join('\n')
}

const DEFAULT: NtpConfig = { mode: 'unicast', servers: [{ id: '1', ip: '10.0.0.1', prefer: true }], timezone: 'China-Standard-Time', offset: '8', authEnable: false, authKey: '', authKeyId: '1' }

export default function NtpPanel() {
  const [cfg, setCfg] = useState<NtpConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const update = (u: Partial<NtpConfig>) => setCfg(p => ({ ...p, ...u }))
  const addServer = () => setCfg(p => ({ ...p, servers: [...p.servers, { id: Date.now().toString(), ip: '', prefer: false }] }))
  const removeServer = (id: string) => setCfg(p => ({ ...p, servers: p.servers.filter(s => s.id !== id) }))
  const updateServer = (id: string, u: Partial<NtpServer>) => setCfg(p => ({ ...p, servers: p.servers.map(s => s.id === id ? { ...s, ...u } : s) }))
  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>NTP 时间同步配置</h3>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>时区名称</div>
              <Input className="h-8 text-sm" value={cfg.timezone} onChange={e => update({ timezone: e.target.value })} placeholder="China-Standard-Time" />
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>UTC 偏移（小时）</div>
              <Input className="h-8 text-sm" value={cfg.offset} onChange={e => update({ offset: e.target.value })} placeholder="8" />
            </div>
          </div>

          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-medium" style={{ color: '#555' }}>NTP 服务器列表</div>
            <Button size="sm" onClick={addServer} className="h-7 gap-1 text-xs"><Plus size={11} />添加服务器</Button>
          </div>
          <div className="space-y-2">
            {cfg.servers.map(s => (
              <div key={s.id} className="flex items-center gap-2">
                <Input className="h-8 text-sm flex-1" value={s.ip} onChange={e => updateServer(s.id, { ip: e.target.value })} placeholder="NTP 服务器 IP" />
                <label className="flex items-center gap-1 text-xs whitespace-nowrap cursor-pointer" style={{ color: '#555' }}>
                  <input type="checkbox" checked={s.prefer} onChange={e => updateServer(s.id, { prefer: e.target.checked })} />
                  首选
                </label>
                {cfg.servers.length > 1 && (
                  <button onClick={() => removeServer(s.id)}>
                    <span className="px-2 py-1 rounded text-xs" style={{ background: '#FEF2F2', color: '#EF4444' }}>删除</span>
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t" style={{ borderColor: '#F0F0F0' }}>
            <label className="flex items-center gap-2 text-xs mb-3 cursor-pointer" style={{ color: '#555' }}>
              <input type="checkbox" checked={cfg.authEnable} onChange={e => update({ authEnable: e.target.checked })} />
              启用 NTP 认证
            </label>
            {cfg.authEnable && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>Key ID</div>
                  <Input className="h-8 text-sm" value={cfg.authKeyId} onChange={e => update({ authKeyId: e.target.value })} placeholder="1" />
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>认证密钥</div>
                  <Input className="h-8 text-sm" type="password" value={cfg.authKey} onChange={e => update({ authKey: e.target.value })} />
                </div>
              </div>
            )}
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('ntp.cfg', cli)}>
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
        defaultName={`NTP-配置`}
        configType={"NTP"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}