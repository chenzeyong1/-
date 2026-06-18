/**
 * FolderTreePanel — 左侧区域文件夹树
 * 支持：
 *   - 多层嵌套展开/折叠
 *   - 新建子文件夹、重命名、删除
 *   - 显示各文件夹设备数（含子文件夹汇总）
 *   - 右键菜单「将设备移入此文件夹」（从设备列表选择）
 *   - 顶部按钮：新建根文件夹 / 从 SecureCRT 导入
 */
import { useState } from 'react'
import { useFolderStore, DeviceFolder } from '@/store/folderStore'
import { useDeviceStore } from '@/store/deviceStore'
import {
  ChevronRight, ChevronDown, FolderOpen, Folder,
  Plus, Pencil, Trash2, Server, MoreHorizontal, Upload,
} from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import SecureCrtImportDialog from './SecureCrtImportDialog'

interface FolderTreePanelProps {
  selectedFolderId: string
  onSelect: (folderId: string) => void
}

// ─── 递归树节点 ───────────────────────────────────────────────────────────────
function FolderNode({
  folder,
  depth,
  selectedFolderId,
  onSelect,
}: {
  folder: DeviceFolder
  depth: number
  selectedFolderId: string
  onSelect: (id: string) => void
}) {
  const { folders, addFolder, renameFolder, removeFolder } = useFolderStore()
  const { devices, updateDevice } = useDeviceStore()
  const children = folders.filter(f => f.parentId === folder.id)

  // 该文件夹（含子文件夹）的设备总数
  const totalCount = (() => {
    if (folder.id === 'folder-root') return devices.length
    const collectIds = (id: string): string[] => {
      const kids = folders.filter(f => f.parentId === id).map(f => f.id)
      return [id, ...kids.flatMap(collectIds)]
    }
    return devices.filter(d => collectIds(folder.id).includes(d.folderId)).length
  })()

  const [expanded, setExpanded] = useState(depth === 0)
  const [showAdd, setShowAdd] = useState(false)
  const [showRename, setShowRename] = useState(false)
  const [showMoveDevices, setShowMoveDevices] = useState(false)
  const [inputName, setInputName] = useState('')
  const isSelected = selectedFolderId === folder.id
  const isRoot = folder.id === 'folder-root'

  const handleAdd = () => {
    if (!inputName.trim()) return
    addFolder(inputName.trim(), folder.id === 'folder-root' ? '' : folder.id)
    setInputName('')
    setShowAdd(false)
    setExpanded(true)
  }

  const handleRename = () => {
    if (!inputName.trim()) return
    renameFolder(folder.id, inputName.trim())
    setInputName('')
    setShowRename(false)
  }

  // 移动设备到该文件夹
  const handleMoveDevices = (deviceIds: string[]) => {
    const targetId = folder.id === 'folder-root' ? '' : folder.id
    deviceIds.forEach(id => updateDevice(id, { folderId: targetId }))
    setShowMoveDevices(false)
  }

  return (
    <div>
      {/* 节点行 */}
      <div
        className="group flex items-center gap-1 px-2 py-1.5 rounded-lg cursor-pointer transition-colors select-none"
        style={{
          paddingLeft: 8 + depth * 16,
          background: isSelected ? '#FFF0F0' : 'transparent',
          color: isSelected ? '#FF3141' : '#444',
        }}
        onClick={() => onSelect(folder.id)}
      >
        {/* 展开/折叠箭头 */}
        <span
          className="shrink-0 w-4 h-4 flex items-center justify-center"
          onClick={e => { e.stopPropagation(); setExpanded(p => !p) }}
        >
          {children.length > 0
            ? (expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />)
            : <span className="w-3" />}
        </span>

        {/* 图标 */}
        <span className="shrink-0">
          {expanded && children.length > 0
            ? <FolderOpen size={14} style={{ color: isSelected ? '#FF3141' : '#3B82F6' }} />
            : <Folder size={14} style={{ color: isSelected ? '#FF3141' : '#3B82F6' }} />}
        </span>

        {/* 名称 */}
        <span className="flex-1 text-sm truncate">{folder.name}</span>

        {/* 设备数量 */}
        <span className="text-xs shrink-0" style={{ color: isSelected ? '#FF8080' : '#AAA' }}>
          {totalCount > 0 ? totalCount : ''}
        </span>

        {/* 操作菜单 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <span
              className="opacity-0 group-hover:opacity-100 shrink-0 w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100"
              onClick={e => e.stopPropagation()}
            >
              <MoreHorizontal size={12} style={{ color: '#888' }} />
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" style={{ minWidth: 160 }}>
            <DropdownMenuItem onClick={() => { setInputName(''); setShowAdd(true) }}>
              <Plus size={13} className="mr-2" />新建子文件夹
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowMoveDevices(true)}>
              <Server size={13} className="mr-2" />移入设备
            </DropdownMenuItem>
            {!isRoot && <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => { setInputName(folder.name); setShowRename(true) }}>
                <Pencil size={13} className="mr-2" />重命名
              </DropdownMenuItem>
              <DropdownMenuItem className="text-red-500" onClick={() => removeFolder(folder.id)}>
                <Trash2 size={13} className="mr-2" />删除文件夹
              </DropdownMenuItem>
            </>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* 子节点 */}
      {expanded && children.map(child => (
        <FolderNode
          key={child.id}
          folder={child}
          depth={depth + 1}
          selectedFolderId={selectedFolderId}
          onSelect={onSelect}
        />
      ))}

      {/* 新建子文件夹 */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent style={{ maxWidth: 360 }}>
          <DialogHeader>
            <DialogTitle>在「{folder.name}」下新建文件夹</DialogTitle>
          </DialogHeader>
          <Input autoFocus placeholder="文件夹名称" value={inputName}
            onChange={e => setInputName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()} className="h-9" />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowAdd(false)}>取消</Button>
            <Button size="sm" onClick={handleAdd} disabled={!inputName.trim()}>创建</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 重命名 */}
      <Dialog open={showRename} onOpenChange={setShowRename}>
        <DialogContent style={{ maxWidth: 360 }}>
          <DialogHeader><DialogTitle>重命名文件夹</DialogTitle></DialogHeader>
          <Input autoFocus value={inputName}
            onChange={e => setInputName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRename()} className="h-9" />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowRename(false)}>取消</Button>
            <Button size="sm" onClick={handleRename} disabled={!inputName.trim()}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 移入设备 */}
      <MoveDevicesDialog
        open={showMoveDevices}
        onClose={() => setShowMoveDevices(false)}
        targetFolder={folder}
        onConfirm={handleMoveDevices}
      />
    </div>
  )
}

