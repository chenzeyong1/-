import React, { useState } from 'react'
import { useDeviceStore, Device, DeviceVendor, H3C_MODELS, ConnectType } from '@/store/deviceStore'
import { useFolderStore } from '@/store/folderStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  Plus, Search, Upload, Download, Radar, Pencil, Trash2,
  RefreshCw, Server, Wifi, WifiOff, HelpCircle, Terminal,
  Eye, CheckSquare, Square,
} from 'lucide-react'
import DeviceScanDialog from './DeviceScanDialog'
import DeviceImportDialog from './DeviceImportDialog'
import FolderTreePanel from './FolderTreePanel'
import { useSshSessionStore } from '@/store/sshSessionStore'

// ─── 工具函数 ─────────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  online:  { label: '在线',  icon: <Wifi size={11} />,        cls: 'bg-green-50 text-green-600 border-green-200' },
  offline: { label: '离线',  icon: <WifiOff size={11} />,     cls: 'bg-red-50 text-red-500 border-red-200' },
  unknown: { label: '未知',  icon: <HelpCircle size={11} />,  cls: 'bg-gray-50 text-gray-500 border-gray-200' },
}

// CPU/内存 进度条
function UsageBar({ value, color }: { value?: number; color: string }) {
  if (value == null) return <span className="text-xs" style={{ color: '#CCC' }}>—</span>
  const pct = Math.min(100, Math.max(0, value))
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-14 h-2 rounded-full overflow-hidden" style={{ background: '#E5E7EB' }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="text-xs" style={{ color: '#555' }}>{pct}%</span>
    </div>
  )
}

const VENDORS: DeviceVendor[] = ['H3C', 'Huawei', 'Cisco', 'Juniper', 'Other']
const CONNECT_TYPES: ConnectType[] = ['SSH', 'Telnet']

const EMPTY_FORM = {
  name: '', ip: '', sshPort: 22, username: 'admin', password: '',
  vendor: 'H3C' as DeviceVendor, model: '', version: '',
  tags: '', remark: '', folderId: '', connectType: 'SSH' as ConnectType,
}

// ─── 归属文件夹收集（含子文件夹）────────────────────────────────────────────────
import { DeviceFolder } from '@/store/folderStore'

function collectFolderIds(folderId: string, allFolders: DeviceFolder[]): string[] {
  if (folderId === 'folder-root') return [''] // 全部设备（包含未归档）
  const children = allFolders.filter(f => f.parentId === folderId).map(f => f.id)
  return [folderId, ...children.flatMap(cid => collectFolderIds(cid, allFolders))]
}

