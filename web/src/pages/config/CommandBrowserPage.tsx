/**
 * 命令库浏览器 — 厂商 / 型号 / 版本三级选择 + 子模块卡片 + 命令详情
 * 复刻旧版 H3C Config Studio 的 BrowsePage 风格，集成进新平台
 */
import { useEffect, useState } from 'react'
import {
  ChevronRight, Search, BookOpen, Layers, Terminal,
  CheckCircle2, Clock, AlertCircle, ExternalLink, Copy,
  ArrowLeft, Cpu, Code2, Info, ChevronDown, ChevronUp,
  Zap, Globe, Shield, GitBranch, Wifi, Server,
  Filter, RefreshCw,
} from 'lucide-react'
import { h3cApi, type AtomicCommand, type Target } from '@/api/h3c'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

// ─── 子系统配置 ────────────────────────────────────────

const SUBSYSTEM_META: Record<string, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  VLAN:       { icon: <Layers size={16} />,    color: '#FF3141', bg: '#FFF2F3',  label: 'VLAN 管理' },
  Interface:  { icon: <Cpu size={16} />,        color: '#6366F1', bg: '#EEF2FF',  label: '接口配置' },
  DHCP:       { icon: <Globe size={16} />,      color: '#0EA5E9', bg: '#F0F9FF',  label: 'DHCP 服务' },
  ARP:        { icon: <Wifi size={16} />,       color: '#10B981', bg: '#ECFDF5',  label: 'ARP 配置' },
  FTP:        { icon: <Server size={16} />,     color: '#F59E0B', bg: '#FFFBEB',  label: 'FTP 服务' },
  SSH:        { icon: <Shield size={16} />,     color: '#8B5CF6', bg: '#F5F3FF',  label: 'SSH 配置' },
  Routing:    { icon: <GitBranch size={16} />,  color: '#EC4899', bg: '#FDF2F8',  label: '路由配置' },
  ACL:        { icon: <Shield size={16} />,     color: '#EF4444', bg: '#FEF2F2',  label: '访问控制' },
  SNMP:       { icon: <Terminal size={16} />,   color: '#14B8A6', bg: '#F0FDFA',  label: 'SNMP 配置' },
  NTP:        { icon: <Clock size={16} />,      color: '#6B7280', bg: '#F9FAFB',  label: 'NTP 配置' },
  DEFAULT:    { icon: <Code2 size={16} />,      color: '#374151', bg: '#F9FAFB',  label: '其他配置' },
}

function getSubsysMeta(subsystem: string) {
  return SUBSYSTEM_META[subsystem] ?? SUBSYSTEM_META.DEFAULT
}

// ─── 厂商 Logo 区域 ────────────────────────────────────

const VENDOR_META: Record<string, { color: string; shortName: string; desc: string }> = {
  H3C: { color: '#D40020', shortName: 'H3C', desc: '新华三技术有限公司' },
  Cisco: { color: '#049FD9', shortName: 'Cisco', desc: '思科系统有限公司' },
  Huawei: { color: '#CF0A2C', shortName: 'HW', desc: '华为技术有限公司' },
}

// ─── 视图状态类型 ──────────────────────────────────────

type View =
  | { type: 'selector' }
  | { type: 'modules'; target: Target & { vendor_display?: string; cli_os?: string; has_commands?: boolean } }
  | { type: 'commands'; target: Target; subsystem: string; commands: AtomicCommand[] }
  | { type: 'detail'; target: Target; command: AtomicCommand }

