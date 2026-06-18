/**
 * ConfigListTab — 配置列表页面
 * 展示已添加到配置列表的所有配置条目，支持查看/编辑/删除/批量导出/批量删除
 */
import { useState } from 'react'
import { useConfigListStore, ConfigItem } from '@/store/configListStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  Eye, Pencil, Trash2, Download, Inbox, Search, CheckSquare, Square,
} from 'lucide-react'
import { downloadFile } from '@/utils/compose'

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  } catch {
    return iso
  }
}

export default function ConfigListTab() {
  const { items, update, remove, batchRemove } = useConfigListStore()

  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [viewItem, setViewItem] = useState<ConfigItem | null>(null)
  const [editItem, setEditItem] = useState<ConfigItem | null>(null)
  const [editForm, setEditForm] = useState({ name: '', configType: '', vendor: '', content: '', remark: '' })
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null) // id to delete
  const [batchDeleteConfirm, setBatchDeleteConfirm] = useState(false)

  const filtered = items.filter(i => {
    const q = search.toLowerCase()
    return !q || i.name.toLowerCase().includes(q) || i.configType.toLowerCase().includes(q) || i.vendor.toLowerCase().includes(q)
  })

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(filtered.map(i => i.id)))
    }
  }

  const openEdit = (item: ConfigItem) => {
    setEditItem(item)
    setEditForm({ name: item.name, configType: item.configType, vendor: item.vendor, content: item.content, remark: item.remark })
  }

  const handleSaveEdit = () => {
    if (!editItem) return
    update(editItem.id, editForm)
    setEditItem(null)
  }

  const handleBatchExport = () => {
    const ids = selected.size > 0 ? selected : new Set(filtered.map(i => i.id))
    const targets = items.filter(i => ids.has(i.id))
    const content = targets.map(i => `# ${i.name} (${i.configType} / ${i.vendor})\n${i.content}`).join('\n\n')
    downloadFile(`config-export-${Date.now()}.cfg`, content)
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* 工具栏 */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#CCC' }} />
          <Input
            placeholder="搜索配置名称/类型/厂商..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-9 pl-8 text-sm"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {selected.size > 0 && (
            <span className="text-xs" style={{ color: '#888' }}>已选 {selected.size} 条</span>
          )}
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs"
            onClick={handleBatchExport}
            disabled={filtered.length === 0}
          >
            <Download size={13} />
            {selected.size > 0 ? `导出选中 (${selected.size})` : '批量导出'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setBatchDeleteConfirm(true)}
            disabled={selected.size === 0}
            style={{ borderColor: '#FCA5A5', color: '#EF4444' }}
          >
            <Trash2 size={13} />
            批量删除 ({selected.size})
          </Button>
        </div>
      </div>

      {/* 表格 */}
      {filtered.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center" style={{ color: '#CCC' }}>
          <Inbox size={48} className="mb-3 opacity-30" />
          <p className="text-sm">{search ? '没有匹配的配置' : '暂无配置，请在「配置生成」中生成并添加'}</p>
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden" style={{ borderColor: '#F0F0F0' }}>
          {/* 表头 */}
          <div className="grid grid-cols-[40px_40px_1fr_150px_120px_200px_160px] gap-0 px-4 py-3 text-xs font-semibold"
            style={{ background: '#FAFAFA', color: '#888', borderBottom: '1px solid #F0F0F0' }}>
            <div className="flex items-center justify-center cursor-pointer" onClick={toggleAll}>
              {selected.size === filtered.length && filtered.length > 0
                ? <CheckSquare size={14} style={{ color: '#FF3141' }} />
                : <Square size={14} style={{ color: '#CCC' }} />
              }
            </div>
            <div>序号</div>
            <div>配置名称</div>
            <div>配置类型</div>
            <div>厂商</div>
            <div>创建时间</div>
            <div>操作</div>
          </div>

          {/* 数据行 */}
          <div className="divide-y" style={{}}>
            {filtered.map((item, idx) => (
              <div
                key={item.id}
                className="grid grid-cols-[40px_40px_1fr_150px_120px_200px_160px] gap-0 px-4 py-3 items-center hover:bg-red-50 transition-colors"
                style={{ background: selected.has(item.id) ? '#FFF5F5' : 'white' }}
              >
                <div className="flex items-center justify-center cursor-pointer" onClick={() => toggleSelect(item.id)}>
                  {selected.has(item.id)
                    ? <CheckSquare size={14} style={{ color: '#FF3141' }} />
                    : <Square size={14} style={{ color: '#CCC' }} />
                  }
                </div>
                <div className="text-xs" style={{ color: '#888' }}>{idx + 1}</div>
                <div className="text-sm font-medium truncate pr-2" style={{ color: '#1A1A1A' }}>{item.name}</div>
                <div className="text-xs truncate" style={{ color: '#666' }}>{item.configType}</div>
                <div className="text-xs truncate" style={{ color: '#666' }}>{item.vendor}</div>
                <div className="text-xs" style={{ color: '#999' }}>{formatDate(item.createdAt)}</div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setViewItem(item)}
                    className="px-2 py-1 rounded text-xs font-medium"
                    style={{ background: '#EFF6FF', color: '#3B82F6' }}
                  >
                    <Eye size={11} className="inline mr-1" />查看
                  </button>
                  <button
                    onClick={() => openEdit(item)}
                    className="px-2 py-1 rounded text-xs font-medium"
                    style={{ background: '#ECFDF5', color: '#10B981' }}
                  >
                    <Pencil size={11} className="inline mr-1" />编辑
                  </button>
                  <button
                    onClick={() => setDeleteConfirm(item.id)}
                    className="px-2 py-1 rounded text-xs font-medium"
                    style={{ background: '#FEF2F2', color: '#EF4444' }}
                  >
                    <Trash2 size={11} className="inline mr-1" />删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 查看对话框 */}
      <Dialog open={!!viewItem} onOpenChange={v => !v && setViewItem(null)}>
        <DialogContent style={{ maxWidth: 600 }}>
          <DialogHeader>
            <DialogTitle>查看配置 — {viewItem?.name}</DialogTitle>
          </DialogHeader>
          {viewItem && (
            <div className="space-y-3">
              <div className="flex gap-4 text-xs" style={{ color: '#888' }}>
                <span>类型：<strong style={{ color: '#444' }}>{viewItem.configType}</strong></span>
                <span>厂商：<strong style={{ color: '#444' }}>{viewItem.vendor}</strong></span>
                <span>创建：<strong style={{ color: '#444' }}>{formatDate(viewItem.createdAt)}</strong></span>
              </div>
              {viewItem.remark && <p className="text-xs p-3 rounded-lg" style={{ background: '#FFF7ED', color: '#92400E' }}>备注：{viewItem.remark}</p>}
              <pre className="text-xs p-4 rounded-xl font-mono leading-relaxed overflow-auto" style={{ background: '#0D1117', color: '#3FB950', maxHeight: 400, fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>
                {viewItem.content}
              </pre>
            </div>
          )}
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => viewItem && downloadFile(`${viewItem.name}.cfg`, viewItem.content)}>
              <Download size={13} className="mr-1" />下载
            </Button>
            <Button size="sm" onClick={() => setViewItem(null)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 编辑对话框 */}
      <Dialog open={!!editItem} onOpenChange={v => !v && setEditItem(null)}>
        <DialogContent style={{ maxWidth: 560 }}>
          <DialogHeader>
            <DialogTitle>编辑配置</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs mb-1 block">配置名称</Label>
              <Input className="h-9 text-sm" value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs mb-1 block">配置类型</Label>
                <Input className="h-9 text-sm" value={editForm.configType} onChange={e => setEditForm(p => ({ ...p, configType: e.target.value }))} /></div>
              <div><Label className="text-xs mb-1 block">厂商</Label>
                <Input className="h-9 text-sm" value={editForm.vendor} onChange={e => setEditForm(p => ({ ...p, vendor: e.target.value }))} /></div>
            </div>
            <div><Label className="text-xs mb-1 block">备注</Label>
              <Input className="h-9 text-sm" value={editForm.remark} onChange={e => setEditForm(p => ({ ...p, remark: e.target.value }))} /></div>
            <div><Label className="text-xs mb-1 block">CLI 内容</Label>
              <textarea
                className="w-full text-xs p-3 rounded-lg font-mono leading-relaxed resize-y"
                style={{ background: '#0D1117', color: '#3FB950', border: '1px solid #30363D', minHeight: 200, fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace', outline: 'none' }}
                value={editForm.content}
                onChange={e => setEditForm(p => ({ ...p, content: e.target.value }))}
              /></div>
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setEditItem(null)}>取消</Button>
            <Button size="sm" onClick={handleSaveEdit} style={{ background: 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', border: 'none' }}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 单条删除确认 */}
      <Dialog open={!!deleteConfirm} onOpenChange={v => !v && setDeleteConfirm(null)}>
        <DialogContent style={{ maxWidth: 380 }}>
          <DialogHeader><DialogTitle>确认删除</DialogTitle></DialogHeader>
          <p className="text-sm" style={{ color: '#666' }}>确定要删除该配置吗？此操作不可撤销。</p>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setDeleteConfirm(null)}>取消</Button>
            <Button size="sm" onClick={() => { if (deleteConfirm) { remove(deleteConfirm); setDeleteConfirm(null) } }} style={{ background: '#EF4444', color: 'white', border: 'none' }}>删除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 批量删除确认 */}
      <Dialog open={batchDeleteConfirm} onOpenChange={setBatchDeleteConfirm}>
        <DialogContent style={{ maxWidth: 380 }}>
          <DialogHeader><DialogTitle>批量删除</DialogTitle></DialogHeader>
          <p className="text-sm" style={{ color: '#666' }}>确定要删除选中的 <strong>{selected.size}</strong> 条配置吗？</p>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setBatchDeleteConfirm(false)}>取消</Button>
            <Button size="sm" onClick={() => { batchRemove([...selected]); setSelected(new Set()); setBatchDeleteConfirm(false) }} style={{ background: '#EF4444', color: 'white', border: 'none' }}>确认删除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
