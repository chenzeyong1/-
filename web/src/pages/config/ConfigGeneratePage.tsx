/**
 * ConfigGeneratePage — 配置生成统一入口（含配置列表、配置下发、变更记录四 Tab）
 */
import { useState, useEffect } from 'react'
import { ChevronDown, ChevronRight, Loader2, MoreHorizontal } from 'lucide-react'
import { useConfigListStore } from '@/store/configListStore'
import { useChangeLogStore } from '@/store/changeLogStore'
import ConfigListTab from './ConfigListTab'
import ConfigDeployTab from './ConfigDeployTab'
import ChangeLogTab from './ChangeLogTab'

// ─── 所有 Panel 组件 ─────────────────────────────────────────────────────────
import VlanPanel from './panels/VlanPanel'
import RoutingPanel from './panels/RoutingPanel'
import L3GatewayPanel from './panels/L3GatewayPanel'
import PortAggPanel from './panels/PortAggPanel'
import PortIsolatePanel from './panels/PortIsolatePanel'
import PortMirrorPanel from './panels/PortMirrorPanel'
import IpBindPanel from './panels/IpBindPanel'
import DhcpServerPanel from './panels/DhcpServerPanel'
import DhcpSnoopingPanel from './panels/DhcpSnoopingPanel'
import AclPanel from './panels/AclPanel'
import StpPanel from './panels/StpPanel'
import DeviceInfoPanel from './panels/DeviceInfoPanel'
import ScriptMgrPanel from './panels/ScriptMgrPanel'
import PlaceholderPanel from './panels/PlaceholderPanel'

// ─── 内联 Panel：不需要独立文件，直接内联实现 ────────────────────────────────
import OspfPanel from './panels/OspfPanel'
import SshPanel from './panels/SshPanel'
import SnmpPanel from './panels/SnmpPanel'
import NtpPanel from './panels/NtpPanel'
import VrrpPanel from './panels/VrrpPanel'
import AaaPanel from './panels/AaaPanel'
import Dot1xPanel from './panels/Dot1xPanel'
import LoginPanel from './panels/LoginPanel'
import CfgMgmtPanel from './panels/CfgMgmtPanel'
import IrfPanel from './panels/IrfPanel'

// ─── 厂商定义 ─────────────────────────────────────────────────────────────────

type Vendor = 'h3c' | 'huawei' | 'sangfor'
const VENDORS: { key: Vendor; label: string; model?: string; version?: string }[] = [
  { key: 'h3c',     label: '华三',  model: 'S5570S-EI', version: 'R11xx' },
  { key: 'huawei',  label: '华为' },
  { key: 'sangfor', label: '山石' },
]

// ─── 章节 → Panel key 映射 ────────────────────────────────────────────────────
const TITLE_TO_PANEL: Record<string, string> = {
  'VLAN': 'vlan',
  '以太网链路聚合': 'portAgg',
  '端口隔离': 'portIsolate',
  '端口镜像': 'portMirror',
  '生成树': 'stp',
  'ARP': 'ipBind',
  'IP地址': 'l3gw',
  'DHCP': 'dhcpServer',
  'DHCP Snooping': 'dhcpSnooping',
  '静态路由': 'routing',
  'OSPF': 'ospf',
  'ACL': 'acl',
  'SSH': 'ssh',
  'SNMP': 'snmp',
  'NTP': 'ntp',
  'VRRP': 'vrrp',
  'AAA': 'aaa',
  '802.1X': 'dot1x',
  '设备管理': 'deviceInfo',
  '自定义命令': 'scriptMgr',
  '登录设备': 'login',
  '配置文件管理': 'cfgMgmt',
  'IRF': 'irf',
  'IRF虚拟化': 'irf',
}

function getPanelKey(title: string): string | null {
  for (const [kw, panel] of Object.entries(TITLE_TO_PANEL)) {
    if (title.includes(kw)) return panel
  }
  return null
}

