/**
 * sshSessionStore — 全局 SSH 会话管理
 * 只管理「哪些设备开了会话」和「当前激活哪个」
 * 终端的实时输出状态由 TerminalView 组件本地管理（通过真实 WebSocket）
 */
import { create } from 'zustand'
import { Device } from './deviceStore'

export interface SshSession {
  device: Device
  openedAt: string
}

interface SshSessionStore {
  sessions: SshSession[]
  activeSessionId: string | null
  appTab: 'main' | 'ssh'

  openSession: (device: Device) => void
  closeSession: (deviceId: string) => void
  setActiveSession: (deviceId: string) => void
  switchToMain: () => void
  switchToSsh: () => void
}

export const useSshSessionStore = create<SshSessionStore>((set, get) => ({
  sessions: [],
  activeSessionId: null,
  appTab: 'main',

  openSession: (device) => {
    const existing = get().sessions.find(s => s.device.id === device.id)
    if (!existing) {
      set(s => ({
        sessions: [...s.sessions, { device, openedAt: new Date().toISOString() }],
      }))
    }
    set({ activeSessionId: device.id, appTab: 'ssh' })
  },

  closeSession: (deviceId) => {
    const sessions = get().sessions.filter(s => s.device.id !== deviceId)
    const activeId = get().activeSessionId
    const newActive = activeId === deviceId
      ? (sessions.length > 0 ? sessions[sessions.length - 1].device.id : null)
      : activeId
    set({ sessions, activeSessionId: newActive, appTab: sessions.length > 0 ? 'ssh' : 'main' })
  },

  setActiveSession: (deviceId) => set({ activeSessionId: deviceId, appTab: 'ssh' }),
  switchToMain: () => set({ appTab: 'main' }),
  switchToSsh: () => {
    const s = get()
    if (s.sessions.length > 0) {
      set({ appTab: 'ssh', activeSessionId: s.activeSessionId ?? s.sessions[0].device.id })
    }
  },
}))
