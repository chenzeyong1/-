import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// ─── 单个设备下发结果 ──────────────────────────────────────────────────────────
export interface DeviceDeployResult {
  deviceId: string
  deviceName: string
  deviceIp: string
  status: 'pending' | 'running' | 'success' | 'failed'
  log: string[]           // 实时日志行
  errorDetail?: string    // 失败详情
  startedAt?: string
  finishedAt?: string
}

// ─── 变更记录条目 ─────────────────────────────────────────────────────────────
export interface ChangeLog {
  id: string
  configId: string        // 关联的配置 id
  configName: string      // 配置名称快照
  configType: string      // 配置类型快照
  operator: string        // 操作人
  results: DeviceDeployResult[]  // 各设备下发结果
  totalCount: number
  successCount: number
  failedCount: number
  status: 'running' | 'partial' | 'success' | 'failed'
  createdAt: string
  finishedAt?: string
}

interface ChangeLogStore {
  logs: ChangeLog[]
  addLog: (log: Omit<ChangeLog, 'id' | 'createdAt'>) => string
  updateLog: (id: string, updates: Partial<ChangeLog>) => void
  updateDeviceResult: (logId: string, deviceId: string, result: Partial<DeviceDeployResult>) => void
  removeLog: (id: string) => void
  clearAll: () => void
}

export const useChangeLogStore = create<ChangeLogStore>()(
  persist(
    (set) => ({
      logs: [],

      addLog: (log) => {
        const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        set(state => ({
          logs: [{ ...log, id, createdAt: new Date().toISOString() }, ...state.logs],
        }))
        return id
      },

      updateLog: (id, updates) =>
        set(state => ({
          logs: state.logs.map(l => l.id === id ? { ...l, ...updates } : l),
        })),

      updateDeviceResult: (logId, deviceId, result) =>
        set(state => ({
          logs: state.logs.map(l => {
            if (l.id !== logId) return l
            const results = l.results.map(r =>
              r.deviceId === deviceId ? { ...r, ...result } : r
            )
            const successCount = results.filter(r => r.status === 'success').length
            const failedCount = results.filter(r => r.status === 'failed').length
            const runningCount = results.filter(r => r.status === 'running' || r.status === 'pending').length
            const status: ChangeLog['status'] =
              runningCount > 0 ? 'running' :
              failedCount === 0 ? 'success' :
              successCount === 0 ? 'failed' : 'partial'
            return {
              ...l,
              results,
              successCount,
              failedCount,
              status,
              finishedAt: runningCount === 0 ? new Date().toISOString() : l.finishedAt,
            }
          }),
        })),

      removeLog: (id) => set(state => ({ logs: state.logs.filter(l => l.id !== id) })),
      clearAll: () => set({ logs: [] }),
    }),
    { name: 'netops-change-logs' }
  )
)
