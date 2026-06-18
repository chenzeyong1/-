import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface VrrpGroup { id: string; vrid: string; vlanif: string; virtualIp: string; priority: string; preempt: boolean; authEnable: boolean; authKey: string; trackIface: string }

function generateCli(groups: VrrpGroup[]): string {
  const lines: string[] = ['system-view', '']
  groups.forEach(g => {
    lines.push(`interface vlan-interface ${g.vlanif}`)
    lines.push(` vrrp vrid ${g.vrid} virtual-ip ${g.virtualIp}`)
    if (g.priority) lines.push(` vrrp vrid ${g.vrid} priority ${g.priority}`)
    if (g.preempt) lines.push(` vrrp vrid ${g.vrid} preempt-mode timer delay 5`)
    if (g.authEnable && g.authKey) lines.push(` vrrp vrid ${g.vrid} authentication-mode md5 ${g.authKey}`)
    if (g.trackIface) {
      lines.push(` vrrp vrid ${g.vrid} track interface ${g.trackIface} reduced 40`)
    }
    lines.push(' quit')
    lines.push('')
  })
  return lines.join('\n').trim()
}

const DEFAULT: VrrpGroup = { id: '1', vrid: '1', vlanif: '10', virtualIp: '192.168.10.254', priority: '120', preempt: true, authEnable: false, authKey: '', trackIface: '' }

export default function VrrpPanel() {
  const [groups, setGroups] = useState<VrrpGroup[]>([DEFAULT])
  const [sel, setSel] = useState('1')
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const current = groups.find(g => g.id === sel)
  const update = (u: Partial<VrrpGroup>) => setGroups(p => p.map(g => g.id === sel ? { ...g, ...u } : g))
  const addGroup = () => { const id = Date.now().toString(); setGroups(p => [...p, { ...DEFAULT, id, vrid: String(p.length + 1) }]); setSel(id) }
  const cli = generateCli(groups)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        <div className="flex gap-2 flex-wrap">
          {groups.map(g => (
            <button key={g.id} onClick={() => setSel(g.id)} className="px-3 py-1.5 rounded-lg text-xs border"
              style={sel === g.id ? { background: 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', borderColor: 'transparent' } : { background: 'white', color: '#555', borderColor: '#E8E8E8' }}>
              VRID {g.vrid} / Vlanif {g.vlanif}
            </button>
          ))}
          <Button size="sm" className="h-7 gap-1 text-xs" onClick={addGroup}><Plus size={11} />新增 VRRP 组</Button>
        </div>

        {current && (
          <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
            <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>VRRP 组配置</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>VRID（1-255）</div>
                <Input className="h-8 text-sm" value={current.vrid} onChange={e => update({ vrid: e.target.value })} placeholder="1" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>Vlanif 接口编号</div>
                <Input className="h-8 text-sm" value={current.vlanif} onChange={e => update({ vlanif: e.target.value })} placeholder="10" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>虚拟 IP 地址</div>
                <Input className="h-8 text-sm" value={current.virtualIp} onChange={e => update({ virtualIp: e.target.value })} placeholder="192.168.10.254" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>优先级（1-254，默认100）</div>
                <Input className="h-8 text-sm" value={current.priority} onChange={e => update({ priority: e.target.value })} placeholder="120（Master）/ 100（Backup）" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>跟踪上行接口（可选）</div>
                <Input className="h-8 text-sm" value={current.trackIface} onChange={e => update({ trackIface: e.target.value })} placeholder="GigabitEthernet1/0/1" />
              </div>
            </div>
            <div className="flex gap-4 mt-3">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: '#555' }}>
                <input type="checkbox" checked={current.preempt} onChange={e => update({ preempt: e.target.checked })} />
                抢占模式
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: '#555' }}>
                <input type="checkbox" checked={current.authEnable} onChange={e => update({ authEnable: e.target.checked })} />
                启用 MD5 认证
              </label>
            </div>
            {current.authEnable && (
              <div className="mt-3">
                <div className="text-xs mb-1" style={{ color: '#999' }}>认证密钥</div>
                <Input className="h-8 text-sm w-48" type="password" value={current.authKey} onChange={e => update({ authKey: e.target.value })} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{ background: '#0D1117', borderColor: '#30363D' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#30363D' }}>
            <h4 className="text-sm font-semibold" style={{ color: '#E6EDF3' }}>配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>
                {copied ? <><CheckCircle2 size={10} className="text-green-500" />已复制</> : <><Copy size={10} />复制</>}
              </Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('vrrp.cfg', cli)}>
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
        defaultName={`VRRP-配置`}
        configType={"VRRP"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}