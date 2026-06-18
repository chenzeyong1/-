import { useState } from 'react'
import { Plus, Trash2, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface Route { id: string; dest: string; mask: string; nextHop: string; preference: number; desc: string }

function genCli(routes: Route[]) {
  return ['system-view', '', ...routes.map(r =>
    `ip route-static ${r.dest} ${r.mask} ${r.nextHop}${r.preference !== 60 ? ` preference ${r.preference}` : ''}${r.desc ? ` description ${r.desc}` : ''}`
  ), '#'].join('\n')
}

export default function RoutingPanel() {
  const [routes, setRoutes] = useState<Route[]>([
    { id: '1', dest: '0.0.0.0', mask: '0.0.0.0', nextHop: '192.168.1.254', preference: 60, desc: '默认路由' },
  ])
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)

  const add = () => setRoutes(p => [...p, { id: Date.now().toString(), dest: '', mask: '255.255.255.0', nextHop: '', preference: 60, desc: '' }])
  const remove = (id: string) => setRoutes(p => p.filter(r => r.id !== id))
  const update = (id: string, u: Partial<Route>) => setRoutes(p => p.map(r => r.id === id ? { ...r, ...u } : r))

  const cli = genCli(routes)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>路由配置</h3>
            <Button size="sm" onClick={add} className="h-7 gap-1 text-xs"><Plus size={11} /> 添加路由</Button>
          </div>
          <div className="space-y-2">
            {routes.map(r => (
              <div key={r.id} className="grid grid-cols-6 gap-2 items-center p-3 rounded-lg border" style={{ borderColor: '#F0F0F0' }}>
                <Input className="h-7 text-xs" value={r.dest} onChange={e => update(r.id, { dest: e.target.value })} placeholder="目的地址" />
                <Input className="h-7 text-xs" value={r.mask} onChange={e => update(r.id, { mask: e.target.value })} placeholder="掩码" />
                <Input className="h-7 text-xs" value={r.nextHop} onChange={e => update(r.id, { nextHop: e.target.value })} placeholder="下一跳" />
                <Input className="h-7 text-xs" type="number" value={r.preference} onChange={e => update(r.id, { preference: Number(e.target.value) })} placeholder="优先级" />
                <Input className="h-7 text-xs" value={r.desc} onChange={e => update(r.id, { desc: e.target.value })} placeholder="描述" />
                <button onClick={() => remove(r.id)}>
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('routing.cfg', cli)}><Download size={10}/>下载</Button>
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
        defaultName={`静态路由-配置`}
        configType={"静态路由"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}