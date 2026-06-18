import { useState } from 'react'
import { Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

type EnableMode = 'global' | 'vlan'

interface SnoopingCfg {
  enableMode: EnableMode
  enableVlans: string    // 按 VLAN 开启时的 VLAN 列表
  trustedPorts: string   // 信任端口（连 DHCP 服务器/上行）
  bindingPorts: string   // 需要记录绑定表的端口（连终端）
}

function genCli(c: SnoopingCfg): string {
  const lines: string[] = ['system-view', '']

  if (c.enableMode === 'global') {
    // 全局开启
    lines.push('dhcp snooping enable', '')
    // 配置信任端口
    if (c.trustedPorts) {
      c.trustedPorts.split(/[,\s]+/).filter(Boolean).forEach(p => {
        lines.push(`interface ${p}`)
        lines.push(' dhcp snooping trust')
        lines.push(' quit')
      })
      lines.push('')
    }
    // 配置绑定表记录端口（连终端的口）
    if (c.bindingPorts) {
      c.bindingPorts.split(/[,\s]+/).filter(Boolean).forEach(p => {
        lines.push(`interface ${p}`)
        lines.push(' dhcp snooping binding record')
        lines.push(' quit')
      })
      lines.push('')
    }
  } else {
    // 按 VLAN 开启
    if (c.enableVlans) {
      lines.push(`dhcp snooping enable vlan ${c.enableVlans}`, '')
      // 进入 VLAN 视图配置信任端口
      const vlans = c.enableVlans.split(/[,\s]+/).filter(Boolean)
      vlans.forEach(v => {
        lines.push(`vlan ${v}`)
        if (c.trustedPorts) {
          c.trustedPorts.split(/[,\s]+/).filter(Boolean).forEach(p => {
            lines.push(` dhcp snooping trust interface ${p}`)
          })
        }
        if (c.bindingPorts) {
          lines.push(' dhcp snooping binding record')
        }
        lines.push(' quit', '')
      })
    }
  }

  lines.push('quit')
  return lines.join('\n')
}

export default function DhcpSnoopingPanel() {
  const [cfg, setCfg] = useState<SnoopingCfg>({
    enableMode: 'global',
    enableVlans: '',
    trustedPorts: '',
    bindingPorts: '',
  })
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const cli = genCli(cfg)
  const doCopy = () => {
    navigator.clipboard.writeText(cli)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <div className="rounded-xl border p-5 space-y-4" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: '4px' }}>
              DHCP Snooping
            </h3>
            <p className="text-xs mt-2" style={{ color: '#999' }}>防止非法 DHCP 服务器。仅信任端口允许转发 DHCP 响应，其他端口（接终端）的响应报文被丢弃。</p>
          </div>

          {/* 开启模式 */}
          <div>
            <div className="text-xs mb-1.5" style={{ color: '#999' }}>开启范围</div>
            <div className="flex gap-2">
              {[
                { key: 'global', label: '全局开启（推荐）' },
                { key: 'vlan', label: '按 VLAN 开启' },
              ].map(opt => (
                <button key={opt.key}
                  onClick={() => setCfg(p => ({ ...p, enableMode: opt.key as EnableMode }))}
                  className="px-3 py-1.5 rounded-lg text-xs border font-medium"
                  style={cfg.enableMode === opt.key
                    ? { background: 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', borderColor: 'transparent' }
                    : { background: 'white', color: '#444', borderColor: '#E8E8E8' }}>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 按 VLAN 时的 VLAN 输入 */}
          {cfg.enableMode === 'vlan' && (
            <div>
              <div className="text-xs mb-1.5" style={{ color: '#999' }}>开启 Snooping 的 VLAN（空格或逗号分隔）</div>
              <input className="w-full rounded-lg border p-2.5 text-sm" style={{ borderColor: '#E8E8E8' }}
                value={cfg.enableVlans}
                onChange={e => setCfg(p => ({ ...p, enableVlans: e.target.value }))}
                placeholder="100 200 或 100,200" />
            </div>
          )}

          {/* 信任端口 */}
          <div>
            <div className="text-xs mb-1.5" style={{ color: '#999' }}>
              信任端口（连接合法 DHCP 服务器或上行口）
              <span className="ml-1 text-red-400">* 必填，否则合法 DHCP 也会被阻断</span>
            </div>
            <textarea className="w-full rounded-lg border p-2.5 text-sm" rows={2}
              value={cfg.trustedPorts}
              onChange={e => setCfg(p => ({ ...p, trustedPorts: e.target.value }))}
              placeholder="GigabitEthernet1/0/24（上行口或连 DHCP 服务器的口）"
              style={{ borderColor: '#E8E8E8' }} />
          </div>

          {/* 绑定表端口（全局模式） */}
          {cfg.enableMode === 'global' && (
            <div>
              <div className="text-xs mb-1.5" style={{ color: '#999' }}>绑定表记录端口（连接终端设备，建议配置，供 ARP Detection 等联动使用）</div>
              <textarea className="w-full rounded-lg border p-2.5 text-sm" rows={2}
                value={cfg.bindingPorts}
                onChange={e => setCfg(p => ({ ...p, bindingPorts: e.target.value }))}
                placeholder="GigabitEthernet1/0/1,GigabitEthernet1/0/2 ..."
                style={{ borderColor: '#E8E8E8' }} />
            </div>
          )}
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
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('dhcp-snooping.cfg', cli)}>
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
        defaultName={`DHCP Snooping-配置`}
        configType={"DHCP Snooping"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}