// ─── 移入设备选择弹框 ─────────────────────────────────────────────────────────
function MoveDevicesDialog({
  open, onClose, targetFolder, onConfirm,
}: {
  open: boolean
  onClose: () => void
  targetFolder: DeviceFolder
  onConfirm: (ids: string[]) => void
}) {
  const { devices } = useDeviceStore()
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const toggle = (id: string) => setSelected(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n
  })

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent style={{ maxWidth: 480 }}>
        <DialogHeader>
          <DialogTitle>移入设备到「{targetFolder.name}」</DialogTitle>
        </DialogHeader>
        <div className="text-xs mb-2" style={{ color: '#888' }}>
          选择要移入此文件夹的设备（已在该文件夹的设备标记为灰色）
        </div>
        <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
          {devices.length === 0 && <p className="text-sm text-center py-4" style={{ color: '#CCC' }}>暂无设备</p>}
          {devices.map(d => {
            const isInFolder = d.folderId === (targetFolder.id === 'folder-root' ? '' : targetFolder.id)
            return (
              <div key={d.id}
                onClick={() => !isInFolder && toggle(d.id)}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer"
                style={{
                  background: selected.has(d.id) ? '#FFF0F0' : '#F9FAFB',
                  opacity: isInFolder ? 0.4 : 1,
                  cursor: isInFolder ? 'not-allowed' : 'pointer',
                }}>
                <input type="checkbox" readOnly checked={selected.has(d.id) || isInFolder}
                  style={{ accentColor: '#FF3141' }} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{d.name}</div>
                  <div className="text-xs font-mono" style={{ color: '#888' }}>{d.ip}</div>
                </div>
                <span className="text-xs" style={{ color: '#AAA' }}>{d.vendor}</span>
                {isInFolder && <span className="text-xs" style={{ color: '#3B82F6' }}>已在此</span>}
              </div>
            )
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>取消</Button>
          <Button size="sm" onClick={() => onConfirm(Array.from(selected))} disabled={selected.size === 0}>
            移入 {selected.size} 台
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── 面板主体 ─────────────────────────────────────────────────────────────────
export default function FolderTreePanel({ selectedFolderId, onSelect }: FolderTreePanelProps) {
  const { folders, addFolder } = useFolderStore()
  const rootFolders = folders.filter(f => f.parentId === '' && f.id !== 'folder-root')
  const [showNewRoot, setShowNewRoot] = useState(false)
  const [newRootName, setNewRootName] = useState('')
  const [showScrtImport, setShowScrtImport] = useState(false)

  const handleAddRoot = () => {
    if (!newRootName.trim()) return
    addFolder(newRootName.trim(), '')
    setNewRootName('')
    setShowNewRoot(false)
  }

  return (
    <div className="h-full flex flex-col" style={{ minWidth: 0 }}>
      {/* 标题栏 */}
      <div className="px-3 py-2 flex items-center justify-between border-b shrink-0" style={{ borderColor: '#F0F0F0' }}>
        <span className="text-xs font-semibold" style={{ color: '#888' }}>区域管理</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowScrtImport(true)}
            title="从 SecureCRT 导入"
            className="w-6 h-6 flex items-center justify-center rounded hover:bg-gray-100 transition-colors"
            style={{ color: '#888' }}>
            <Upload size={12} />
          </button>
          <button
            onClick={() => { setNewRootName(''); setShowNewRoot(true) }}
            title="新建根文件夹"
            className="w-6 h-6 flex items-center justify-center rounded hover:bg-gray-100 transition-colors"
            style={{ color: '#888' }}>
            <Plus size={12} />
          </button>
        </div>
      </div>

      {/* 树 */}
      <div className="flex-1 overflow-y-auto py-1 px-1">
        <FolderNode
          folder={{ id: 'folder-root', name: '全部设备', parentId: '', createdAt: '' }}
          depth={0}
          selectedFolderId={selectedFolderId}
          onSelect={onSelect}
        />
        {rootFolders.map(f => (
          <FolderNode
            key={f.id}
            folder={f}
            depth={0}
            selectedFolderId={selectedFolderId}
            onSelect={onSelect}
          />
        ))}
      </div>

      {/* 新建根文件夹弹框 */}
      <Dialog open={showNewRoot} onOpenChange={setShowNewRoot}>
        <DialogContent style={{ maxWidth: 360 }}>
          <DialogHeader><DialogTitle>新建根文件夹</DialogTitle></DialogHeader>
          <Input autoFocus placeholder="文件夹名称（如：数据中心）" value={newRootName}
            onChange={e => setNewRootName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddRoot()} className="h-9" />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowNewRoot(false)}>取消</Button>
            <Button size="sm" onClick={handleAddRoot} disabled={!newRootName.trim()}>创建</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SecureCRT 导入 */}
      <SecureCrtImportDialog open={showScrtImport} onClose={() => setShowScrtImport(false)} />
    </div>
  )
}
