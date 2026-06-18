import { useState } from 'react'
import { Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

type StpMode = 'stp' | 'rstp' | 'mstp'
type RootRole = 'none' | 'primary' | 'secondary'

interface MstiMap { instance: string; vlans: string }
interface StpCfg {
  mode: StpMode
  priority: number
  rootRole: RootRole
  mstiMaps: MstiMap[]
  regionName: string
  edgePorts: string
  enableGlobal: boolean
}

function genCli(c: StpCfg) {
  const lines: string[] = ['system-view', '']

  // STP 模式
  lines.push(`stp mode ${c.mode}`, '')

  // MSTP 域配置
  if (c.mode === 'mstp' && (c.regionName || c.mstiMaps.some(m => m.instance && m.vlans))) {
    lines.push('stp region-configuration')
    if (c.regionName) lines.push(` region-name ${c.regionName}`)
    c.mstiMaps.filter(m => m.instance && m.vlans).forEach(m => {
      lines.push(` instance ${m.instance} vlan ${m.vlans}`)
    })
    lines.push(' revision-level 0')
    lines.push(' active region-configuration')
    lines.push(' quit', '')
  }

  // 根桥配置
  if (c.rootRole === 'primary') {
    if (c.mode === 'mstp' && c.mstiMaps.some(m => m.instance)) {
      const inst = c.mstiMaps.find(m => m.instance)?.instance || '0'
      lines.push(`stp instance ${inst} root primary`)
    } else {
      lines.push('stp root primary')
    }
    lines.push('')
  } else if (c.rootRole === 'secondary') {
    lines.push('stp root secondary', '')
  } else if (c.priority !== 32768) {
    if (c.mode === 'mstp') {
      lines.push(`stp priority ${c.priority}`)
    } else {
      lines.push(`stp priority ${c.priority}`)
    }
    lines.push('')
  }

  // 全局开启
  if (c.enableGlobal) {
    lines.push('stp global enable', '')
  }

  // 边缘端口
  if (c.edgePorts) {
    c.edgePorts.split(/[,\s]+/).filter(Boolean).forEach(p => {
      lines.push(`interface ${p}`)
      lines.push(' stp edged-port')
      lines.push(' quit')
    })
    lines.push('')
  }

  lines.push('quit')
  return lines.join('\n')
}

const DEFAULT_MSTI: MstiMap[] = [
  { instance: '1', vlans: '' },
  { instance: '2', vlans: '' },
]

export default function StpPanel() {
  const [cfg, setCfg] = useState<StpCfg>({
    mode: 'mstp',
    priority: 32768,
    rootRole: 'none',
    mstiMaps: DEFAULT_MSTI,
    regionName: '',
    edgePorts: '',
    enableGlobal: true,
  })
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const cli = genCli(cfg)
  const doCopy = () => {
    navigator.clipboard.writeText(cli)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const updateMsti = (idx: number, field: keyof MstiMap, val: string) => {
    const maps = cfg.mstiMaps.map((m, i) => i === idx ? { ...m, [field]: val } : m)
    setCfg(p => ({ ...p, mstiMaps: maps }))
  }

  return (
    <div className="flex gap-4">
      <div className="flex-1 space-y-4">
        {/* 基本模式 */}
        <div className="rounded-xl border p-5 space-y-4" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>
            生成树协议（STP/RSTP/MSTP）
          </h3>
          <div className="grid grid-cols-3 gap-4">
            {/* 模式选择 */}
            <div>
              <div className="text-xs mb-1.5" style={{ color: '#999' }}>STP 模式</div>
              <div className="flex gap-2">
                {(['stp', 'rstp', 'mstp'] as const).map(m => (
                  <button key={m} onClick={() => setCfg(p => ({ ...p, mode: m }))}
                    className="px-3 py-1.5 rounded-lg text-xs border font-medium"
                    style={cfg.mode === m
                      ? { background: 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', borderColor: 'transparent' }
                      : { background: 'white', color: '#444', borderColor: '#E8E8E8' }}>
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            {/* 根桥角色 */}
            <div>
              <div className="text-xs mb-1.5" style={{ color: '#999' }}>根桥角色</div>
              <select className="h-8 text-sm px-2 rounded-lg border w-full" style={{ borderColor: '#E8E8E8' }}
                value={cfg.rootRole} onChange={e => setCfg(p => ({ ...p, rootRole: e.target.value as RootRole }))}>
                <option value="none">手动设置优先级</option>
                <option value="primary">根桥（stp root primary）</option>
                <option value="secondary">备份根桥（stp root secondary）</option>
              </select>
            </div>
            {/* 优先级（仅 none 时显示） */}
            {cfg.rootRole === 'none' && (
              <div>
                <div className="text-xs mb-1.5" style={{ color: '#999' }}>桥优先级（步长4096）</div>
                <select className="h-8 text-sm px-2 rounded-lg border w-full" style={{ borderColor: '#E8E8E8' }}
                  value={cfg.priority} onChange={e => setCfg(p => ({ ...p, priority: Number(e.target.value) }))}>
                  {[0, 4096, 8192, 12288, 16384, 20480, 24576, 28672, 32768, 36864, 40960, 45056, 49152, 53248, 57344, 61440]
                    .map(v => <option key={v} value={v}>{v}{v === 0 ? '（最高，自动成根桥）' : v === 32768 ? '（默认）' : ''}</option>)}
                </select>
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <input type="checkbox" checked={cfg.enableGlobal} onChange={e => setCfg(p => ({ ...p, enableGlobal: e.target.checked }))} className="w-4 h-4 accent-red-500" />
            全局开启生成树（stp global enable）
          </label>
        </div>

        {/* MSTP 域配置 */}
        {cfg.mode === 'mstp' && (
          <div className="rounded-xl border p-5 space-y-3" style={{ background: 'white', borderColor: '#F0F0F0' }}>
            <h4 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>
              MST 域配置（多实例负载均衡）
            </h4>
            <div>
              <div className="text-xs mb-1.5" style={{ color: '#999' }}>域名（region-name，域内所有交换机必须相同）</div>
              <input className="w-full rounded-lg border p-2 text-sm" style={{ borderColor: '#E8E8E8' }}
                value={cfg.regionName} onChange={e => setCfg(p => ({ ...p, regionName: e.target.value }))}
                placeholder="例：company-network" />
            </div>
            <div>
              <div className="text-xs mb-2" style={{ color: '#999' }}>VLAN 映射到 MSTI（不同 VLAN 走不同生成树实现负载均衡）</div>
              <div className="space-y-2">
                {cfg.mstiMaps.map((m, idx) => (
                  <div key={idx} className="flex gap-3 items-center">
                    <div className="w-24">
                      <div className="text-xs mb-1" style={{ color: '#999' }}>实例 ID</div>
                      <input className="w-full rounded-lg border p-1.5 text-sm" style={{ borderColor: '#E8E8E8' }}
                        value={m.instance} onChange={e => updateMsti(idx, 'instance', e.target.value)} placeholder="1" />
                    </div>
                    <div className="flex-1">
                      <div className="text-xs mb-1" style={{ color: '#999' }}>VLAN 列表（如：10 20 30 或 10 to 20）</div>
                      <input className="w-full rounded-lg border p-1.5 text-sm" style={{ borderColor: '#E8E8E8' }}
                        value={m.vlans} onChange={e => updateMsti(idx, 'vlans', e.target.value)} placeholder="10 20" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 边缘端口 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h4 className="text-sm font-semibold mb-3" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>
            边缘端口（连接终端设备，跳过 STP 等待）
          </h4>
          <div className="text-xs mb-1.5" style={{ color: '#999' }}>接口列表（逗号或空格分隔）</div>
          <textarea className="w-full rounded-lg border p-2.5 text-sm" rows={2}
            value={cfg.edgePorts} onChange={e => setCfg(p => ({ ...p, edgePorts: e.target.value }))}
            placeholder="GigabitEthernet1/0/1,GigabitEthernet1/0/2 ..."
            style={{ borderColor: '#E8E8E8' }} />
          <p className="text-xs mt-1" style={{ color: '#999' }}>边缘端口 UP 后立即转发，无需等待 30 秒 STP 收敛</p>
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('stp.cfg', cli)}>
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
        defaultName={`STP生成树-配置`}
        configType={"STP生成树"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}