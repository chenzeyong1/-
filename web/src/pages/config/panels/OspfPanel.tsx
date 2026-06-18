import { useState } from 'react'
import { Plus, Trash2, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface OspfArea { id: string; areaId: string; network: string; wildcard: string }
interface OspfConfig {
  processId: string
  routerId: string
  areas: OspfArea[]
  authType: 'none' | 'simple' | 'md5'
  authKey: string
  importStatic: boolean
  importDirect: boolean
}

function generateCli(cfg: OspfConfig): string {
  const lines: string[] = ['system-view', '']
  if (cfg.routerId) {
    lines.push(`router id ${cfg.routerId}`)
    lines.push('')
  }
  lines.push(`ospf ${cfg.processId}`)
  if (cfg.importStatic) lines.push(' import-route static')
  if (cfg.importDirect) lines.push(' import-route direct')
  cfg.areas.forEach(a => {
    lines.push(` area ${a.areaId}`)
    if (a.network && a.wildcard) lines.push(`  network ${a.network} ${a.wildcard}`)
    if (cfg.authType === 'simple') lines.push(`  authentication-mode simple cipher ${cfg.authKey}`)
    if (cfg.authType === 'md5') lines.push(`  authentication-mode md5 1 cipher ${cfg.authKey}`)
    lines.push(' quit')
  })
  lines.push('quit')
  return lines.join('\n')
}

const DEFAULT: OspfConfig = {
  processId: '1', routerId: '', areas: [{ id: '1', areaId: '0', network: '192.168.1.0', wildcard: '0.0.0.255' }],
  authType: 'none', authKey: '', importStatic: false, importDirect: false,
}

export default function OspfPanel() {
  const [cfg, setCfg] = useState<OspfConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)

  const update = (u: Partial<OspfConfig>) => setCfg(p => ({ ...p, ...u }))
  const addArea = () => setCfg(p => ({ ...p, areas: [...p.areas, { id: Date.now().toString(), areaId: '', network: '', wildcard: '0.0.0.255' }] }))
  const removeArea = (id: string) => setCfg(p => ({ ...p, areas: p.areas.filter(a => a.id !== id) }))
  const updateArea = (id: string, u: Partial<OspfArea>) => setCfg(p => ({ ...p, areas: p.areas.map(a => a.id === id ? { ...a, ...u } : a) }))

  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>OSPF 基本配置</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>进程号</div>
              <Input className="h-8 text-sm" value={cfg.processId} onChange={e => update({ processId: e.target.value })} placeholder="1" />
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>Router ID（可选）</div>
              <Input className="h-8 text-sm" value={cfg.routerId} onChange={e => update({ routerId: e.target.value })} placeholder="1.1.1.1" />
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>认证方式</div>
              <Select value={cfg.authType} onValueChange={v => update({ authType: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">不认证</SelectItem>
                  <SelectItem value="simple">Simple 密码</SelectItem>
                  <SelectItem value="md5">MD5</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {cfg.authType !== 'none' && (
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>认证密钥</div>
                <Input className="h-8 text-sm" type="password" value={cfg.authKey} onChange={e => update({ authKey: e.target.value })} placeholder="密钥" />
              </div>
            )}
          </div>
          <div className="flex gap-4 mt-3">
            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: '#555' }}>
              <input type="checkbox" checked={cfg.importStatic} onChange={e => update({ importStatic: e.target.checked })} />
              引入静态路由
            </label>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: '#555' }}>
              <input type="checkbox" checked={cfg.importDirect} onChange={e => update({ importDirect: e.target.checked })} />
              引入直连路由
            </label>
          </div>
        </div>

        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>Area 配置</h4>
            <Button size="sm" onClick={addArea} className="h-7 gap-1 text-xs"><Plus size={11} />添加区域</Button>
          </div>
          <div className="space-y-2">
            {cfg.areas.map(a => (
              <div key={a.id} className="grid grid-cols-4 gap-2 items-center">
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>Area ID</div>
                  <Input className="h-8 text-sm" value={a.areaId} onChange={e => updateArea(a.id, { areaId: e.target.value })} placeholder="0" />
                </div>
                <div className="col-span-2">
                  <div className="text-xs mb-1" style={{ color: '#999' }}>Network 地址</div>
                  <Input className="h-8 text-sm" value={a.network} onChange={e => updateArea(a.id, { network: e.target.value })} placeholder="192.168.1.0" />
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>反掩码</div>
                  <Input className="h-8 text-sm" value={a.wildcard} onChange={e => updateArea(a.id, { wildcard: e.target.value })} placeholder="0.0.0.255" />
                </div>
                {cfg.areas.length > 1 && (
                  <button onClick={() => removeArea(a.id)} className="mt-5">
                    <span className="px-2 py-1 rounded text-xs" style={{ background: '#FEF2F2', color: '#EF4444' }}>删除</span>
                  </button>
                )}
              </div>
            ))}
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('ospf.cfg', cli)}>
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
        defaultName={`OSPF-配置`}
        configType={"OSPF"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}