export default function CommandBrowserPage() {
  const [targets, setTargets] = useState<any[]>([])
  const [loadingTargets, setLoadingTargets] = useState(false)
  const [view, setView] = useState<View>({ type: 'selector' })
  const [loadingCommands, setLoadingCommands] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [subsystemGroups, setSubsystemGroups] = useState<Record<string, AtomicCommand[]>>({})
  const [copyDone, setCopyDone] = useState<string | null>(null)

  useEffect(() => {
    setLoadingTargets(true)
    h3cApi.targets()
      .then(setTargets)
      .catch(() => setTargets([]))
      .finally(() => setLoadingTargets(false))
  }, [])

  // 按厂商分组
  const vendorGroups = targets.reduce<Record<string, any[]>>((acc, t) => {
    const v = t.vendor ?? 'H3C'
    acc[v] = acc[v] ?? []
    acc[v].push(t)
    return acc
  }, {})

  const handleSelectTarget = async (target: any) => {
    setView({ type: 'modules', target })
    setLoadingCommands(true)
    try {
      const result = await h3cApi.query({ model: target.model, version: target.version, limit: 999 })
      const groups: Record<string, AtomicCommand[]> = {}
      for (const cmd of result.commands) {
        const s = cmd.subsystem ?? 'DEFAULT'
        groups[s] = groups[s] ?? []
        groups[s].push(cmd)
      }
      setSubsystemGroups(groups)
    } catch {
      setSubsystemGroups({})
    } finally {
      setLoadingCommands(false)
    }
  }

  const handleSelectSubsystem = (subsystem: string) => {
    if (view.type !== 'modules') return
    const cmds = subsystemGroups[subsystem] ?? []
    setView({ type: 'commands', target: view.target, subsystem, commands: cmds })
  }

  const handleSelectCommand = (cmd: AtomicCommand) => {
    if (view.type !== 'commands') return
    setView({ type: 'detail', target: view.target, command: cmd })
  }

  const handleCopy = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text)
    setCopyDone(key)
    setTimeout(() => setCopyDone(null), 2000)
  }

  const goBack = () => {
    if (view.type === 'detail' && 'subsystem' in view) {
      // 退回到命令列表
      const cmds = subsystemGroups[view.command.subsystem] ?? []
      setView({ type: 'commands', target: view.target, subsystem: view.command.subsystem, commands: cmds })
    } else if (view.type === 'commands') {
      setView({ type: 'modules', target: view.target })
    } else if (view.type === 'modules') {
      setView({ type: 'selector' })
    }
  }

  return (
    <div className="space-y-4">
      {/* 页头 */}
      <div className="flex items-center gap-3">
        {view.type !== 'selector' && (
          <button
            onClick={goBack}
            className="flex items-center gap-1.5 text-sm transition-colors px-2 py-1 rounded-lg"
            style={{ color: '#FF3141' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#FFF2F3')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            <ArrowLeft size={15} /> 返回
          </button>
        )}
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#1A1A1A' }}>命令库浏览</h1>
          <BreadcrumbBar view={view} />
        </div>
      </div>

      {/* 内容区 */}
      {view.type === 'selector' && (
        <SelectorView
          vendorGroups={vendorGroups}
          loading={loadingTargets}
          onSelect={handleSelectTarget}
        />
      )}

      {view.type === 'modules' && (
        <ModulesView
          target={view.target}
          subsystemGroups={subsystemGroups}
          loading={loadingCommands}
          onSelectSubsystem={handleSelectSubsystem}
        />
      )}

      {view.type === 'commands' && (
        <CommandListView
          target={view.target}
          subsystem={view.subsystem}
          commands={view.commands}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onSelectCommand={handleSelectCommand}
        />
      )}

      {view.type === 'detail' && (
        <CommandDetailView
          command={view.command}
          copyDone={copyDone}
          onCopy={handleCopy}
        />
      )}
    </div>
  )
}

// ─── 面包屑 ────────────────────────────────────────────

function BreadcrumbBar({ view }: { view: View }) {
  const parts: string[] = []
  if (view.type === 'modules') parts.push(view.target.model, view.target.version)
  if (view.type === 'commands') parts.push(view.target.model, view.target.version, view.subsystem)
  if (view.type === 'detail') parts.push(view.target.model, view.target.version, view.command.subsystem, view.command.command_name)

  if (parts.length === 0) return <p className="text-sm mt-0.5" style={{ color: '#999' }}>选择厂商和设备型号开始浏览</p>

  return (
    <div className="flex items-center gap-1 text-xs mt-0.5" style={{ color: '#999' }}>
      <span>命令库</span>
      {parts.map((p, i) => (
        <span key={i} className="flex items-center gap-1">
          <ChevronRight size={11} />
          <span style={{ color: i === parts.length - 1 ? '#1A1A1A' : '#999', fontWeight: i === parts.length - 1 ? 600 : 400 }}>
            {p}
          </span>
        </span>
      ))}
    </div>
  )
}

// ─── 视图1：厂商/型号选择 ───────────────────────────────

function SelectorView({ vendorGroups, loading, onSelect }: {
  vendorGroups: Record<string, any[]>
  loading: boolean
  onSelect: (t: any) => void
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 gap-2" style={{ color: '#999' }}>
        <RefreshCw size={16} className="animate-spin" />
        <span className="text-sm">加载设备列表...</span>
      </div>
    )
  }

  if (Object.keys(vendorGroups).length === 0) {
    return (
      <div className="text-center py-20">
        <AlertCircle size={40} className="mx-auto mb-3 opacity-20" />
        <p className="text-sm" style={{ color: '#999' }}>未找到设备数据，请确认后端服务已启动</p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {Object.entries(vendorGroups).map(([vendor, targets]) => {
        const meta = VENDOR_META[vendor] ?? { color: '#374151', shortName: vendor.slice(0, 2).toUpperCase(), desc: vendor }
        return (
          <div key={vendor}>
            {/* 厂商标题栏 */}
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0"
                style={{ background: meta.color }}
              >
                {meta.shortName}
              </div>
              <div>
                <div className="font-bold text-base" style={{ color: '#1A1A1A' }}>{vendor}</div>
                <div className="text-xs" style={{ color: '#999' }}>{meta.desc}</div>
              </div>
              <div className="flex-1 h-px ml-2" style={{ background: '#F0F0F0' }} />
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: '#F5F5F5', color: '#666' }}>
                {targets.length} 个型号
              </span>
            </div>

            {/* 型号卡片网格 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {targets.map((t) => (
                <ModelCard key={`${t.model}-${t.version}`} target={t} vendorColor={meta.color} onSelect={onSelect} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ModelCard({ target, vendorColor, onSelect }: { target: any; vendorColor: string; onSelect: (t: any) => void }) {
  const hasData = target.has_commands !== false && target.command_count > 0

  return (
    <button
      onClick={() => onSelect(target)}
      className="text-left p-4 rounded-xl border transition-all duration-200"
      style={{ background: 'white', borderColor: '#F0F0F0' }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = vendorColor
        e.currentTarget.style.boxShadow = `0 4px 16px rgba(0,0,0,0.08)`
        e.currentTarget.style.transform = 'translateY(-1px)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = '#F0F0F0'
        e.currentTarget.style.boxShadow = 'none'
        e.currentTarget.style.transform = 'translateY(0)'
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div
          className="px-2 py-1 rounded-lg text-xs font-bold"
          style={{ background: vendorColor + '15', color: vendorColor }}
        >
          {target.model}
        </div>
        <StatusBadge hasData={hasData} />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-xs" style={{ color: '#999' }}>版本</span>
          <span className="text-xs font-semibold" style={{ color: '#1A1A1A' }}>{target.version}</span>
          {target.cli_os && (
            <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: '#F5F5F5', color: '#666' }}>
              {target.cli_os}
            </span>
          )}
        </div>
        {target.vendor_display && (
          <div className="text-xs" style={{ color: '#999' }}>{target.vendor_display}</div>
        )}
      </div>

      {hasData && (
        <div className="mt-3 pt-3 flex items-center gap-3" style={{ borderTop: '1px solid #F5F5F5' }}>
          <div className="flex items-center gap-1">
            <Terminal size={11} style={{ color: '#999' }} />
            <span className="text-xs" style={{ color: '#666' }}>{target.command_count} 条命令</span>
          </div>
          <div className="flex items-center gap-1">
            <BookOpen size={11} style={{ color: '#999' }} />
            <span className="text-xs" style={{ color: '#666' }}>{target.chapter_count} 章</span>
          </div>
        </div>
      )}

      {!hasData && (
        <div className="mt-3 pt-3 text-xs" style={{ borderTop: '1px solid #F5F5F5', color: '#bbb' }}>
          知识库构建中
        </div>
      )}

      <div className="mt-3 flex items-center gap-1 text-xs" style={{ color: vendorColor }}>
        浏览命令库 <ChevronRight size={12} />
      </div>
    </button>
  )
}

function StatusBadge({ hasData }: { hasData: boolean }) {
  if (hasData) {
    return (
      <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: '#ECFDF5', color: '#10B981' }}>
        <CheckCircle2 size={10} /> 已就绪
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: '#FFFBEB', color: '#F59E0B' }}>
      <Clock size={10} /> 构建中
    </span>
  )
}

// ─── 视图2：子系统模块卡片 ─────────────────────────────

function ModulesView({ target, subsystemGroups, loading, onSelectSubsystem }: {
  target: any
  subsystemGroups: Record<string, AtomicCommand[]>
  loading: boolean
  onSelectSubsystem: (s: string) => void
}) {
  const subsystems = Object.keys(subsystemGroups)

  return (
    <div className="space-y-4">
      {/* 设备信息条 */}
      <div
        className="flex items-center gap-4 p-4 rounded-xl"
        style={{ background: 'linear-gradient(135deg, #FF3141 0%, #FF6B35 100%)' }}
      >
        <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg" style={{ background: 'rgba(255,255,255,0.2)' }}>
          {target.model.slice(0, 2)}
        </div>
        <div className="flex-1">
          <div className="text-white font-bold text-base">{target.model}</div>
          <div className="text-white/70 text-sm">{target.version} · {target.cli_os ?? 'Comware V7'}</div>
        </div>
        {target.command_count > 0 && (
          <div className="text-right">
            <div className="text-white font-bold text-xl">{target.command_count}</div>
            <div className="text-white/70 text-xs">条命令</div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl animate-pulse" style={{ background: '#F5F5F5' }} />
          ))}
        </div>
      ) : subsystems.length === 0 ? (
        <div className="text-center py-16">
          <AlertCircle size={40} className="mx-auto mb-3 opacity-20" />
          <p className="text-sm" style={{ color: '#999' }}>该设备暂无命令数据</p>
        </div>
      ) : (
        <div>
          <div className="text-sm font-semibold mb-3" style={{ color: '#666' }}>
            配置子系统 · {subsystems.length} 个模块
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {subsystems.map(s => {
              const meta = getSubsysMeta(s)
              const count = subsystemGroups[s].length
              return (
                <button
                  key={s}
                  onClick={() => onSelectSubsystem(s)}
                  className="p-4 rounded-xl border text-left transition-all duration-200"
                  style={{ background: 'white', borderColor: '#F0F0F0' }}
                  onMouseEnter={e => {
                    e.currentTarget.style.borderColor = meta.color
                    e.currentTarget.style.background = meta.bg
                    e.currentTarget.style.transform = 'translateY(-2px)'
                    e.currentTarget.style.boxShadow = `0 4px 12px ${meta.color}20`
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = '#F0F0F0'
                    e.currentTarget.style.background = 'white'
                    e.currentTarget.style.transform = 'translateY(0)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
                    style={{ background: meta.bg, color: meta.color }}
                  >
                    {meta.icon}
                  </div>
                  <div className="font-semibold text-sm mb-0.5" style={{ color: '#1A1A1A' }}>{meta.label}</div>
                  <div className="text-xs" style={{ color: '#999' }}>{s}</div>
                  <div className="mt-2 flex items-center gap-1 text-xs" style={{ color: meta.color }}>
                    <Terminal size={10} /> {count} 条命令
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── 视图3：命令列表 ─────────────────────────────────────

function CommandListView({ target, subsystem, commands, searchQuery, setSearchQuery, onSelectCommand }: {
  target: Target
  subsystem: string
  commands: AtomicCommand[]
  searchQuery: string
  setSearchQuery: (q: string) => void
  onSelectCommand: (cmd: AtomicCommand) => void
}) {
  const meta = getSubsysMeta(subsystem)
  const filtered = commands.filter(c =>
    !searchQuery || c.command_name.toLowerCase().includes(searchQuery.toLowerCase())
      || c.description.toLowerCase().includes(searchQuery.toLowerCase())
      || c.command_template.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-3">
      {/* 子系统头部 */}
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl"
        style={{ background: meta.bg, border: `1px solid ${meta.color}25` }}
      >
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center"
          style={{ background: 'white', color: meta.color, boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}
        >
          {meta.icon}
        </div>
        <div className="flex-1">
          <div className="font-semibold text-sm" style={{ color: '#1A1A1A' }}>{meta.label}</div>
          <div className="text-xs" style={{ color: '#666' }}>
            {target.model} · {target.version} · {commands.length} 条命令
          </div>
        </div>
      </div>

      {/* 搜索栏 */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#bbb' }} />
        <Input
          placeholder="搜索命令名称或关键词..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="pl-9 text-sm h-9"
          style={{ borderColor: '#F0F0F0' }}
        />
      </div>

      {/* 命令列表 */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-sm" style={{ color: '#bbb' }}>未找到匹配的命令</div>
        ) : (
          filtered.map(cmd => (
            <button
              key={cmd.id}
              onClick={() => onSelectCommand(cmd)}
              className="w-full text-left p-4 rounded-xl border transition-all duration-200"
              style={{ background: 'white', borderColor: '#F0F0F0' }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = meta.color
                e.currentTarget.style.boxShadow = `0 2px 8px rgba(0,0,0,0.06)`
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = '#F0F0F0'
                e.currentTarget.style.boxShadow = 'none'
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-semibold text-sm" style={{ color: '#1A1A1A' }}>{cmd.command_name}</span>
                    <span
                      className="text-xs px-1.5 py-0.5 rounded font-mono"
                      style={{ background: '#F5F5F5', color: '#666' }}
                    >
                      {cmd.context}
                    </span>
                  </div>
                  <div className="text-xs font-mono mb-1.5 truncate" style={{ color: '#FF3141' }}>
                    {cmd.command_template}
                  </div>
                  <div className="text-xs leading-relaxed line-clamp-2" style={{ color: '#666' }}>
                    {cmd.description}
                  </div>
                </div>
                <ChevronRight size={16} className="shrink-0 mt-1" style={{ color: '#ccc' }} />
              </div>

              {cmd.intent_tags && cmd.intent_tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {cmd.intent_tags.slice(0, 4).map(tag => (
                    <span
                      key={tag}
                      className="text-xs px-1.5 py-0.5 rounded-full"
                      style={{ background: meta.bg, color: meta.color }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </button>
          ))
        )}
      </div>
    </div>
  )
}

// ─── 视图4：命令详情 ─────────────────────────────────────

function CommandDetailView({ command: cmd, copyDone, onCopy }: {
  command: AtomicCommand
  copyDone: string | null
  onCopy: (text: string, key: string) => void
}) {
  const meta = getSubsysMeta(cmd.subsystem)
  const [showPlaceholders, setShowPlaceholders] = useState(true)
  const [showValidation, setShowValidation] = useState(false)
  const [showExamples, setShowExamples] = useState(true)

  return (
    <div className="space-y-4">
      {/* 命令头部 */}
      <div className="p-5 rounded-xl" style={{ background: 'white', border: '1px solid #F0F0F0' }}>
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
            style={{ background: meta.bg, color: meta.color }}
          >
            {meta.icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h2 className="text-base font-bold" style={{ color: '#1A1A1A' }}>{cmd.command_name}</h2>
              <span className="text-xs px-1.5 py-0.5 rounded font-mono" style={{ background: '#F5F5F5', color: '#666' }}>
                {cmd.context}
              </span>
              <span className="text-xs px-1.5 py-0.5 rounded-full" style={{ background: meta.bg, color: meta.color }}>
                {cmd.subsystem}
              </span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: '#555' }}>{cmd.description}</p>
          </div>
          {cmd.doc_anchor?.url && (
            <a
              href={cmd.doc_anchor.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors shrink-0"
              style={{ color: '#FF3141', background: '#FFF2F3' }}
              onMouseEnter={e => (e.currentTarget.style.background = '#FFE5E8')}
              onMouseLeave={e => (e.currentTarget.style.background = '#FFF2F3')}
            >
              <ExternalLink size={11} /> 文档
            </a>
          )}
        </div>
      </div>

      {/* 命令模板 */}
      <div className="p-4 rounded-xl" style={{ background: '#1A1A1A' }}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.4)' }}>命令模板</span>
          <button
            onClick={() => onCopy(cmd.command_template, 'template')}
            className="flex items-center gap-1 text-xs px-2 py-0.5 rounded transition-colors"
            style={{ color: copyDone === 'template' ? '#10B981' : 'rgba(255,255,255,0.5)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'white')}
            onMouseLeave={e => (e.currentTarget.style.color = copyDone === 'template' ? '#10B981' : 'rgba(255,255,255,0.5)')}
          >
            <Copy size={11} />
            {copyDone === 'template' ? '已复制' : '复制'}
          </button>
        </div>
        <code className="text-sm font-mono" style={{ color: '#FF6B6B' }}>{cmd.command_template}</code>
        {cmd.undo_command && (
          <div className="mt-2 pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <span className="text-xs" style={{ color: 'rgba(255,255,255,0.3)' }}>撤销命令：</span>
            <code className="text-xs font-mono ml-1" style={{ color: '#6B9EFF' }}>{cmd.undo_command}</code>
          </div>
        )}
        {cmd.default_value && (
          <div className="mt-1">
            <span className="text-xs" style={{ color: 'rgba(255,255,255,0.3)' }}>默认值：</span>
            <code className="text-xs font-mono ml-1" style={{ color: '#A8E6CF' }}>{cmd.default_value}</code>
          </div>
        )}
      </div>

      {/* 参数说明 */}
      {cmd.placeholders && cmd.placeholders.length > 0 && (
        <Section
          title={`参数说明 (${cmd.placeholders.length})`}
          open={showPlaceholders}
          onToggle={() => setShowPlaceholders(!showPlaceholders)}
          color={meta.color}
        >
          <div className="space-y-2">
            {cmd.placeholders.map((p) => (
              <div key={p.name} className="flex items-start gap-3 p-3 rounded-lg" style={{ background: '#F9FAFB' }}>
                <code className="text-xs font-mono font-bold shrink-0 mt-0.5 px-1.5 py-0.5 rounded" style={{ background: meta.bg, color: meta.color }}>
                  {p.name}
                </code>
                <div className="flex-1 min-w-0">
                  <div className="text-xs leading-relaxed" style={{ color: '#555' }}>{p.description}</div>
                  {p.range && (
                    <div className="text-xs mt-0.5" style={{ color: '#999' }}>
                      范围：{p.range[0]} ~ {p.range[1]}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* 使用指南 */}
      {cmd.usage_guide && (
        <div className="p-4 rounded-xl" style={{ background: '#FFFBEB', border: '1px solid #FEF3C7' }}>
          <div className="flex items-center gap-1.5 mb-2">
            <Info size={13} style={{ color: '#F59E0B' }} />
            <span className="text-xs font-semibold" style={{ color: '#92400E' }}>使用指南</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: '#78350F' }}>{cmd.usage_guide}</p>
        </div>
      )}

      {/* 配置示例 */}
      {cmd.examples && cmd.examples.length > 0 && (
        <Section
          title={`配置示例 (${cmd.examples.length})`}
          open={showExamples}
          onToggle={() => setShowExamples(!showExamples)}
          color={meta.color}
        >
          <div className="space-y-2">
            {cmd.examples.map((ex, i) => (
              <div key={i}>
                {cmd.example_comments?.[i] && (
                  <p className="text-xs mb-1" style={{ color: '#999' }}>{cmd.example_comments[i]}</p>
                )}
                <div className="relative p-3 rounded-lg" style={{ background: '#1A1A1A' }}>
                  <button
                    onClick={() => onCopy(ex, `example-${i}`)}
                    className="absolute top-2 right-2 flex items-center gap-1 text-xs px-2 py-0.5 rounded"
                    style={{ color: copyDone === `example-${i}` ? '#10B981' : 'rgba(255,255,255,0.4)' }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'white')}
                    onMouseLeave={e => (e.currentTarget.style.color = copyDone === `example-${i}` ? '#10B981' : 'rgba(255,255,255,0.4)')}
                  >
                    <Copy size={10} /> {copyDone === `example-${i}` ? '已复制' : ''}
                  </button>
                  <pre className="text-xs font-mono leading-relaxed overflow-x-auto" style={{ color: '#E5E7EB', whiteSpace: 'pre-wrap' }}>
                    {ex}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* 校验规则 */}
      {cmd.validation && cmd.validation.length > 0 && (
        <Section
          title={`校验规则 (${cmd.validation.length})`}
          open={showValidation}
          onToggle={() => setShowValidation(!showValidation)}
          color="#6B7280"
        >
          <div className="space-y-1.5">
            {cmd.validation.map((rule, i) => (
              <div key={i} className="p-3 rounded-lg text-xs" style={{ background: '#F9FAFB', fontFamily: 'monospace' }}>
                <span className="font-semibold px-1.5 py-0.5 rounded mr-2" style={{ background: '#F0F0F0', color: '#666' }}>
                  {rule.type}
                </span>
                {rule.type === 'range_check' && <span style={{ color: '#555' }}>参数 {rule.param}：{rule.min} ~ {rule.max}</span>}
                {rule.type === 'reserved_check' && <span style={{ color: '#555' }}>参数 {rule.param} 不能是 {rule.reserved.join(', ')}</span>}
                {rule.type === 'regex_match' && <span style={{ color: '#555' }}>参数 {rule.param} 匹配 {rule.pattern}</span>}
                {rule.type === 'dependency_check' && <span style={{ color: '#555' }}>参数 {rule.param} 依赖 {rule.depends_on}</span>}
                {rule.message && <div className="mt-1" style={{ color: '#999' }}>{rule.message}</div>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* 文档锚点信息 */}
      {cmd.doc_anchor && (
        <div className="p-3 rounded-xl flex items-center gap-3" style={{ background: '#F9FAFB', border: '1px solid #F0F0F0' }}>
          <BookOpen size={14} style={{ color: '#999' }} />
          <div className="flex-1 min-w-0 text-xs" style={{ color: '#666' }}>
            <span className="font-medium">{cmd.doc_anchor.section_title}</span>
            {cmd.doc_anchor.command_no && <span className="ml-1 opacity-60">#{cmd.doc_anchor.command_no}</span>}
          </div>
          {cmd.doc_anchor.url && (
            <a
              href={cmd.doc_anchor.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs"
              style={{ color: '#FF3141' }}
            >
              查看文档 <ExternalLink size={10} />
            </a>
          )}
        </div>
      )}
    </div>
  )
}

// ─── 可折叠区块 ─────────────────────────────────────────

function Section({ title, open, onToggle, color, children }: {
  title: string
  open: boolean
  onToggle: () => void
  color: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: '#F0F0F0' }}>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 transition-colors"
        style={{ background: open ? 'white' : '#FAFAFA' }}
        onMouseEnter={e => (e.currentTarget.style.background = '#FAFAFA')}
        onMouseLeave={e => (e.currentTarget.style.background = open ? 'white' : '#FAFAFA')}
      >
        <span className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{title}</span>
        {open ? <ChevronUp size={14} style={{ color: '#999' }} /> : <ChevronDown size={14} style={{ color: '#999' }} />}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-0" style={{ background: 'white' }}>
          {children}
        </div>
      )}
    </div>
  )
}