function renderPanel(panelKey: string, vendor: Vendor) {
  if (vendor !== 'h3c') return <PlaceholderPanel vendor={vendor} />
  switch (panelKey) {
    case 'vlan':         return <VlanPanel />
    case 'routing':      return <RoutingPanel />
    case 'l3gw':         return <L3GatewayPanel />
    case 'portAgg':      return <PortAggPanel />
    case 'portIsolate':  return <PortIsolatePanel />
    case 'portMirror':   return <PortMirrorPanel />
    case 'ipBind':       return <IpBindPanel />
    case 'dhcpServer':   return <DhcpServerPanel />
    case 'dhcpSnooping': return <DhcpSnoopingPanel />
    case 'acl':          return <AclPanel />
    case 'stp':          return <StpPanel />
    case 'deviceInfo':   return <DeviceInfoPanel />
    case 'scriptMgr':    return <ScriptMgrPanel />
    case 'ospf':         return <OspfPanel />
    case 'ssh':          return <SshPanel />
    case 'snmp':         return <SnmpPanel />
    case 'ntp':          return <NtpPanel />
    case 'vrrp':         return <VrrpPanel />
    case 'aaa':          return <AaaPanel />
    case 'dot1x':        return <Dot1xPanel />
    case 'login':        return <LoginPanel />
    case 'cfgMgmt':      return <CfgMgmtPanel />
    case 'irf':          return <IrfPanel />
    default:             return <PlaceholderPanel vendor={vendor} />
  }
}

// ─── 每个分组「常用」章节白名单 ────────────────────────────────────────────────
const COMMON_MAP: Record<string, string[]> = {
  basic:          ['登录设备', '设备管理', '配置文件管理', '软件升级'],
  virtualization: ['IRF虚拟化'],
  l2:             ['VLAN', '以太网链路聚合', '端口隔离', '生成树', 'DHCP Snooping', '端口镜像'],
  l3_service:     ['ARP', 'IP地址', 'DHCP'],
  routing:        ['静态路由', 'OSPF', 'BGP'],
  acl_qos:        ['ACL', 'QoS'],
  security:       ['AAA', '802.1X', 'SSH', '端口安全'],
  reliability:    ['VRRP', 'BFD', 'Smart Link'],
  mgmt:           ['NTP', 'SNMP', '信息中心'],
}

// ─── KB 类型 ──────────────────────────────────────────────────────────────────

interface KbChapter { no: string; title: string; keyword: string; config_examples: string[][]; config_steps: string[] }
interface KbGroup { id: string; title: string; chapters: KbChapter[] }

// ─── 主组件 ───────────────────────────────────────────────────────────────────

