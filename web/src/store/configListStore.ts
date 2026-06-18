import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// ─── 配置列表条目 ─────────────────────────────────────────────────────────────
export interface ConfigItem {
  id: string
  name: string          // 配置名称（用于区分已存在 / 新建）
  configType: string    // 配置类型（VLAN / OSPF / AAA 等）
  vendor: string        // 厂商（H3C / Huawei 等）
  content: string       // CLI 内容
  remark: string        // 备注
  createdAt: string
  updatedAt: string
}

interface ConfigListStore {
  items: ConfigItem[]
  addOrUpdate: (item: Omit<ConfigItem, 'id' | 'createdAt' | 'updatedAt'>) => { action: 'created' | 'updated'; item: ConfigItem }
  appendToExisting: (id: string, newContent: string) => { action: 'appended'; item: ConfigItem }
  update: (id: string, updates: Partial<Omit<ConfigItem, 'id' | 'createdAt'>>) => void
  remove: (id: string) => void
  batchRemove: (ids: string[]) => void
  getByName: (name: string) => ConfigItem | undefined
}

export const useConfigListStore = create<ConfigListStore>()(
  persist(
    (set, get) => ({
      items: [],

      addOrUpdate: (item) => {
        const existing = get().items.find(i => i.name === item.name)
        if (existing) {
          const updated: ConfigItem = {
            ...existing,
            ...item,
            updatedAt: new Date().toISOString(),
          }
          set(state => ({ items: state.items.map(i => i.id === existing.id ? updated : i) }))
          return { action: 'updated', item: updated }
        } else {
          const created: ConfigItem = {
            ...item,
            id: `cfg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
          set(state => ({ items: [...state.items, created] }))
          return { action: 'created', item: created }
        }
      },

      update: (id, updates) =>
        set(state => ({
          items: state.items.map(i =>
            i.id === id ? { ...i, ...updates, updatedAt: new Date().toISOString() } : i
          ),
        })),

      appendToExisting: (id, newContent) => {
        const existing = get().items.find(i => i.id === id)
        if (!existing) throw new Error(`ConfigItem ${id} not found`)
        const updated: ConfigItem = {
          ...existing,
          content: existing.content + '\n\n' + newContent,
          updatedAt: new Date().toISOString(),
        }
        set(state => ({ items: state.items.map(i => i.id === id ? updated : i) }))
        return { action: 'appended', item: updated }
      },

      remove: (id) => set(state => ({ items: state.items.filter(i => i.id !== id) })),

      batchRemove: (ids) => set(state => ({ items: state.items.filter(i => !ids.includes(i.id)) })),

      getByName: (name) => get().items.find(i => i.name === name),
    }),
    { name: 'netops-config-list' }
  )
)
