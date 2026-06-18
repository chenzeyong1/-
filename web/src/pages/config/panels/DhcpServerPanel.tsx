import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface Pool { id:string; name:string; network:string; mask:string; gateway:string; dns1:string; dns2:string; lease:number; excluded:string }
function genCli(pools: Pool[]) {
  const lines = ['system-view', '', 'dhcp enable', '']
  pools.forEach(p => {
    lines.push(`dhcp server pool ${p.name}`)
    lines.push(` network ${p.network} mask ${p.mask}`)
    if (p.gateway) lines.push(` gateway-list ${p.gateway}`)
    if (p.dns1) lines.push(` dns-list ${p.dns1}${p.dns2?' '+p.dns2:''}`)
    lines.push(` expired day ${p.lease}`)
    lines.push('#', '')
    if (p.excluded) {
      p.excluded.split(/[,\s]+/).filter(Boolean).forEach(ip => lines.push(`dhcp server forbidden-ip ${ip}`))
    }
  })
  return lines.join('\n')
}
const DEFAULT: Omit<Pool,'id'> = { name:'POOL_VLAN10', network:'192.168.10.0', mask:'255.255.255.0', gateway:'192.168.10.254', dns1:'8.8.8.8', dns2:'8.8.4.4', lease:1, excluded:'192.168.10.254' }
export default function DhcpServerPanel() {
  const [pools, setPools] = useState<Pool[]>([{ id:'1', ...DEFAULT }])
  const [sel, setSel] = useState('1')
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const cur = pools.find(p => p.id === sel)
  const upd = (u: Partial<Pool>) => setPools(p => p.map(x => x.id===sel?{...x,...u}:x))
  const cli = genCli(pools)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return (
    <div className="flex gap-4">
      <div className="flex-1 space-y-3">
        <div className="flex gap-2 flex-wrap">
          {pools.map(p => (
            <button key={p.id} onClick={() => setSel(p.id)} className="px-3 py-1.5 rounded-lg text-xs border" style={sel===p.id?{background:'linear-gradient(135deg,#FF3141,#FF6B35)',color:'white',borderColor:'transparent'}:{background:'white',color:'#444',borderColor:'#E8E8E8'}}>{p.name}</button>
          ))}
          <button onClick={() => { const id=Date.now().toString(); setPools(p=>[...p,{id,...DEFAULT,name:`POOL_VLAN${p.length+1}0`}]); setSel(id) }} className="px-3 py-1.5 rounded-lg text-xs border" style={{background:'white',color:'#999',borderColor:'#E8E8E8'}}><Plus size={10} className="inline"/>新增</button>
        </div>
        {cur && (
          <div className="rounded-xl border p-5 space-y-3" style={{background:'white',borderColor:'#F0F0F0'}}>
            <h3 className="text-sm font-semibold" style={{color:'#1A1A1A',borderBottom:'2px solid #FF3141',display:'inline-block',paddingBottom:'4px'}}>DHCP服务器配置</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><div className="text-xs mb-1" style={{color:'#999'}}>地址池名称</div><Input className="h-8 text-sm" value={cur.name} onChange={e => upd({name:e.target.value})}/></div>
              <div><div className="text-xs mb-1" style={{color:'#999'}}>网络地址</div><Input className="h-8 text-sm" value={cur.network} onChange={e => upd({network:e.target.value})}/></div>
              <div><div className="text-xs mb-1" style={{color:'#999'}}>子网掩码</div><Input className="h-8 text-sm" value={cur.mask} onChange={e => upd({mask:e.target.value})}/></div>
              <div><div className="text-xs mb-1" style={{color:'#999'}}>网关</div><Input className="h-8 text-sm" value={cur.gateway} onChange={e => upd({gateway:e.target.value})}/></div>
              <div><div className="text-xs mb-1" style={{color:'#999'}}>DNS 1</div><Input className="h-8 text-sm" value={cur.dns1} onChange={e => upd({dns1:e.target.value})}/></div>
              <div><div className="text-xs mb-1" style={{color:'#999'}}>DNS 2</div><Input className="h-8 text-sm" value={cur.dns2} onChange={e => upd({dns2:e.target.value})}/></div>
              <div><div className="text-xs mb-1" style={{color:'#999'}}>租约（天）</div><Input className="h-8 text-sm" type="number" value={cur.lease} onChange={e => upd({lease:Number(e.target.value)})}/></div>
              <div><div className="text-xs mb-1" style={{color:'#999'}}>排除地址（逗号分隔）</div><Input className="h-8 text-sm" value={cur.excluded} onChange={e => upd({excluded:e.target.value})}/></div>
            </div>
          </div>
        )}
      </div>
      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{background:'#0D1117',borderColor:'#30363D'}}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{borderColor:'#F0F0F0'}}>
            <h4 className="text-sm font-semibold">配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>{copied?<><CheckCircle2 size={10} className="text-green-500"/>已复制</>:<><Copy size={10}/>复制</>}</Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('dhcp.cfg',cli)}><Download size={10}/>下载</Button>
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
        defaultName={`DHCP Server-配置`}
        configType={"DHCP Server"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}