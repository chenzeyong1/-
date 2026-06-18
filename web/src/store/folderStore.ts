/**
 * folderStore — 设备区域文件夹树（多层嵌套）
 * 文件夹以扁平数组存储，parentId 字段表示层级
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface DeviceFolder {
  id: string
  name: string
  parentId: string   // '' 表示根层级
  createdAt: string
}

interface FolderStore {
  folders: DeviceFolder[]
  addFolder: (name: string, parentId?: string) => string
  renameFolder: (id: string, name: string) => void
  removeFolder: (id: string) => void   // 递归删除子文件夹
  getChildren: (parentId: string) => DeviceFolder[]
}

const ROOT_FOLDERS: DeviceFolder[] = [
  { id: 'folder-root', name: '全部设备', parentId: '', createdAt: new Date().toISOString() },
  { id: 'folder-dc', name: '数据中心', parentId: '', createdAt: new Date().toISOString() },
  { id: 'folder-b', name: '楼B接入层', parentId: 'folder-dc', createdAt: new Date().toISOString() },
  { id: 'folder-core', name: '核心层', parentId: 'folder-dc', createdAt: new Date().toISOString() },
  { id: 'folder-office', name: '办公区域', parentId: '', createdAt: new Date().toISOString() },
]

export const useFolderStore = create<FolderStore>()(
  persist(
    (set, get) => ({
      folders: ROOT_FOLDERS,

      addFolder: (name, parentId = '') => {
        const id = `folder-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
        set(s => ({
          folders: [...s.folders, { id, name, parentId, createdAt: new Date().toISOString() }],
        }))
        return id
      },

      renameFolder: (id, name) =>
        set(s => ({ folders: s.folders.map(f => f.id === id ? { ...f, name } : f) })),

      removeFolder: (id) => {
        // 递归收集所有后代 id
        const collectIds = (parentId: string): string[] => {
          const children = get().folders.filter(f => f.parentId === parentId)
          return [parentId, ...children.flatMap(c => collectIds(c.id))]
        }
        const toRemove = new Set(collectIds(id))
        set(s => ({ folders: s.folders.filter(f => !toRemove.has(f.id)) }))
      },

      getChildren: (parentId) => get().folders.filter(f => f.parentId === parentId),
    }),
    { name: 'netops-folders' }
  )
)
