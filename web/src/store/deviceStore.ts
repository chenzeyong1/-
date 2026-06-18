import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type DeviceStatus = 'online' | 'offline' | 'unknown'
export type DeviceVendor = 'H3C' | 'Huawei' | 'Cisco' | 'Juniper' | 'Other'
export type ConnectType = 'SSH' | 'Telnet'

export interface Device {
  id: string
  name: string
  ip: string
  sshPort: number
  username: string
  password: string
  vendor: DeviceVendor
  model: string
  version: string
  status: DeviceStatus
  tags: string[]
  remark: string
  folderId: string        // 归属区域文件夹 id，'' 表示未归档
  connectType: ConnectType
  // 运行时监控数据（模拟，可选）
  cpuUsage?: number       // 0-100
  memUsage?: number       // 0-100
  createdAt: string
  updatedAt: string
}

export const H3C_MODELS: Record<string, string[]> = {
  H3C: [
    'S5560X-EI-24G-SFP',
    'S5560X-EI-48G-SFP',
    'S5570S-EI-24P',
    'S5570S-EI-48P',
    'S5130S-28P-EI',
    'S5130S-52P-EI',
    'S6520X-EI-24Q',
    'S6520X-EI-48G',
    'S5560X-EI-52C',
    'MSR36-20',
  ],
  Huawei: ['S5735-L24T4S', 'S5735-L48T4S', 'S6720-30C-EI'],
  Cisco: ['Catalyst 9200', 'Catalyst 9300', 'Nexus 9300'],
  Juniper: ['EX2300-24T', 'EX4300-48T'],
  Other: [],
}

export const PORT_SPECS: Record<string, { ge: number; sfp: number; uplink?: number }> = {
  'S5560X-EI-24G-SFP': { ge: 24, sfp: 4 },
  'S5560X-EI-48G-SFP': { ge: 48, sfp: 4 },
  'S5570S-EI-24P': { ge: 24, sfp: 4 },
  'S5570S-EI-48P': { ge: 48, sfp: 4 },
  'S5130S-28P-EI': { ge: 24, sfp: 4 },
  'S5130S-52P-EI': { ge: 48, sfp: 4 },
  'S6520X-EI-24Q': { ge: 24, sfp: 4, uplink: 4 },
  'S6520X-EI-48G': { ge: 48, sfp: 4, uplink: 4 },
  'S5560X-EI-52C': { ge: 48, sfp: 4 },
}

interface DeviceStore {
  devices: Device[]
  addDevice: (d: Omit<Device, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'cpuUsage' | 'memUsage'>) => void
  updateDevice: (id: string, updates: Partial<Device>) => void
  removeDevice: (id: string) => void
  importDevices: (devices: Omit<Device, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'cpuUsage' | 'memUsage'>[]) => void
  updateStatus: (id: string, status: DeviceStatus) => void
  updateMonitor: (id: string, cpu: number, mem: number) => void
}

const MOCK_DEVICES: Device[] = [
  {
    id: 'dev-001',
    name: '核心交换机-01',
    ip: '192.168.1.1',
    sshPort: 22,
    username: 'admin',
    password: '',
    vendor: 'H3C',
    model: 'S5560X-EI-48G-SFP',
    version: 'R6636',
    status: 'online',
    tags: ['核心', '生产'],
    remark: '数据中心核心交换机',
    folderId: 'folder-dc',
    connectType: 'SSH',
    cpuUsage: 12,
    memUsage: 45,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'dev-002',
    name: '接入交换机-B01',
    ip: '192.168.1.10',
    sshPort: 22,
    username: 'admin',
    password: '',
    vendor: 'H3C',
    model: 'S5570S-EI-48P',
    version: 'R11xx',
    status: 'online',
    tags: ['接入', '楼B'],
    remark: 'B栋接入层',
    folderId: 'folder-b',
    connectType: 'SSH',
    cpuUsage: 5,
    memUsage: 38,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'dev-003',
    name: '汇聚交换机-02',
    ip: '192.168.1.5',
    sshPort: 22,
    username: 'admin',
    password: '',
    vendor: 'H3C',
    model: 'S6520X-EI-48G',
    version: 'R6636',
    status: 'offline',
    tags: ['汇聚'],
    remark: '',
    folderId: 'folder-dc',
    connectType: 'SSH',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]

export const useDeviceStore = create<DeviceStore>()(
  persist(
    (set) => ({
      devices: MOCK_DEVICES,
      addDevice: (d) =>
        set((state) => ({
          devices: [
            ...state.devices,
            {
              ...d,
              id: `dev-${Date.now()}`,
              status: 'unknown' as DeviceStatus,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
        })),
      updateDevice: (id, updates) =>
        set((state) => ({
          devices: state.devices.map((d) =>
            d.id === id ? { ...d, ...updates, updatedAt: new Date().toISOString() } : d
          ),
        })),
      removeDevice: (id) =>
        set((state) => ({ devices: state.devices.filter((d) => d.id !== id) })),
      importDevices: (list) =>
        set((state) => ({
          devices: [
            ...state.devices,
            ...list.map((d) => ({
              ...d,
              id: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              status: 'unknown' as DeviceStatus,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            })),
          ],
        })),
      updateStatus: (id, status) =>
        set((state) => ({
          devices: state.devices.map((d) =>
            d.id === id ? { ...d, status, updatedAt: new Date().toISOString() } : d
          ),
        })),
      updateMonitor: (id, cpu, mem) =>
        set((state) => ({
          devices: state.devices.map((d) =>
            d.id === id ? { ...d, cpuUsage: cpu, memUsage: mem } : d
          ),
        })),
    }),
    { name: 'netops-devices' }
  )
)