// ─── 详情弹窗 ─────────────────────────────────────────────────────────────────
function DeviceDetailDialog({ device, open, onClose }: { device: Device | null; open: boolean; onClose: () => void }) {
  if (!device) return null
  const sc = STATUS_CONFIG[device.status]
  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent style={{ maxWidth: 520 }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Server size={16} style={{ color: '#3B82F6' }} />
            {device.name}
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 text-sm py-2">
          {[
            ['IP 地址', device.ip],
            ['端口', String(device.sshPort)],
            ['厂商', device.vendor],
            ['型号', device.model || '—'],
            ['版本', device.version || '—'],
            ['连接方式', device.connectType],
            ['用户名', device.username],
            ['备注', device.remark || '—'],
          ].map(([k, v]) => (
            <div key={k} className="space-y-0.5">
              <div className="text-xs" style={{ color: '#999' }}>{k}</div>
              <div className="font-medium" style={{ color: '#1A1A1A' }}>{v}</div>
            </div>
          ))}
          <div className="space-y-0.5">
            <div className="text-xs" style={{ color: '#999' }}>在线状态</div>
            <Badge variant="outline" className={`text-xs ${sc.cls}`}>
              {sc.icon}&nbsp;{sc.label}
            </Badge>
          </div>
          {device.cpuUsage != null && (
            <div className="space-y-0.5">
              <div className="text-xs" style={{ color: '#999' }}>CPU 使用率</div>
              <UsageBar value={device.cpuUsage} color="#3B82F6" />
            </div>
          )}
          {device.memUsage != null && (
            <div className="space-y-0.5">
              <div className="text-xs" style={{ color: '#999' }}>内存使用率</div>
              <UsageBar value={device.memUsage} color="#10B981" />
            </div>
          )}
          {device.tags.length > 0 && (
            <div className="col-span-2 space-y-0.5">
              <div className="text-xs" style={{ color: '#999' }}>标签</div>
              <div className="flex flex-wrap gap-1">
                {device.tags.map(t => <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>)}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button size="sm" onClick={onClose}>关闭</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── 主页面 ───────────────────────────────────────────────────────────────────
export default function DevicesPage() {
  const { devices, addDevice, updateDevice, removeDevice, updateStatus } = useDeviceStore()
  const { folders } = useFolderStore()

  const [selectedFolderId, setSelectedFolderId] = useState('folder-root')
  const [search, setSearch] = useState('')
  const [vendorFilter, setVendorFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<Device | null>(null)
  const [showScan, setShowScan] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [form, setForm] = useState({ ...EMPTY_FORM })

  const { openSession } = useSshSessionStore()

  const [detailDevice, setDetailDevice] = useState<Device | null>(null)

  // 按文件夹 + 搜索 + 厂商 + 状态过滤
  const folderIds = selectedFolderId === 'folder-root'
    ? null  // 全部
    : collectFolderIds(selectedFolderId, folders)

  const filtered = devices.filter(d => {
    if (folderIds !== null && !folderIds.includes(d.folderId)) return false
    const q = search.toLowerCase()
    const matchSearch = !q || d.name.toLowerCase().includes(q) || d.ip.includes(q) || d.model.toLowerCase().includes(q)
    const matchVendor = vendorFilter === 'all' || d.vendor === vendorFilter
    const matchStatus = statusFilter === 'all' || d.status === statusFilter
    return matchSearch && matchVendor && matchStatus
  })

  const toggleSelect = (id: string) => setSelected(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n
  })
  const toggleAll = () => setSelected(
    selected.size === filtered.length ? new Set() : new Set(filtered.map(d => d.id))
  )

  const openAdd = () => {
    setEditTarget(null)
    setForm({ ...EMPTY_FORM, folderId: selectedFolderId === 'folder-root' ? '' : selectedFolderId })
    setShowForm(true)
  }

  const openEdit = (d: Device) => {
    setEditTarget(d)
    setForm({
      name: d.name, ip: d.ip, sshPort: d.sshPort, username: d.username, password: d.password,
      vendor: d.vendor, model: d.model, version: d.version,
      tags: d.tags.join(', '), remark: d.remark,
      folderId: d.folderId, connectType: d.connectType,
    })
    setShowForm(true)
  }

  const handleSave = () => {
    const payload = {
      name: form.name, ip: form.ip, sshPort: Number(form.sshPort),
      username: form.username, password: form.password,
      vendor: form.vendor, model: form.model, version: form.version,
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
      remark: form.remark, folderId: form.folderId, connectType: form.connectType,
    }
    if (editTarget) updateDevice(editTarget.id, payload)
    else addDevice(payload)
    setShowForm(false)
  }

  const handleExport = () => {
    const headers = ['name', 'ip', 'sshPort', 'username', 'vendor', 'model', 'version', 'tags', 'remark', 'connectType']
    const rows = devices.map(d => [
      d.name, d.ip, d.sshPort, d.username, d.vendor, d.model, d.version, d.tags.join(';'), d.remark, d.connectType,
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `devices-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const mockPing = (id: string) => {
    updateStatus(id, 'unknown')
    setTimeout(() => updateStatus(id, Math.random() > 0.3 ? 'online' : 'offline'), 1500)
  }

  const models = H3C_MODELS[form.vendor] ?? []

  return (
    <div className="flex h-full min-h-0 gap-0" style={{ height: 'calc(100vh - 80px)' }}>
      {/* ── 左侧：文件夹树 ── */}
      <div className="shrink-0 rounded-xl border overflow-hidden mr-3" style={{ width: 200, borderColor: '#F0F0F0', background: 'white' }}>
        <FolderTreePanel selectedFolderId={selectedFolderId} onSelect={setSelectedFolderId} />
      </div>

      {/* ── 右侧：设备列表 ── */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        {/* 顶部操作栏 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold" style={{ color: '#1A1A1A' }}>设备管理</h1>
            <p className="text-sm mt-0.5" style={{ color: '#999' }}>共 {devices.length} 台设备，当前显示 {filtered.length} 台</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => setShowScan(true)}>
              <Radar size={13} />扫描发现
            </Button>
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => setShowImport(true)}>
              <Upload size={13} />批量导入
            </Button>
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={handleExport}>
              <Download size={13} />导出
            </Button>
            <Button size="sm" className="h-8 text-xs gap-1.5" onClick={openAdd}
              style={{ background: 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', border: 'none' }}>
              <Plus size={13} />添加设备
            </Button>
          </div>
        </div>

        {/* 筛选栏 */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input className="pl-8 h-8 text-xs w-52" placeholder="搜索设备名、IP、型号..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={vendorFilter} onValueChange={setVendorFilter}>
            <SelectTrigger className="h-8 text-xs w-28"><SelectValue placeholder="厂商" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部厂商</SelectItem>
              {VENDORS.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1">
            {['all', 'online', 'offline', 'unknown'].map(s => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className="px-2.5 py-1 rounded text-xs font-medium transition-colors"
                style={{
                  background: statusFilter === s ? '#FF3141' : 'white',
                  color: statusFilter === s ? 'white' : '#666',
                  border: '1px solid',
                  borderColor: statusFilter === s ? '#FF3141' : '#E5E7EB',
                }}>
                {s === 'all' ? '全部' : STATUS_CONFIG[s as keyof typeof STATUS_CONFIG].label}
                {s !== 'all' && <span className="ml-1 opacity-70">{devices.filter(d => d.status === s).length}</span>}
              </button>
            ))}
          </div>
          {selected.size > 0 && (
            <span className="text-xs ml-auto" style={{ color: '#888' }}>已选 {selected.size} 台</span>
          )}
        </div>

        {/* 表格 */}
        <div className="flex-1 rounded-xl border overflow-hidden" style={{ borderColor: '#F0F0F0' }}>
          <div className="overflow-x-auto overflow-y-auto h-full">
            <table className="w-full text-xs" style={{ minWidth: 900 }}>
              <thead className="sticky top-0 z-10">
                <tr style={{ background: '#FAFAFA', borderBottom: '1px solid #F0F0F0' }}>
                  <th className="px-3 py-3 text-left font-semibold w-10" style={{ color: '#888' }}>
                    <span className="cursor-pointer" onClick={toggleAll}>
                      {selected.size === filtered.length && filtered.length > 0
                        ? <CheckSquare size={14} style={{ color: '#FF3141' }} />
                        : <Square size={14} style={{ color: '#CCC' }} />}
                    </span>
                  </th>
                  <th className="px-3 py-3 text-left font-semibold w-8" style={{ color: '#888' }}>序号</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>厂商</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>设备名称</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>型号</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>IP 地址</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>状态</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>连接方式</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>端口</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>CPU 使用率</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>内存使用率</th>
                  <th className="px-3 py-3 text-left font-semibold" style={{ color: '#888' }}>版本信息</th>
                  <th className="px-3 py-3 text-right font-semibold" style={{ color: '#888' }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={13} className="text-center py-16" style={{ color: '#CCC' }}>
                      <Server size={36} className="mx-auto mb-2 opacity-25" />
                      <div className="text-sm">暂无设备</div>
                    </td>
                  </tr>
                )}
                {filtered.map((dev, idx) => {
                  const sc = STATUS_CONFIG[dev.status]
                  return (
                    <tr key={dev.id} className="border-b hover:bg-gray-50 transition-colors"
                      style={{ background: selected.has(dev.id) ? '#FFF5F5' : 'white', borderColor: '#F5F5F5' }}>
                      <td className="px-3 py-3">
                        <span className="cursor-pointer" onClick={() => toggleSelect(dev.id)}>
                          {selected.has(dev.id)
                            ? <CheckSquare size={14} style={{ color: '#FF3141' }} />
                            : <Square size={14} style={{ color: '#CCC' }} />}
                        </span>
                      </td>
                      <td className="px-3 py-3" style={{ color: '#888' }}>{idx + 1}</td>
                      <td className="px-3 py-3 font-medium" style={{ color: '#555' }}>{dev.vendor}</td>
                      <td className="px-3 py-3">
                        <div className="font-semibold" style={{ color: '#1A1A1A' }}>{dev.name}</div>
                        {dev.remark && <div className="text-xs mt-0.5" style={{ color: '#AAA' }}>{dev.remark}</div>}
                      </td>
                      <td className="px-3 py-3" style={{ color: '#666' }}>{dev.model || '—'}</td>
                      <td className="px-3 py-3 font-mono" style={{ color: '#444' }}>{dev.ip}</td>
                      <td className="px-3 py-3">
                        <Badge variant="outline" className={`text-xs flex items-center gap-1 w-fit ${sc.cls}`}>
                          {sc.icon}{sc.label}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <span className="px-2 py-0.5 rounded text-xs font-medium"
                          style={{
                            background: dev.connectType === 'SSH' ? '#EFF6FF' : '#FFF7ED',
                            color: dev.connectType === 'SSH' ? '#3B82F6' : '#F59E0B',
                          }}>
                          {dev.connectType}
                        </span>
                      </td>
                      <td className="px-3 py-3" style={{ color: '#888' }}>{dev.sshPort}</td>
                      <td className="px-3 py-3">
                        <UsageBar value={dev.cpuUsage} color="#3B82F6" />
                      </td>
                      <td className="px-3 py-3">
                        <UsageBar value={dev.memUsage} color="#10B981" />
                      </td>
                      <td className="px-3 py-3" style={{ color: '#666' }}>{dev.version || '—'}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setDetailDevice(dev)}
                            className="px-2 py-1 rounded text-xs font-medium"
                            style={{ background: '#EFF6FF', color: '#3B82F6' }}>
                            详情
                          </button>
                          <button
                            onClick={() => openEdit(dev)}
                            className="px-2 py-1 rounded text-xs font-medium"
                            style={{ background: '#F0FDF4', color: '#16A34A' }}>
                            编辑
                          </button>
                          <button
                            onClick={() => openSession(dev)}
                            className="px-2 py-1 rounded text-xs font-medium flex items-center gap-1"
                            style={{ background: '#0D1117', color: '#3FB950' }}>
                            <Terminal size={10} />登录
                          </button>
                          <button
                            onClick={() => removeDevice(dev.id)}
                            className="px-2 py-1 rounded text-xs font-medium"
                            style={{ background: '#FEF2F2', color: '#EF4444' }}>
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── 添加/编辑设备弹框 ── */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editTarget ? '编辑设备' : '添加设备'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2 max-h-[65vh] overflow-y-auto pr-1">
            <div className="space-y-1.5">
              <Label>设备名称 *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="如：核心交换机-01" />
            </div>
            <div className="space-y-1.5">
              <Label>IP 地址 *</Label>
              <Input value={form.ip} onChange={e => setForm(f => ({ ...f, ip: e.target.value }))} placeholder="192.168.1.1" />
            </div>
            <div className="space-y-1.5">
              <Label>连接方式</Label>
              <Select value={form.connectType} onValueChange={v => setForm(f => ({ ...f, connectType: v as ConnectType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONNECT_TYPES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>端口</Label>
              <Input type="number" value={form.sshPort} onChange={e => setForm(f => ({ ...f, sshPort: Number(e.target.value) }))} />
            </div>
            <div className="space-y-1.5">
              <Label>用户名</Label>
              <Input value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>密码</Label>
              <Input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="留空不修改" />
            </div>
            <div className="space-y-1.5">
              <Label>厂商</Label>
              <Select value={form.vendor} onValueChange={v => setForm(f => ({ ...f, vendor: v as DeviceVendor, model: '' }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {VENDORS.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>型号</Label>
              <Select value={form.model} onValueChange={v => setForm(f => ({ ...f, model: v }))}>
                <SelectTrigger><SelectValue placeholder="选择型号" /></SelectTrigger>
                <SelectContent>
                  {models.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  <SelectItem value="custom">其他（手动输入）</SelectItem>
                </SelectContent>
              </Select>
              {(form.model === 'custom' || (!models.includes(form.model) && form.model)) && (
                <Input className="mt-1" value={form.model === 'custom' ? '' : form.model}
                  onChange={e => setForm(f => ({ ...f, model: e.target.value }))} placeholder="输入型号" />
              )}
            </div>
            <div className="space-y-1.5">
              <Label>软件版本</Label>
              <Input value={form.version} onChange={e => setForm(f => ({ ...f, version: e.target.value }))} placeholder="如：R6636" />
            </div>
            <div className="space-y-1.5">
              <Label>归属区域</Label>
              <Select value={form.folderId || 'none'} onValueChange={v => setForm(f => ({ ...f, folderId: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="选择区域" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">未归档</SelectItem>
                  {folders.filter(f => f.id !== 'folder-root').map(f => (
                    <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>标签（逗号分隔）</Label>
              <Input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="核心, 生产, 楼A" />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>备注</Label>
              <Textarea value={form.remark} onChange={e => setForm(f => ({ ...f, remark: e.target.value }))} rows={2} placeholder="可选" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>取消</Button>
            <Button onClick={handleSave} disabled={!form.name || !form.ip}>
              {editTarget ? '保存修改' : '添加设备'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeviceScanDialog open={showScan} onClose={() => setShowScan(false)} />
      <DeviceImportDialog open={showImport} onClose={() => setShowImport(false)} />
      <DeviceDetailDialog device={detailDevice} open={!!detailDevice} onClose={() => setDetailDevice(null)} />
    </div>
  )
}
