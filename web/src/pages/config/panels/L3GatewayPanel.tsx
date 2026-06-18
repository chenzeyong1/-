import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface L3Iface { id: string; iface: string; ip: string; mask: string; vlanId: string }

function genCli(ifaces: L3Iface[]) {
  return ['system-view', '', ...ifaces.flatMap(i => [
    `interface Vlanif${i.vlanId}`,
    ` ip address ${i.ip} ${i.mask}`,
    'quit',
    '',
  ])].join('\n')
}

export default function L3GatewayPanel() {
  const [ifaces, setIfaces] = useState<L3Iface[]>([
    { id: '1', iface: 'Vlanif100', ip: '192.168.100.1', mask: '255.255.255.0', vlanId: '100' },
  ])
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const add = () => setIfaces(p => [...p, { id: Date.now().toString(), iface: '', ip: '', mask: '255.255.255.0', vlanId: '' }])
  const remove = (id: string) => setIfaces(p => p.filter(i => i.id !== id))
  const update = (id: string, u: Partial<L3Iface>) => setIfaces(p => p.map(i => i.id === id ? { ...i, ...u } : i))
  const cli = genCli(ifaces)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>三层网关（Vlanif）</h3>
            <Button size="sm" onClick={add} className="h-7 gap-1 text-xs"><Plus size={11} /> 添加网关</Button>
          </div>
          <div className="rounded-lg overflow-hidden" style={{ border: '1px solid #F0F0F0' }}>
            <div className="grid grid-cols-5 px-3 py-2 text-xs font-medium" style={{ background: '#FAFAFA', color: '#888' }}>
              <span>VLAN ID</span><span>IP地址</span><span>子网掩码</span><span>接口（自动）</span><span>操作</span>
            </div>
            {ifaces.map(i => (
              <div key={i.id} className="grid grid-cols-5 gap-2 px-3 py-2 items-center border-t" style={{ borderColor: '#F5F5F5' }}>
                <Input className="h-7 text-xs" value={i.vlanId} onChange={e => update(i.id, { vlanId: e.target.value, iface: `Vlanif${e.target.value}` })} placeholder="100" />
                <Input className="h-7 text-xs" value={i.ip} onChange={e => update(i.id, { ip: e.target.value })} placeholder="192.168.100.1" />
                <Input className="h-7 text-xs" value={i.mask} onChange={e => update(i.id, { mask: e.target.value })} placeholder="255.255.255.0" />
                <span className="text-xs" style={{ color: '#999' }}>Vlanif{i.vlanId}</span>
                <button onClick={() => remove(i.id)}>
                  <span className="px-2 py-1 rounded text-xs" style={{ background: '#FEF2F2', color: '#EF4444' }}>删除</span>
                </button>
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
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>{copied ? <><CheckCircle2 size={10} className="text-green-500"/>已复制</> : <><Copy size={10}/>复制</>}</Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('l3gw.cfg', cli)}><Download size={10}/>下载</Button>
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
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{ maxHeight: 'calc(100vh - 320px)', background: '#0D1117', color: '#3FB950', fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>{cli}</pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`三层网关-配置`}
        configType={"三层网关"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}