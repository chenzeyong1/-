import { useState } from 'react'
import { Plus, Trash2, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface VlanEntry { id: string; vlanId: string; name: string }
interface IfaceEntry { id: string; iface: string; mode: 'access' | 'trunk' | 'hybrid'; pvid: string; allowVlan: string; stp: 'on' | 'off' }

function generateCli(vlans: VlanEntry[], ifaces: IfaceEntry[]): string {
  const lines: string[] = ['system-view', '']
  if (vlans.length > 0) {
    lines.push(`vlan batch ${vlans.map(v => v.vlanId).join(' ')}`)
    vlans.forEach(v => {
      lines.push(`vlan ${v.vlanId}`)
      if (v.name) lines.push(` name ${v.name}`)
      lines.push('quit')
    })
    lines.push('')
  }
  ifaces.forEach(i => {
    lines.push(`interface ${i.iface}`)
    if (i.mode === 'access') {
      lines.push(` port link-type access`)
      if (i.pvid) lines.push(` port default vlan ${i.pvid}`)
    } else if (i.mode === 'trunk') {
      lines.push(` port link-type trunk`)
      if (i.allowVlan) lines.push(` port trunk allow-pass vlan ${i.allowVlan}`)
    } else {
      lines.push(` port link-type hybrid`)
      if (i.pvid) lines.push(` port hybrid pvid vlan ${i.pvid}`)
    }
    if (i.stp === 'on') lines.push(` stp enable`)
    lines.push('quit')
    lines.push('')
  })
  return lines.join('\n')
}

export default function VlanPanel() {
  const [vlans, setVlans] = useState<VlanEntry[]>([
    { id: '1', vlanId: '100', name: 'VLAN100' },
  ])
  const [ifaces, setIfaces] = useState<IfaceEntry[]>([
    { id: '1', iface: 'GigabitEthernet0/0/1', mode: 'access', pvid: '100', allowVlan: '', stp: 'on' },
    { id: '2', iface: 'GigabitEthernet0/0/2', mode: 'access', pvid: '100', allowVlan: '', stp: 'on' },
  ])
  const [newVlanId, setNewVlanId] = useState('')
  const [newVlanName, setNewVlanName] = useState('')
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)

  const addVlan = () => {
    if (!newVlanId.trim()) return
    setVlans(p => [...p, { id: Date.now().toString(), vlanId: newVlanId.trim(), name: newVlanName.trim() }])
    setNewVlanId(''); setNewVlanName('')
  }

  const removeVlan = (id: string) => setVlans(p => p.filter(v => v.id !== id))

  const addIface = () => setIfaces(p => [...p, { id: Date.now().toString(), iface: '', mode: 'access', pvid: '', allowVlan: '', stp: 'on' }])
  const removeIface = (id: string) => setIfaces(p => p.filter(i => i.id !== id))
  const updateIface = (id: string, u: Partial<IfaceEntry>) => setIfaces(p => p.map(i => i.id === id ? { ...i, ...u } : i))

  const cli = generateCli(vlans, ifaces)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4 h-full">
      {/* 左：表单 */}
      <div className="flex-1 min-w-0 space-y-5">
        {/* VLAN 基本配置 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>VLAN配置</h3>

          <div className="mb-3">
            <h4 className="text-xs font-semibold mb-3" style={{ color: '#666' }}>VLAN基本配置</h4>
            <div className="flex items-center gap-2 mb-3">
              <div className="flex-1">
                <div className="text-xs mb-1" style={{ color: '#999' }}>VLAN ID</div>
                <Input value={newVlanId} onChange={e => setNewVlanId(e.target.value)} placeholder="例如: 10,20-30" className="h-8 text-sm" onKeyDown={e => e.key === 'Enter' && addVlan()} />
              </div>
              <div className="flex-1">
                <div className="text-xs mb-1" style={{ color: '#999' }}>VLAN名称</div>
                <Input value={newVlanName} onChange={e => setNewVlanName(e.target.value)} placeholder="例如: 测试VLAN" className="h-8 text-sm" onKeyDown={e => e.key === 'Enter' && addVlan()} />
              </div>
              <div className="mt-5">
                <Button size="sm" onClick={addVlan} className="h-8 gap-1 text-xs">
                  <Plus size={12} /> 添加VLAN
                </Button>
              </div>
            </div>

            {/* VLAN 列表 */}
            {vlans.length > 0 && (
              <div className="rounded-lg overflow-hidden" style={{ border: '1px solid #F0F0F0' }}>
                <div className="grid grid-cols-3 px-3 py-2 text-xs font-medium" style={{ background: '#FAFAFA', color: '#888' }}>
                  <span>VLAN ID</span>
                  <span>名称</span>
                  <span>操作</span>
                </div>
                {vlans.map(v => (
                  <div key={v.id} className="grid grid-cols-3 px-3 py-2.5 text-sm items-center border-t" style={{ borderColor: '#F5F5F5' }}>
                    <span style={{ color: '#1A1A1A' }}>{v.vlanId}</span>
                    <span style={{ color: '#555' }}>{v.name || '—'}</span>
                    <button onClick={() => removeVlan(v.id)} className="text-left">
                      <span className="px-2 py-1 rounded text-xs" style={{ background: '#FEF2F2', color: '#EF4444' }}>删除</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 接口配置 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>接口配置</h4>
            <Button size="sm" onClick={addIface} className="h-7 gap-1 text-xs">
              <Plus size={11} /> 添加接口
            </Button>
          </div>

          {ifaces.length > 0 && (
            <div className="rounded-lg overflow-hidden" style={{ border: '1px solid #F0F0F0' }}>
              <div className="grid grid-cols-6 gap-1 px-3 py-2 text-xs font-medium" style={{ background: '#FAFAFA', color: '#888' }}>
                <span className="col-span-2">接口名称</span>
                <span>模式</span>
                <span>允许VLAN</span>
                <span>生成树</span>
                <span>操作</span>
              </div>
              {ifaces.map(i => (
                <div key={i.id} className="grid grid-cols-6 gap-1 px-3 py-2 items-center border-t" style={{ borderColor: '#F5F5F5' }}>
                  <Input className="h-7 text-xs col-span-2" value={i.iface} onChange={e => updateIface(i.id, { iface: e.target.value })} placeholder="GigabitEthernet0/0/1" />
                  <Select value={i.mode} onValueChange={v => updateIface(i.id, { mode: v as any })}>
                    <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="access">Access</SelectItem>
                      <SelectItem value="trunk">Trunk</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input className="h-7 text-xs" value={i.mode === 'trunk' ? i.allowVlan : i.pvid} onChange={e => updateIface(i.id, i.mode === 'trunk' ? { allowVlan: e.target.value } : { pvid: e.target.value })} placeholder={i.mode === 'trunk' ? '10 20 30' : '100'} />
                  <Select value={i.stp} onValueChange={v => updateIface(i.id, { stp: v as any })}>
                    <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="on">开启</SelectItem>
                      <SelectItem value="off">关闭</SelectItem>
                    </SelectContent>
                  </Select>
                  <button onClick={() => removeIface(i.id)}>
                    <span className="px-2 py-1 rounded text-xs" style={{ background: '#FEF2F2', color: '#EF4444' }}>删除</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 右：配置预览 */}
      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{ background: '#0D1117', borderColor: '#30363D' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#30363D' }}>
            <h4 className="text-sm font-semibold" style={{ color: '#E6EDF3' }}>配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>
                {copied ? <><CheckCircle2 size={10} className="text-green-500" />已复制</> : <><Copy size={10} />复制</>}
              </Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('vlan-config.cfg', cli)}>
                <Download size={10} /> 下载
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
            {cli || <span style={{ color: '#bbb' }}>// 配置将在此处生成</span>}
          </pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`VLAN-配置`}
        configType={"VLAN"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}