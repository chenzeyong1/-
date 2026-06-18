import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface Binding { id: string; mac: string; ip: string; iface: string; vlan: string }
function genCli(bindings: Binding[]) {
  return ['system-view', '', ...bindings.flatMap(b => [
    `arp static ${b.ip} ${b.mac} vlan ${b.vlan} interface ${b.iface}`,
    '',
  ])].join('\n')
}
export default function IpBindPanel() {
  const [bindings, setBindings] = useState<Binding[]>([{ id:'1', mac:'', ip:'', iface:'', vlan:'' }])
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const add = () => setBindings(p => [...p, { id:Date.now().toString(), mac:'', ip:'', iface:'', vlan:'' }])
  const remove = (id:string) => setBindings(p => p.filter(b => b.id!==id))
  const update = (id:string, u:Partial<Binding>) => setBindings(p => p.map(b => b.id===id?{...b,...u}:b))
  const cli = genCli(bindings)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <div className="rounded-xl border p-5" style={{background:'white',borderColor:'#F0F0F0'}}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{color:'#1A1A1A',borderBottom:'2px solid #FF3141',display:'inline-block',paddingBottom:'4px'}}>IP端口绑定（静态ARP）</h3>
            <Button size="sm" onClick={add} className="h-7 gap-1 text-xs"><Plus size={11}/>添加绑定</Button>
          </div>
          <div className="rounded-lg overflow-hidden" style={{border:'1px solid #F0F0F0'}}>
            <div className="grid grid-cols-5 px-3 py-2 text-xs font-medium" style={{background:'#FAFAFA',color:'#888'}}>
              <span>IP地址</span><span>MAC地址</span><span>接口</span><span>VLAN</span><span>操作</span>
            </div>
            {bindings.map(b => (
              <div key={b.id} className="grid grid-cols-5 gap-2 px-3 py-2 items-center border-t" style={{borderColor:'#F5F5F5'}}>
                <Input className="h-7 text-xs" value={b.ip} onChange={e => update(b.id,{ip:e.target.value})} placeholder="192.168.1.100"/>
                <Input className="h-7 text-xs" value={b.mac} onChange={e => update(b.id,{mac:e.target.value})} placeholder="aabb-ccdd-eeff"/>
                <Input className="h-7 text-xs" value={b.iface} onChange={e => update(b.id,{iface:e.target.value})} placeholder="GE1/0/1"/>
                <Input className="h-7 text-xs" value={b.vlan} onChange={e => update(b.id,{vlan:e.target.value})} placeholder="100"/>
                <button onClick={() => remove(b.id)}><span className="px-2 py-1 rounded text-xs" style={{background:'#FEF2F2',color:'#EF4444'}}>删除</span></button>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{background:'#0D1117',borderColor:'#30363D'}}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{borderColor:'#F0F0F0'}}>
            <h4 className="text-sm font-semibold">配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>{copied?<><CheckCircle2 size={10} className="text-green-500"/>已复制</>:<><Copy size={10}/>复制</>}</Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('ip-bind.cfg',cli)}><Download size={10}/>下载</Button>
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
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{maxHeight:'calc(100vh - 320px)',background:'#0D1117',color:'#3FB950',fontFamily:'"JetBrains Mono",Menlo,Monaco,"Courier New",monospace'}}>{cli}</pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`IP绑定-配置`}
        configType={"IP绑定"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}