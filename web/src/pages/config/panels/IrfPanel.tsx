import { useState } from 'react'
import { Plus, Copy, Download, CheckCircle2, AlertCircle, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

/**
 * IRF 虚拟化配置 Panel
 * 来源：H3C S5570S-EI 配置指导 - 虚拟化技术指导 第1章 IRF
 * 配置流程：
 *   1. 修改成员编号（从1开始，主设备为1）
 *   2. 设置成员优先级（数值越大越优先成为主设备）
 *   3. 配置 IRF 端口（将物理接口绑定到 IRF-port）
 *   4. 激活 IRF 端口配置
 *   5. 可选：配置 MAD 检测（防分裂）
 */

interface IrfMember {
  id: string
  memberId: string
  newMemberId: string
  priority: string
  irfPort1: string    // 物理接口，逗号分隔
  irfPort2: string
}

interface IrfConfig {
  domainId: string
  members: IrfMember[]
  madMode: 'none' | 'arp' | 'lacp' | 'bfd'
  madVlan: string
  madInterface: string
}

function generateCli(c: IrfConfig): string {
  const lines: string[] = []

  lines.push('# ============================================')
  lines.push('# IRF 虚拟化配置')
  lines.push('# 注意：以下命令需分别在每台设备上执行！')
  lines.push('# ============================================')
  lines.push('')

  c.members.forEach((m, idx) => {
    lines.push(`# ——— 成员设备 ${idx + 1}（当前 member-id = ${m.memberId}）———`)
    lines.push('<Device> system-view')

    if (m.memberId !== m.newMemberId && m.newMemberId) {
      lines.push(`# 修改成员编号（重启后生效）`)
      lines.push(` irf member ${m.memberId} renumber ${m.newMemberId}`)
    }

    const targetId = m.newMemberId || m.memberId
    if (m.priority) {
      lines.push(`# 设置成员优先级（越大越优先成为主设备）`)
      lines.push(` irf member ${targetId} priority ${m.priority}`)
    }

    // 关闭 IRF 物理端口
    const ports1 = m.irfPort1.split(',').map(s => s.trim()).filter(Boolean)
    const ports2 = m.irfPort2.split(',').map(s => s.trim()).filter(Boolean)

    if (ports1.length > 0) {
      lines.push(`# 关闭 IRF 物理端口（绑定前必须先关闭）`)
      ports1.forEach(p => {
        lines.push(` interface ${p}`)
        lines.push(`  shutdown`)
        lines.push(`  quit`)
      })
      lines.push(` # 绑定到 IRF-port 1`)
      lines.push(` irf-port ${targetId}/1`)
      ports1.forEach(p => lines.push(`  port group interface ${p}`))
      lines.push(` quit`)
      lines.push(`# 重新开启物理端口`)
      ports1.forEach(p => {
        lines.push(` interface ${p}`)
        lines.push(`  undo shutdown`)
        lines.push(`  quit`)
      })
    }

    if (ports2.length > 0) {
      ports2.forEach(p => {
        lines.push(` interface ${p}`)
        lines.push(`  shutdown`)
        lines.push(`  quit`)
      })
      lines.push(` irf-port ${targetId}/2`)
      ports2.forEach(p => lines.push(`  port group interface ${p}`))
      lines.push(` quit`)
      ports2.forEach(p => {
        lines.push(` interface ${p}`)
        lines.push(`  undo shutdown`)
        lines.push(`  quit`)
      })
    }

    lines.push(` quit`)
    lines.push(`# 保存配置（激活前必须保存！）`)
    lines.push(` save`)
    lines.push(`# 激活 IRF 端口配置（触发主备选举，从设备会自动重启）`)
    lines.push(` irf-port-configuration active`)
    lines.push('')
  })

  if (c.domainId) {
    lines.push(`# IRF 域编号（整个 IRF 共用同一域编号）`)
    lines.push(`system-view`)
    lines.push(` irf domain ${c.domainId}`)
    lines.push(` quit`)
    lines.push('')
  }

  if (c.madMode !== 'none') {
    lines.push('# ——— MAD 多 Active 检测（防止 IRF 分裂后双主冲突）———')
    if (c.madMode === 'arp') {
      lines.push(`system-view`)
      if (c.madVlan) {
        lines.push(` interface vlan-interface ${c.madVlan}`)
        lines.push(`  mad arp enable`)
        lines.push(`  quit`)
      }
    } else if (c.madMode === 'lacp') {
      lines.push(`system-view`)
      if (c.madInterface) {
        lines.push(` interface ${c.madInterface}`)
        lines.push(`  mad enable`)
        lines.push(`  quit`)
      }
    } else if (c.madMode === 'bfd') {
      lines.push(`system-view`)
      if (c.madInterface) {
        lines.push(` interface ${c.madInterface}`)
        lines.push(`  mad bfd enable`)
        lines.push(`  quit`)
      }
    }
  }

  return lines.join('\n')
}

const DEFAULT_MEMBER = (id: string, memberId: string, newId: string, priority: string): IrfMember =>
  ({ id, memberId, newMemberId: newId, priority, irfPort1: '', irfPort2: '' })

const DEFAULT: IrfConfig = {
  domainId: '1',
  members: [
    DEFAULT_MEMBER('1', '1', '1', '32'),
    DEFAULT_MEMBER('2', '1', '2', '1'),
  ],
  madMode: 'arp',
  madVlan: '4094',
  madInterface: '',
}

export default function IrfPanel() {
  const [cfg, setCfg] = useState<IrfConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const update = (u: Partial<IrfConfig>) => setCfg(p => ({ ...p, ...u }))
  const updateMember = (id: string, u: Partial<IrfMember>) =>
    setCfg(p => ({ ...p, members: p.members.map(m => m.id === id ? { ...m, ...u } : m) }))
  const addMember = () =>
    setCfg(p => ({ ...p, members: [...p.members, DEFAULT_MEMBER(Date.now().toString(), '1', String(p.members.length + 1), '1')] }))
  const removeMember = (id: string) =>
    setCfg(p => ({ ...p, members: p.members.filter(m => m.id !== id) }))

  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        {/* 警告提示 */}
        <div className="rounded-xl p-4 flex items-start gap-2.5" style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}>
          <AlertCircle size={14} className="mt-0.5 shrink-0" style={{ color: '#D97706' }} />
          <div className="text-xs" style={{ color: '#92400E' }}>
            <span className="font-medium">IRF 配置需在断网维护窗口执行。</span>
            激活 IRF 端口后，被选为从设备的成员会自动重启，期间业务中断。建议先在测试环境验证配置。
          </div>
        </div>

        {/* 全局参数 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>IRF 全局参数</h3>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>IRF 域编号（同域才能成组）</div>
              <Input className="h-8 text-sm" value={cfg.domainId} onChange={e => update({ domainId: e.target.value })} placeholder="1" />
            </div>
          </div>
        </div>

        {/* 成员设备 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>
              成员设备配置（共 {cfg.members.length} 台）
            </h3>
            <Button size="sm" onClick={addMember} className="h-7 gap-1 text-xs"><Plus size={11} />添加成员</Button>
          </div>
          <div className="space-y-4">
            {cfg.members.map((m, idx) => (
              <div key={m.id} className="rounded-lg p-4 space-y-3" style={{ background: '#FAFAFA', border: '1px solid #F0F0F0' }}>
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium" style={{ color: '#374151' }}>
                    成员设备 {idx + 1} {idx === 0 ? '（规划为主设备）' : '（从设备）'}
                  </div>
                  {cfg.members.length > 2 && (
                    <button onClick={() => removeMember(m.id)}>
                      <span className="px-2 py-0.5 rounded text-xs" style={{ background: '#FEF2F2', color: '#EF4444' }}>移除</span>
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-xs mb-1" style={{ color: '#999' }}>当前 member-id</div>
                    <Input className="h-7 text-xs" value={m.memberId} onChange={e => updateMember(m.id, { memberId: e.target.value })} placeholder="1" />
                  </div>
                  <div>
                    <div className="text-xs mb-1" style={{ color: '#999' }}>新 member-id（规划编号）</div>
                    <Input className="h-7 text-xs" value={m.newMemberId} onChange={e => updateMember(m.id, { newMemberId: e.target.value })} placeholder={String(idx + 1)} />
                  </div>
                  <div>
                    <div className="text-xs mb-1" style={{ color: '#999' }}>优先级（越大越优先）</div>
                    <Input className="h-7 text-xs" value={m.priority} onChange={e => updateMember(m.id, { priority: e.target.value })} placeholder={idx === 0 ? '32' : '1'} />
                  </div>
                  <div className="col-span-3">
                    <div className="text-xs mb-1" style={{ color: '#999' }}>IRF-port1 物理接口（多个用逗号分隔，如 GE1/0/25,GE1/0/26）</div>
                    <Input className="h-7 text-xs" value={m.irfPort1} onChange={e => updateMember(m.id, { irfPort1: e.target.value })} placeholder="Ten-GigabitEthernet1/0/25" />
                  </div>
                  <div className="col-span-3">
                    <div className="text-xs mb-1" style={{ color: '#999' }}>IRF-port2 物理接口（环形拓扑时使用）</div>
                    <Input className="h-7 text-xs" value={m.irfPort2} onChange={e => updateMember(m.id, { irfPort2: e.target.value })} placeholder="Ten-GigabitEthernet1/0/26（可选）" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* MAD 检测 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>MAD 多 Active 检测（防分裂）</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>MAD 检测方式</div>
              <Select value={cfg.madMode} onValueChange={v => update({ madMode: v as any })}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">不配置 MAD</SelectItem>
                  <SelectItem value="arp">ARP MAD（推荐，需中间设备支持）</SelectItem>
                  <SelectItem value="lacp">LACP MAD（聚合链路检测）</SelectItem>
                  <SelectItem value="bfd">BFD MAD</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {cfg.madMode === 'arp' && (
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>MAD 检测 VLAN</div>
                <Input className="h-8 text-sm" value={cfg.madVlan} onChange={e => update({ madVlan: e.target.value })} placeholder="4094" />
              </div>
            )}
            {(cfg.madMode === 'lacp' || cfg.madMode === 'bfd') && (
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>MAD 检测接口</div>
                <Input className="h-8 text-sm" value={cfg.madInterface} onChange={e => update({ madInterface: e.target.value })} placeholder="Bridge-Aggregation1" />
              </div>
            )}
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('irf.cfg', cli)}>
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
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{ maxHeight: 'calc(100vh - 280px)', background: '#0D1117', color: '#3FB950', fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>
            {cli}
          </pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`IRF虚拟化-配置`}
        configType={"IRF虚拟化"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}