export default function ConfigGeneratePage() {
  const [activeTab, setActiveTab] = useState<'generate' | 'list' | 'deploy' | 'changelog'>('generate')
  const { items: configItems } = useConfigListStore()
  const { logs } = useChangeLogStore()

  const [vendor, setVendor] = useState<Vendor>('h3c')
  const [kbGroups, setKbGroups] = useState<KbGroup[]>([])
  const [kbLoading, setKbLoading] = useState(false)

  // 选中状态
  const [activeGroupId, setActiveGroupId] = useState<string>('l2')
  const [activeChapter, setActiveChapter] = useState<KbChapter | null>(null)
  const [activePanelKey, setActivePanelKey] = useState<string | null>('vlan')

  // 「更多」展开状态
  const [expandedMore, setExpandedMore] = useState<Record<string, boolean>>({})

  // 加载知识库
  useEffect(() => {
    const v = VENDORS.find(v => v.key === vendor)
    if (!v?.model || !v?.version) { setKbGroups([]); return }
    setKbLoading(true)
    fetch(`/api/h3c/registry/chapters?model=${v.model}&version=${v.version}`)
      .then(r => r.json())
      .then(res => {
        if (res.code === 0 && res.data.has_knowledge) {
          const groups: KbGroup[] = res.data.groups
          setKbGroups(groups)
          // 默认选 l2 → VLAN
          const l2 = groups.find(g => g.id === 'l2')
          const vlanCh = l2?.chapters.find(c => c.title.includes('VLAN'))
          if (vlanCh) { setActiveChapter(vlanCh); setActivePanelKey('vlan') }
        }
      })
      .catch(() => setKbGroups([]))
      .finally(() => setKbLoading(false))
  }, [vendor])

  // 切换章节
  const selectChapter = (group: KbGroup, ch: KbChapter) => {
    setActiveGroupId(group.id)
    setActiveChapter(ch)
    setActivePanelKey(getPanelKey(ch.title))
  }

  // 短名称（去掉"配置指导"后缀）
  const shortTitle = (t: string) =>
    t.replace(/配置指导$/, '').replace(/三层技术-IP/, 'IP').replace(/二层技术-以太网交换/, '二层交换').trim()

  return (
    <div className="h-full flex flex-col">
      {/* ── Tab 导航栏 ── */}
      <div className="flex items-center gap-0 mb-4 border-b" style={{ borderColor: '#F0F0F0' }}>
        {[
          { key: 'generate', label: '配置生成' },
          { key: 'list', label: `配置列表${configItems.length > 0 ? ` (${configItems.length})` : ''}` },
          { key: 'deploy', label: '配置下发' },
          { key: 'changelog', label: `变更记录${logs.length > 0 ? ` (${logs.length})` : ''}` },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
            className="px-4 py-2.5 text-sm font-medium border-b-2 transition-all"
            style={{
              borderBottomColor: activeTab === tab.key ? '#FF3141' : 'transparent',
              color: activeTab === tab.key ? '#FF3141' : '#666',
              marginBottom: '-1px',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab 内容 ── */}
      {activeTab === 'list' && <ConfigListTab />}
      {activeTab === 'deploy' && <ConfigDeployTab />}
      {activeTab === 'changelog' && <ChangeLogTab />}
      {activeTab === 'generate' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* ── 页头 ── */}
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold" style={{ color: '#1A1A1A' }}>配置生成</h1>
              <p className="text-sm mt-0.5" style={{ color: '#999' }}>选择配置模块，填写参数，一键生成标准 CLI</p>
            </div>
            {/* 厂商选择 */}
            <div className="flex items-center gap-1.5">
              {VENDORS.map(v => (
                <button
                  key={v.key}
                  onClick={() => setVendor(v.key)}
                  className="px-4 py-1.5 rounded-full text-sm font-medium transition-all"
                  style={vendor === v.key
                    ? { background: 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', boxShadow: '0 2px 8px rgba(255,49,65,0.3)' }
                    : { background: '#F5F5F5', color: '#555' }
                  }
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {/* ── 主体 ── */}
          {vendor !== 'h3c' ? (
            <div className="flex-1"><PlaceholderPanel vendor={vendor} /></div>
          ) : (
            <div className="flex gap-0 flex-1 min-h-0 rounded-xl overflow-hidden" style={{ border: '1px solid #F0F0F0' }}>

              {/* ══ 左侧：分组 + 章节导航 ══ */}
              <div className="w-52 shrink-0 overflow-y-auto" style={{ background: '#FAFAFA', borderRight: '1px solid #F0F0F0' }}>
                {kbLoading ? (
                  <div className="flex items-center gap-2 text-sm p-4" style={{ color: '#999' }}>
                    <Loader2 size={14} className="animate-spin" /> 加载中...
                  </div>
                ) : kbGroups.map(group => {
                  const isGroupActive = activeGroupId === group.id
                  const common = COMMON_MAP[group.id] ?? []
                  const commonChapters = group.chapters.filter(c => common.some(kw => c.title.includes(kw)))
                  const moreChapters = group.chapters.filter(c => !common.some(kw => c.title.includes(kw)))
                  const moreExpanded = expandedMore[group.id] ?? false

                  return (
                    <div key={group.id} className="border-b" style={{ borderColor: '#EBEBEB' }}>
                      {/* 分组标题 */}
                      <button
                        className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-colors"
                        style={{
                          background: isGroupActive ? '#FFF5F5' : 'transparent',
                          color: isGroupActive ? '#FF3141' : '#666',
                        }}
                        onClick={() => setActiveGroupId(isGroupActive ? '' : group.id)}
                      >
                        <span>{shortTitle(group.title)}</span>
                        {isGroupActive ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      </button>

                      {/* 章节列表（展开时显示） */}
                      {isGroupActive && (
                        <div className="pb-1.5">
                          {/* 常用章节 */}
                          {commonChapters.map(ch => {
                            const isActive = activeChapter?.no === ch.no && activeGroupId === group.id
                            const hasPanel = !!getPanelKey(ch.title)
                            return (
                              <button
                                key={ch.no}
                                onClick={() => selectChapter(group, ch)}
                                className="w-full text-left px-4 py-2 text-xs transition-colors flex items-center justify-between"
                                style={{
                                  background: isActive ? '#FFF0F0' : 'transparent',
                                  color: isActive ? '#FF3141' : '#444',
                                  fontWeight: isActive ? 600 : 400,
                                }}
                              >
                                <span>{ch.title}</span>
                                {hasPanel && <span style={{ color: '#FF8C00', fontSize: 10 }}>⚡</span>}
                              </button>
                            )
                          })}

                          {/* 更多 */}
                          {moreChapters.length > 0 && (
                            <>
                              <button
                                onClick={() => setExpandedMore(p => ({ ...p, [group.id]: !p[group.id] }))}
                                className="w-full flex items-center gap-1 px-4 py-1.5 text-xs"
                                style={{ color: '#AAA' }}
                              >
                                <MoreHorizontal size={12} />
                                <span>{moreExpanded ? '收起' : `更多 (${moreChapters.length})`}</span>
                              </button>
                              {moreExpanded && moreChapters.map(ch => {
                                const isActive = activeChapter?.no === ch.no && activeGroupId === group.id
                                const hasPanel = !!getPanelKey(ch.title)
                                return (
                                  <button
                                    key={ch.no}
                                    onClick={() => selectChapter(group, ch)}
                                    className="w-full text-left px-4 py-2 text-xs transition-colors flex items-center justify-between"
                                    style={{
                                      background: isActive ? '#FFF0F0' : 'transparent',
                                      color: isActive ? '#FF3141' : '#888',
                                      fontWeight: isActive ? 600 : 400,
                                    }}
                                  >
                                    <span>{ch.title}</span>
                                    {hasPanel && <span style={{ color: '#FF8C00', fontSize: 10 }}>⚡</span>}
                                  </button>
                                )
                              })}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* ══ 右侧：配置 Panel ══ */}
              <div className="flex-1 min-w-0 overflow-y-auto p-5" style={{ background: '#F8F8F8' }}>
                {activeChapter ? (
                  <div>
                    {/* 面包屑 */}
                    <div className="flex items-center gap-1.5 mb-4 text-xs" style={{ color: '#AAA' }}>
                      <span>{shortTitle(kbGroups.find(g => g.id === activeGroupId)?.title ?? '')}</span>
                      <ChevronRight size={10} />
                      <span style={{ color: '#FF3141', fontWeight: 600 }}>{activeChapter.title}</span>
                    </div>

                    {/* 有表单Panel的章节 */}
                    {activePanelKey ? (
                      renderPanel(activePanelKey, vendor)
                    ) : (
                      /* 无表单Panel：展示 PDF 提取的配置举例 */
                      <PdfExamplePanel chapter={activeChapter} vendor={VENDORS.find(v => v.key === vendor)?.label ?? vendor} />
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-sm" style={{ color: '#CCC' }}>
                    请从左侧选择配置模块
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

import { Copy, Download, CheckCircle2, BookmarkPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

function PdfExamplePanel({ chapter, vendor }: { chapter: KbChapter; vendor: string }) {
  const [selIdx, setSelIdx] = useState(0)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const examples = chapter.config_examples ?? []
  const cli = (examples[selIdx] ?? []).join('\n')

  const doCopy = () => {
    navigator.clipboard.writeText(cli)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex gap-4">
      {/* 左：配置步骤说明 */}
      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-3" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>
            {chapter.title}
          </h3>
          {chapter.config_steps.length > 0 ? (
            <div className="space-y-2 mt-3">
              <div className="text-xs font-medium mb-2" style={{ color: '#888' }}>配置步骤（来自 H3C 官方手册）</div>
              {chapter.config_steps.map((step, i) => (
                <div key={i} className="flex items-start gap-2 text-sm" style={{ color: '#444' }}>
                  <span className="shrink-0 w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold mt-0.5" style={{ background: '#FFF2F3', color: '#FF3141' }}>{i + 1}</span>
                  <span>{step}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm mt-2" style={{ color: '#999' }}>
              本章节提供官方手册配置参考示例，请参考右侧 CLI 预览。
            </p>
          )}
        </div>

        {/* 示例切换（多个举例时） */}
        {examples.length > 1 && (
          <div className="flex gap-2">
            {examples.map((_, i) => (
              <button
                key={i}
                onClick={() => setSelIdx(i)}
                className="px-3 py-1.5 rounded-lg text-xs border transition-all"
                style={selIdx === i
                  ? { background: 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', borderColor: 'transparent' }
                  : { background: 'white', color: '#555', borderColor: '#E8E8E8' }
                }
              >
                示例 {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 右：CLI 预览 */}
      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{ background: '#0D1117', borderColor: '#30363D' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#30363D', background: '#161B22' }}>
            <h4 className="text-sm font-semibold" style={{ color: '#E6EDF3' }}>配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>
                {copied ? <><CheckCircle2 size={10} className="text-green-500" />已复制</> : <><Copy size={10} />复制</>}
              </Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile(`${chapter.title}.cfg`, cli)}>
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
          {cli ? (
            <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{ maxHeight: 'calc(100vh - 320px)', background: '#0D1117', color: '#3FB950', fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>
              {cli}
            </pre>
          ) : (
            <div className="p-6 text-center text-xs" style={{ color: '#CCC' }}>暂无配置示例</div>
          )}
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`${chapter.title}-示例${selIdx + 1}`}
        configType={chapter.title}
        vendor={vendor}
        content={cli}
      />
    </div>
  )
}
