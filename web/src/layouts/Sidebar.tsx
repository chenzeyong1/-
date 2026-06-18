import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  LayoutDashboard,
  Server,
  Cpu,
  ClipboardCheck,
  Upload,
  Globe,
  Network,
  Radio,
  Settings,
  ChevronDown,
  ChevronRight,
  Zap,
  Menu,
  X,
  GitBranch,
  Shield,
  Terminal,
  BookOpen,
} from 'lucide-react'

interface NavItem {
  key: string
  label: string
  icon: React.ReactNode
  path?: string
  children?: { key: string; label: string; path: string; icon?: React.ReactNode }[]
}

const NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: '首页',
    icon: <LayoutDashboard size={18} />,
    path: '/',
  },
  {
    key: 'devices',
    label: '设备管理',
    icon: <Server size={18} />,
    path: '/devices',
  },
  {
    key: 'config',
    label: '配置生成',
    icon: <Cpu size={18} />,
    children: [
      { key: 'config-generate', label: '配置生成', path: '/config/generate', icon: <Zap size={14} /> },
      { key: 'config-browser', label: '命令库浏览', path: '/config/browser', icon: <BookOpen size={14} /> },
      { key: 'config-dhcp', label: 'DHCP 配置', path: '/config/dhcp', icon: <Globe size={14} /> },
      { key: 'config-routing', label: '路由配置', path: '/config/routing', icon: <GitBranch size={14} /> },
      { key: 'config-acl', label: '访问控制', path: '/config/acl', icon: <Shield size={14} /> },
      { key: 'config-custom', label: '自定义命令', path: '/config/custom', icon: <Terminal size={14} /> },
    ],
  },
  {
    key: 'inspect',
    label: '配置巡检',
    icon: <ClipboardCheck size={18} />,
    path: '/inspect',
  },
  {
    key: 'deploy',
    label: '配置部署',
    icon: <Upload size={18} />,
    path: '/deploy',
  },
  {
    key: 'ip-management',
    label: 'IP 地址管理',
    icon: <Globe size={18} />,
    path: '/ip-management',
  },
  {
    key: 'batch-ping',
    label: '批量 Ping',
    icon: <Radio size={18} />,
    path: '/batch-ping',
  },
  {
    key: 'topology',
    label: '网络拓扑',
    icon: <Network size={18} />,
    path: '/topology',
  },
]

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const [openGroups, setOpenGroups] = useState<string[]>(['config'])

  const toggleGroup = (key: string) => {
    setOpenGroups(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    )
  }

  const isActive = (path: string) => location.pathname === path
  const isGroupActive = (item: NavItem) =>
    item.children?.some(c => location.pathname === c.path) ?? false

  return (
    <div
      className={cn(
        'flex flex-col transition-all duration-300 shrink-0',
        collapsed ? 'w-16' : 'w-60'
      )}
      style={{ background: '#0D0D0D' }}
    >
      {/* Logo 区域 */}
      <div className="flex items-center h-16 px-4 shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* 快手风格 Logo */}
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-white text-sm"
            style={{ background: 'linear-gradient(135deg, #FF3141 0%, #FF6B35 100%)' }}
          >
            KS
          </div>
          {!collapsed && (
            <div className="truncate">
              <div className="text-sm font-bold text-white truncate tracking-wide">NetOps</div>
              <div className="text-[10px] truncate" style={{ color: 'rgba(255,255,255,0.35)' }}>网络运维平台</div>
            </div>
          )}
        </div>
        <button
          onClick={onToggle}
          className="p-1.5 rounded-lg transition-colors shrink-0"
          style={{ color: 'rgba(255,255,255,0.35)' }}
          onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.8)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.35)')}
        >
          {collapsed ? <Menu size={15} /> : <X size={15} />}
        </button>
      </div>

      {/* 导航菜单 */}
      <ScrollArea className="flex-1 py-3">
        <nav className="space-y-0.5 px-2">
          {NAV_ITEMS.map(item => {
            if (item.children) {
              const isOpen = openGroups.includes(item.key)
              const groupActive = isGroupActive(item)

              if (collapsed) {
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      if (item.children?.[0]?.path) navigate(item.children[0].path)
                    }}
                    className="w-full flex items-center justify-center py-2.5 rounded-xl transition-all"
                    style={{
                      background: groupActive ? 'rgba(255,49,65,0.15)' : 'transparent',
                      color: groupActive ? '#FF3141' : 'rgba(255,255,255,0.4)',
                    }}
                    title={item.label}
                  >
                    {item.icon}
                  </button>
                )
              }

              return (
                <Collapsible key={item.key} open={isOpen} onOpenChange={() => toggleGroup(item.key)}>
                  <CollapsibleTrigger asChild>
                    <button
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all"
                      style={{
                        background: groupActive ? 'rgba(255,49,65,0.12)' : 'transparent',
                        color: groupActive ? '#FF3141' : 'rgba(255,255,255,0.55)',
                      }}
                      onMouseEnter={e => {
                        if (!groupActive) {
                          e.currentTarget.style.background = 'rgba(255,255,255,0.05)'
                          e.currentTarget.style.color = 'rgba(255,255,255,0.9)'
                        }
                      }}
                      onMouseLeave={e => {
                        if (!groupActive) {
                          e.currentTarget.style.background = 'transparent'
                          e.currentTarget.style.color = 'rgba(255,255,255,0.55)'
                        }
                      }}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span className="flex-1 text-left truncate font-medium">{item.label}</span>
                      {isOpen ? <ChevronDown size={13} style={{ opacity: 0.5 }} /> : <ChevronRight size={13} style={{ opacity: 0.5 }} />}
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="ml-4 mt-0.5 space-y-0.5 pl-3" style={{ borderLeft: '1px solid rgba(255,255,255,0.08)' }}>
                      {item.children.map(child => (
                        <button
                          key={child.key}
                          onClick={() => navigate(child.path)}
                          className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-xs transition-all"
                          style={{
                            background: isActive(child.path) ? 'rgba(255,49,65,0.15)' : 'transparent',
                            color: isActive(child.path) ? '#FF3141' : 'rgba(255,255,255,0.45)',
                            fontWeight: isActive(child.path) ? 600 : 400,
                          }}
                          onMouseEnter={e => {
                            if (!isActive(child.path)) {
                              e.currentTarget.style.background = 'rgba(255,255,255,0.05)'
                              e.currentTarget.style.color = 'rgba(255,255,255,0.85)'
                            }
                          }}
                          onMouseLeave={e => {
                            if (!isActive(child.path)) {
                              e.currentTarget.style.background = 'transparent'
                              e.currentTarget.style.color = 'rgba(255,255,255,0.45)'
                            }
                          }}
                        >
                          {child.icon && <span className="shrink-0">{child.icon}</span>}
                          <span className="truncate">{child.label}</span>
                          {isActive(child.path) && (
                            <span className="ml-auto w-1 h-1 rounded-full shrink-0" style={{ background: '#FF3141' }} />
                          )}
                        </button>
                      ))}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )
            }

            // 普通菜单项
            const active = isActive(item.path ?? '')
            if (collapsed) {
              return (
                <button
                  key={item.key}
                  onClick={() => item.path && navigate(item.path)}
                  className="w-full flex items-center justify-center py-2.5 rounded-xl transition-all"
                  style={{
                    background: active ? 'rgba(255,49,65,0.15)' : 'transparent',
                    color: active ? '#FF3141' : 'rgba(255,255,255,0.4)',
                  }}
                  title={item.label}
                >
                  {item.icon}
                </button>
              )
            }

            return (
              <button
                key={item.key}
                onClick={() => item.path && navigate(item.path)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all"
                style={{
                  background: active ? 'rgba(255,49,65,0.15)' : 'transparent',
                  color: active ? '#FF3141' : 'rgba(255,255,255,0.55)',
                  fontWeight: active ? 600 : 400,
                }}
                onMouseEnter={e => {
                  if (!active) {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.05)'
                    e.currentTarget.style.color = 'rgba(255,255,255,0.9)'
                  }
                }}
                onMouseLeave={e => {
                  if (!active) {
                    e.currentTarget.style.background = 'transparent'
                    e.currentTarget.style.color = 'rgba(255,255,255,0.55)'
                  }
                }}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
                {active && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#FF3141' }} />
                )}
              </button>
            )
          })}
        </nav>
      </ScrollArea>

      {/* 底部设置 */}
      <div className="p-2 shrink-0" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <button
          onClick={() => navigate('/settings')}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all',
            collapsed && 'justify-center'
          )}
          style={{
            background: isActive('/settings') ? 'rgba(255,49,65,0.15)' : 'transparent',
            color: isActive('/settings') ? '#FF3141' : 'rgba(255,255,255,0.4)',
          }}
          onMouseEnter={e => {
            if (!isActive('/settings')) {
              e.currentTarget.style.background = 'rgba(255,255,255,0.05)'
              e.currentTarget.style.color = 'rgba(255,255,255,0.8)'
            }
          }}
          onMouseLeave={e => {
            if (!isActive('/settings')) {
              e.currentTarget.style.background = 'transparent'
              e.currentTarget.style.color = 'rgba(255,255,255,0.4)'
            }
          }}
          title="设置"
        >
          <Settings size={18} className="shrink-0" />
          {!collapsed && <span className="truncate">设置</span>}
        </button>
      </div>
    </div>
  )
}
