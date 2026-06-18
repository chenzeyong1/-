import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface AggGroup { id: string; aggId: string; mode: 'static' | 'dynamic'; members: string; desc: string }

function genCli(groups: AggGroup[]) {
  return ['system-view', '', ...groups.flatMap(g => {
    const lines = [`interface Bridge-Aggregation${g.aggId}`]
    if (g.desc) lines.push(` description ${g.desc}`)
    if (g.mode === 'dynamic') lines.push(` link-aggregation mode dynamic`)
    lines.push('quit', '')
    if (g.members) {
      g.members.split(/[,\s]+/).filter(Boolean).forEach(m => {
        lines.push(`interface ${m}`, ` port link-aggregation group ${g.aggId}`, 'quit', '')
      })
    }
    return lines
  })].join('\n')
}

export default function PortAggPanel() {
  const [groups, setGroups] = useState<AggGroup[]>([
    { id: '1', aggId: '1', mode: 'dynamic', members: 'GigabitEthernet1/0/1,GigabitEthernet1/0/2', desc: '上联聚合' }
  ])
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const add = () => setGroups(p => [...p, { id: Date.now().toString(), aggId: String(p.length + 1), mode: 'dynamic', members: '', desc: '' }])
  const remove = (id: string) => setGroups(p => p.filter(g => g.id !== id))
  const update = (id: string, u: Partial<AggGroup>) => setGroups(p => p.map(g => g.id === id ? { ...g, ...u } : g))
  const cli = genCli(groups)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>端口聚合（Bridge-Aggregation）</h3>
            <Button size="sm" onClick={add} className="h-7 gap-1 text-xs"><Plus size={11}/> 添加聚合组</Button>
          </div>
          <div className="space-y-3">
            {groups.map(g => (
              <div key={g.id} className="p-4 rounded-lg border space-y-3" style={{ borderColor: '#F0F0F0' }}>
                <div className="flex items-center gap-3">
                  <div><div className="text-xs mb-1" style={{color:'#999'}}>聚合ID</div><Input className="h-7 text-xs w-20" value={g.aggId} onChange={e => update(g.id, {aggId: e.target.value})} /></div>
                  <div><div className="text-xs mb-1" style={{color:'#999'}}>模式</div>
                    <select className="h-7 text-xs px-2 rounded border" style={{borderColor:'#E8E8E8'}} value={g.mode} onChange={e => update(g.id, {mode: e.target.value as any})}>
                      <option value="dynamic">LACP（动态）</option>
                      <option value="static">静态</option>
                    </select>
                  </div>
                  <div className="flex-1"><div className="text-xs mb-1" style={{color:'#999'}}>成员端口（逗号或空格分隔）</div><Input className="h-7 text-xs" value={g.members} onChange={e => update(g.id, {members: e.target.value})} placeholder="GigabitEthernet1/0/1,GigabitEthernet1/0/2" /></div>
                  <div className="flex-1"><div className="text-xs mb-1" style={{color:'#999'}}>描述</div><Input className="h-7 text-xs" value={g.desc} onChange={e => update(g.id, {desc: e.target.value})} /></div>
                  <button onClick={() => remove(g.id)} className="mt-5"><span className="px-2 py-1 rounded text-xs" style={{background:'#FEF2F2',color:'#EF4444'}}>删除</span></button>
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
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>{copied ? <><CheckCircle2 size={10} className="text-green-500"/>已复制</> : <><Copy size={10}/>复制</>}</Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('port-agg.cfg', cli)}><Download size={10}/>下载</Button>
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
        defaultName={`链路聚合-配置`}
        configType={"链路聚合"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}