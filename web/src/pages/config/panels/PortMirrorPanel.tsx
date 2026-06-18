import { useState } from 'react'
import { Plus, Trash2, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface MirrorSession {
  id: string
  groupId: string
  srcPorts: string
  direction: 'inbound' | 'outbound' | 'both'
  destPort: string
}

function genCli(sessions: MirrorSession[]): string {
  const lines: string[] = ['system-view', '']
  sessions.forEach(s => {
    if (!s.groupId || !s.srcPorts || !s.destPort) return
    // H3C: mirroring-group N local
    lines.push(`mirroring-group ${s.groupId} local`)
    // 配置源端口（多个端口空格分隔）
    const ports = s.srcPorts.trim().replace(/,/g, ' ')
    lines.push(`mirroring-group ${s.groupId} mirroring-port ${ports} ${s.direction}`)
    // 配置目的端口
    lines.push(`mirroring-group ${s.groupId} monitor-port ${s.destPort.trim()}`)
    // 目的端口需关闭 STP
    lines.push(`interface ${s.destPort.trim()}`)
    lines.push(' undo stp enable')
    lines.push(' quit')
    lines.push('')
  })
  lines.push('quit')
  return lines.join('\n')
}

export default function PortMirrorPanel() {
  const [sessions, setSessions] = useState<MirrorSession[]>([
    { id: '1', groupId: '1', srcPorts: 'GigabitEthernet1/0/1', direction: 'both', destPort: 'GigabitEthernet1/0/24' }
  ])
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)

  const add = () => setSessions(p => [...p, {
    id: Date.now().toString(),
    groupId: String(p.length + 1),
    srcPorts: '',
    direction: 'both',
    destPort: ''
  }])
  const remove = (id: string) => setSessions(p => p.filter(s => s.id !== id))
  const update = (id: string, u: Partial<MirrorSession>) =>
    setSessions(p => p.map(s => s.id === id ? { ...s, ...u } : s))

  const cli = genCli(sessions)
  const doCopy = () => {
    navigator.clipboard.writeText(cli)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>
                端口镜像（本地镜像组）
              </h3>
              <p className="text-xs mt-2" style={{ color: '#999' }}>将源端口流量复制到目的端口（抓包/流量分析）。目的端口会自动关闭 STP。</p>
            </div>
            <Button size="sm" onClick={add} className="h-7 gap-1 text-xs">
              <Plus size={11} />添加镜像组
            </Button>
          </div>
          <div className="space-y-3">
            {sessions.map((s, idx) => (
              <div key={s.id} className="p-4 rounded-lg border space-y-3" style={{ borderColor: '#F0F0F0', background: '#FAFAFA' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium" style={{ color: '#555' }}>镜像组 {idx + 1}</span>
                  {sessions.length > 1 && (
                    <button onClick={() => remove(s.id)}>
                      <Trash2 size={13} style={{ color: '#EF4444' }} />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs mb-1" style={{ color: '#999' }}>镜像组 ID</div>
                    <Input className="h-8 text-sm" value={s.groupId}
                      onChange={e => update(s.id, { groupId: e.target.value })} placeholder="1" />
                  </div>
                  <div>
                    <div className="text-xs mb-1" style={{ color: '#999' }}>镜像方向</div>
                    <select className="h-8 text-sm px-2 rounded-lg border w-full" style={{ borderColor: '#E8E8E8' }}
                      value={s.direction} onChange={e => update(s.id, { direction: e.target.value as any })}>
                      <option value="both">双向（both）</option>
                      <option value="inbound">入方向（inbound）</option>
                      <option value="outbound">出方向（outbound）</option>
                    </select>
                  </div>
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>源端口（多个端口用空格或逗号分隔）</div>
                  <Input className="h-8 text-sm" value={s.srcPorts}
                    onChange={e => update(s.id, { srcPorts: e.target.value })}
                    placeholder="GigabitEthernet1/0/1 GigabitEthernet1/0/2" />
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: '#999' }}>目的端口（连接抓包/分析设备，专用）</div>
                  <Input className="h-8 text-sm" value={s.destPort}
                    onChange={e => update(s.id, { destPort: e.target.value })}
                    placeholder="GigabitEthernet1/0/24" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CLI 预览 */}
      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{ background: '#0D1117', borderColor: '#30363D' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#30363D' }}>
            <h4 className="text-sm font-semibold" style={{ color: '#E6EDF3' }}>配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>
                {copied ? <><CheckCircle2 size={10} className="text-green-500" />已复制</> : <><Copy size={10} />复制</>}
              </Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('port-mirror.cfg', cli)}>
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
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto"
            style={{ maxHeight: 'calc(100vh - 320px)', background: '#0D1117', color: '#3FB950', fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>{cli}</pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`端口镜像-配置`}
        configType={"端口镜像"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}