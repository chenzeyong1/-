import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface IsolateGroup { id: string; groupId: string; ports: string }
function genCli(groups: IsolateGroup[]) {
  const lines: string[] = ['system-view', '']
  groups.forEach(g => {
    if (!g.groupId) return
    // H3C: 必须先创建隔离组
    lines.push(`port-isolate group ${g.groupId}`)
    const ports = g.ports.split(/[,\s]+/).filter(Boolean)
    ports.forEach(p => {
      lines.push(`interface ${p}`)
      lines.push(` port-isolate enable group ${g.groupId}`)
      lines.push(' quit')
    })
    lines.push('')
  })
  lines.push('quit')
  return lines.join('\n')
}
export default function PortIsolatePanel() {
  const [groups, setGroups] = useState<IsolateGroup[]>([{ id:'1', groupId:'1', ports:'' }])
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const add = () => setGroups(p => [...p, { id: Date.now().toString(), groupId: String(p.length+1), ports:'' }])
  const remove = (id: string) => setGroups(p => p.filter(g => g.id !== id))
  const update = (id: string, u: Partial<IsolateGroup>) => setGroups(p => p.map(g => g.id === id ? {...g,...u} : g))
  const cli = genCli(groups)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <div className="rounded-xl border p-5" style={{ background:'white', borderColor:'#F0F0F0' }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color:'#1A1A1A', borderBottom:'2px solid #FF3141', display:'inline-block', paddingBottom:'4px' }}>端口隔离</h3>
            <Button size="sm" onClick={add} className="h-7 gap-1 text-xs"><Plus size={11}/>添加隔离组</Button>
          </div>
          <div className="space-y-3">
            {groups.map(g => (
              <div key={g.id} className="flex items-center gap-3 p-3 rounded-lg border" style={{borderColor:'#F0F0F0'}}>
                <div><div className="text-xs mb-1" style={{color:'#999'}}>隔离组ID</div><Input className="h-7 text-xs w-20" value={g.groupId} onChange={e => update(g.id,{groupId:e.target.value})}/></div>
                <div className="flex-1"><div className="text-xs mb-1" style={{color:'#999'}}>隔离端口（逗号分隔）</div><Input className="h-7 text-xs" value={g.ports} onChange={e => update(g.id,{ports:e.target.value})} placeholder="GigabitEthernet1/0/1,GigabitEthernet1/0/2"/></div>
                <button onClick={() => remove(g.id)} className="mt-5"><span className="px-2 py-1 rounded text-xs" style={{background:'#FEF2F2',color:'#EF4444'}}>删除</span></button>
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
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>{copied ? <><CheckCircle2 size={10} className="text-green-500"/>已复制</> : <><Copy size={10}/>复制</>}</Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('port-isolate.cfg', cli)}><Download size={10}/>下载</Button>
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
        defaultName={`端口隔离-配置`}
        configType={"端口隔离"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}