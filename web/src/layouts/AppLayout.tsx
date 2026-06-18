import React from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { useSshSessionStore } from '@/store/sshSessionStore'
import SshPage from '@/pages/ssh/SshPage'
import { useState } from 'react'

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const { appTab } = useSshSessionStore()

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#F7F7F8' }}>
      {/* 左侧导航 */}
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />

      {/* 右侧内容区 */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header />
        {appTab === 'ssh' ? (
          /* SSH 全屏终端，撑满剩余空间 */
          <div className="flex-1 min-h-0 overflow-hidden">
            <SshPage />
          </div>
        ) : (
          <main className="flex-1 overflow-auto p-6">
            <Outlet />
          </main>
        )}
      </div>
    </div>
  )
}
