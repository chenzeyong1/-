import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface Dot1xConfig {
  globalEnable: boolean
  authMode: 'port-based' | 'mac-based'
  radiusScheme: string
  interfaces: { id: string; iface: string; enable: boolean; accessVlan: string; guestVlan: string }[]
  maxOnline: string
  handshakeEnable: boolean
}

function generateCli(c: Dot1xConfig): string {
  const lines: string[] = ['system-view', '']
  if (c.globalEnable) {
    // H3C: 全局开启 dot1x 是独立命令，不是视图
    lines.push('dot1x')
    // 认证方法是独立系统视图命令
    lines.push(`dot1x authentication-method ${c.authMode === 'mac-based' ? 'chap' : 'eap'}`)
    lines.push('')
  }
  c.interfaces.forEach(i => {
    if (!i.iface) return
    lines.push(`interface ${i.iface}`)
    // H3C 接口下开启 dot1x 用 dot1x（不是 dot1x enable）
    if (i.enable) lines.push(' dot1x')
    // 端口认证模式：macbased（默认）或 portbased
    lines.push(` dot1x port-method ${c.authMode}`)
    if (i.accessVlan) lines.push(` port default vlan ${i.accessVlan}`)
    if (i.guestVlan) lines.push(` dot1x guest-vlan ${i.guestVlan}`)
    lines.push(' quit')
    lines.push('')
  })
  return lines.join('\n').trim()
}

const DEFAULT: Dot1xConfig = { globalEnable: true, authMode: 'port-based', radiusScheme: 'radius_grp', interfaces: [{ id: '1', iface: '', enable: true, accessVlan: '10', guestVlan: '99' }], maxOnline: '128', handshakeEnable: true }

export default function Dot1xPanel() {
  const [cfg, setCfg] = useState<Dot1xConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const update = (u: Partial<Dot1xConfig>) => setCfg(p => ({ ...p, ...u }))
  const addIface = () => setCfg(p => ({ ...p, interfaces: [...p.interfaces, { id: Date.now().toString(), iface: '', enable: true, accessVlan: '', guestVlan: '' }] }))
  const removeIface = (id: string) => setCfg(p => ({ ...p, interfaces: p.interfaces.filter(i => i.id !== id) }))
  const updateIface = (id: string, u: any) => setCfg(p => ({ ...p, interfaces: p.interfaces.map(i => i.id === id ? { ...i, ...u } : i) }))
  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>802.1X 全局配置</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>认证模式</div>
              <Select value={cfg.authMode} onValueChange={v => update({ authMode: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="port-based">基于端口（port-based）</SelectItem>
                  <SelectItem value="mac-based">基于 MAC（mac-based）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>最大在线用户数</div>
              <Input className="h-8 text-sm" value={cfg.maxOnline} onChange={e => update({ maxOnline: e.target.value })} placeholder="128" />
            </div>
          </div>
          <div className="flex gap-4 mt-3">
            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: '#555' }}>
              <input type="checkbox" checked={cfg.handshakeEnable} onChange={e => update({ handshakeEnable: e.target.checked })} />
              启用握手检测
            </label>
          </div>
        </div>

        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>接口配置</h4>
            <Button size="sm" onClick={addIface} className="h-7 gap-1 text-xs"><Plus size={11} />添加接口</Button>
          </div>
          <div className="space-y-2">
            {cfg.interfaces.map(i => (
              <div key={i.id} className="grid grid-cols-4 gap-2 items-end">
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>接口</div>
                  <Input className="h-8 text-xs" value={i.iface} onChange={e => updateIface(i.id, { iface: e.target.value })} placeholder="GE1/0/1" />
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>认证 VLAN</div>
                  <Input className="h-8 text-xs" value={i.accessVlan} onChange={e => updateIface(i.id, { accessVlan: e.target.value })} placeholder="10" />
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>Guest VLAN</div>
                  <Input className="h-8 text-xs" value={i.guestVlan} onChange={e => updateIface(i.id, { guestVlan: e.target.value })} placeholder="99" />
                </div>
                <div className="flex items-center gap-1">
                  <label className="flex items-center gap-1 text-xs cursor-pointer whitespace-nowrap" style={{ color: '#555' }}>
                    <input type="checkbox" checked={i.enable} onChange={e => updateIface(i.id, { enable: e.target.checked })} />
                    启用
                  </label>
                  {cfg.interfaces.length > 1 && (
                    <button onClick={() => removeIface(i.id)}>
                      <span className="px-1.5 py-1 rounded text-xs ml-1" style={{ background: '#FEF2F2', color: '#EF4444' }}>删</span>
                    </button>
                  )}
                </div>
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('dot1x.cfg', cli)}>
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
        defaultName={`802.1X-配置`}
        configType={"802.1X"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}