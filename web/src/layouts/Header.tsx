import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, Bell, User, Terminal, X } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSshSessionStore } from '@/store/sshSessionStore'

const BREADCRUMB_MAP: Record<string, string[]> = {
  '/': ['首页'],
  '/devices': ['设备管理'],
  '/config/generate': ['配置生成'],
  '/config/dhcp': ['配置生成', 'DHCP 配置'],
  '/config/routing': ['配置生成', '路由配置'],
  '/config/acl': ['配置生成', '访问控制'],
  '/config/custom': ['配置生成', '自定义命令'],
  '/config/browser': ['配置生成', '命令库浏览'],
  '/inspect': ['配置巡检'],
  '/deploy': ['配置部署'],
  '/ip-management': ['IP 地址管理'],
  '/batch-ping': ['批量 Ping'],
  '/topology': ['网络拓扑'],
  '/settings': ['设置'],
}

export default function Header() {
  const location = useLocation()
  const navigate = useNavigate()
  const crumbs = BREADCRUMB_MAP[location.pathname] ?? ['未知页面']

  const { sessions, appTab, switchToMain, switchToSsh, closeSession } = useSshSessionStore()

  return (
    <header className="shrink-0 bg-white" style={{ borderBottom: '1px solid #F0F0F0' }}>
      {/* ── 顶部 Tab 栏 ── */}
      {sessions.length > 0 && (
        <div className="flex items-end px-4 pt-0" style={{ background: '#FAFAFA', borderBottom: '1px solid #F0F0F0', height: 36 }}>
          {/* 首页 Tab */}
          <button
            onClick={switchToMain}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium transition-colors rounded-t-lg"
            style={{
              background: appTab === 'main' ? 'white' : 'transparent',
              color: appTab === 'main' ? '#1A1A1A' : '#999',
              border: appTab === 'main' ? '1px solid #F0F0F0' : '1px solid transparent',
              borderBottom: appTab === 'main' ? '1px solid white' : '1px solid transparent',
              marginBottom: appTab === 'main' ? -1 : 0,
            }}
          >
            首页
          </button>

          {/* WebSSH Tab */}
          <button
            onClick={switchToSsh}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium transition-colors rounded-t-lg"
            style={{
              background: appTab === 'ssh' ? 'white' : 'transparent',
              color: appTab === 'ssh' ? '#1A1A1A' : '#999',
              border: appTab === 'ssh' ? '1px solid #F0F0F0' : '1px solid transparent',
              borderBottom: appTab === 'ssh' ? '1px solid white' : '1px solid transparent',
              marginBottom: appTab === 'ssh' ? -1 : 0,
            }}
          >
            <Terminal size={12} style={{ color: appTab === 'ssh' ? '#3FB950' : '#AAA' }} />
            WebSSH登录
            <span
              onClick={e => {
                e.stopPropagation()
                // 关闭所有会话，切回首页
                sessions.forEach(s => closeSession(s.device.id))
                switchToMain()
              }}
              className="ml-0.5 w-4 h-4 rounded flex items-center justify-center hover:bg-gray-200"
              style={{ color: '#AAA' }}
            >
              <X size={10} />
            </span>
          </button>
        </div>
      )}

      {/* ── 面包屑 + 操作栏 ── */}
      <div className="h-14 flex items-center px-6 gap-4">
        {/* 面包屑（只在主视图显示） */}
        {appTab === 'main' ? (
          <nav className="flex items-center gap-1 text-sm flex-1 min-w-0">
            <span className="cursor-pointer transition-colors" style={{ color: '#999' }}
              onClick={() => navigate('/')}
              onMouseEnter={e => (e.currentTarget.style.color = '#FF3141')}
              onMouseLeave={e => (e.currentTarget.style.color = '#999')}>
              NetOps
            </span>
            {crumbs.map((c, i) => (
              <React.Fragment key={i}>
                <ChevronRight size={13} style={{ color: '#ddd', flexShrink: 0 }} />
                <span
                  className={i === crumbs.length - 1 ? 'font-semibold' : 'cursor-pointer'}
                  style={{ color: i === crumbs.length - 1 ? '#1A1A1A' : '#999', flexShrink: 0 }}
                >
                  {c}
                </span>
              </React.Fragment>
            ))}
          </nav>
        ) : (
          <div className="flex items-center gap-2 flex-1 text-sm">
            <Terminal size={15} style={{ color: '#3FB950' }} />
            <span className="font-semibold" style={{ color: '#1A1A1A' }}>WebSSH 登录</span>
            <span className="ml-2 px-2 py-0.5 rounded-full text-xs" style={{ background: '#0d2818', color: '#3FB950' }}>
              {sessions.length} 个会话
            </span>
          </div>
        )}

        {/* 右侧操作 */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
            style={{ color: '#999' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#FFF2F3'; (e.currentTarget as HTMLElement).style.color = '#FF3141' }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = '#999' }}>
            <Bell size={17} />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors"
                onMouseEnter={e => (e.currentTarget.style.background = '#F5F5F5')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                  style={{ background: 'linear-gradient(135deg, #FF3141 0%, #FF6B35 100%)' }}>KS</div>
                <span className="text-xs font-medium" style={{ color: '#333' }}>Admin</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem>个人设置</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-500">退出登录</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
