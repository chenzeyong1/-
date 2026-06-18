import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useConfigListStore } from '@/store/configListStore'
import { BookmarkPlus, CheckCircle2, RefreshCw, FilePlus2, PlusCircle } from 'lucide-react'

interface AddToConfigListDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultName?: string
  configType: string
  vendor: string
  content: string
}

// ─── 操作模式 ─────────────────────────────────────────────────────────────────
type SaveMode = 'new' | 'overwrite' | 'append'

export function AddToConfigListDialog({
  open,
  onOpenChange,
  defaultName = '',
  configType,
  vendor,
  content,
}: AddToConfigListDialogProps) {
  const { items, addOrUpdate, appendToExisting, getByName } = useConfigListStore()

  const [name, setName] = useState(defaultName)
  const [remark, setRemark] = useState('')
  const [mode, setMode] = useState<SaveMode>('new')
  // 当选择「追加/覆盖」已有配置时，用此 id 标识目标
  const [targetId, setTargetId] = useState<string>('')
  const [result, setResult] = useState<{ action: string; name: string } | null>(null)

  // 重置
  useEffect(() => {
    if (open) {
      setName(defaultName)
      setRemark('')
      setMode('new')
      setTargetId('')
      setResult(null)
    }
  }, [open, defaultName])

  // 当输入名称时检测是否已存在，切换 mode
  const existing = name.trim() ? getByName(name.trim()) : undefined

  // 选择已有配置下拉后，name 同步为选中项的名称
  const handleSelectExisting = (id: string) => {
    setTargetId(id)
    const item = items.find(i => i.id === id)
    if (item) setName(item.name)
  }

  const handleSave = () => {
    const trimmedName = name.trim()
    if (!trimmedName) return

    if (mode === 'append' && targetId) {
      // 追加到已有配置
      const res = appendToExisting(targetId, content)
      setResult({ action: 'appended', name: res.item.name })
    } else {
      // 新建 or 覆盖（addOrUpdate 按 name 去重）
      const res = addOrUpdate({ name: trimmedName, configType, vendor, content, remark })
      setResult({ action: res.action, name: res.item.name })
    }

    setTimeout(() => {
      setResult(null)
      onOpenChange(false)
    }, 1500)
  }

  const handleOpenChange = (v: boolean) => {
    if (!v) {
      setResult(null)
    }
    onOpenChange(v)
  }

  // 操作按钮文案
  const btnLabel = mode === 'append' ? '追加到选中配置'
    : existing ? '覆盖已有配置' : '新建配置'

  const resultLabel: Record<string, string> = {
    created: '已新建配置',
    updated: '已覆盖配置',
    appended: '已追加到配置',
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent style={{ maxWidth: 460 }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookmarkPlus size={18} style={{ color: '#FF3141' }} />
            存入配置列表
          </DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <CheckCircle2 size={40} className="text-green-500" />
            <p className="text-sm font-medium" style={{ color: '#1A1A1A' }}>
              {resultLabel[result.action] ?? '操作成功'}
            </p>
            <p className="text-xs" style={{ color: '#888' }}>「{result.name}」</p>
          </div>
        ) : (
          <div className="space-y-4 py-1">

            {/* ── 模式选择 ── */}
            <div className="flex gap-2">
              {([
                { key: 'new',       icon: <FilePlus2 size={13} />,  label: '新建配置' },
                { key: 'append',    icon: <PlusCircle size={13} />, label: '追加到已有' },
              ] as { key: SaveMode; icon: React.ReactNode; label: string }[]).map(opt => (
                <button
                  key={opt.key}
                  onClick={() => { setMode(opt.key); if (opt.key === 'new') setTargetId('') }}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-medium transition-all"
                  style={{
                    borderColor: mode === opt.key ? '#FF3141' : '#E8E8E8',
                    background: mode === opt.key ? '#FFF5F5' : 'white',
                    color: mode === opt.key ? '#FF3141' : '#555',
                  }}
                >
                  {opt.icon}{opt.label}
                </button>
              ))}
            </div>

            {/* ── 追加模式：先选已有配置 ── */}
            {mode === 'append' && (
              <div>
                <Label className="text-xs font-medium mb-1.5 block" style={{ color: '#555' }}>
                  选择要追加到哪个配置
                </Label>
                {items.length === 0 ? (
                  <p className="text-xs p-3 rounded-lg text-center" style={{ background: '#FFF7ED', color: '#92400E' }}>
                    配置列表为空，请先新建配置
                  </p>
                ) : (
                  <Select value={targetId} onValueChange={handleSelectExisting}>
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue placeholder="选择目标配置..." />
                    </SelectTrigger>
                    <SelectContent>
                      {items.map(item => (
                        <SelectItem key={item.id} value={item.id}>
                          <span className="font-medium">{item.name}</span>
                          <span className="ml-2 text-xs" style={{ color: '#999' }}>{item.configType}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {targetId && (
                  <p className="text-xs mt-1.5 flex items-center gap-1" style={{ color: '#10B981' }}>
                    <PlusCircle size={11} />
                    当前配置内容将追加在「{items.find(i => i.id === targetId)?.name}」末尾
                  </p>
                )}
              </div>
            )}

            {/* ── 新建模式：配置名称 ── */}
            {mode === 'new' && (
              <div>
                <Label className="text-xs font-medium mb-1.5 block" style={{ color: '#555' }}>
                  配置名称
                </Label>
                <Input
                  placeholder="输入配置名称（相同名称将覆盖已有）"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="h-9 text-sm"
                  autoFocus
                />
                {existing && (
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <RefreshCw size={11} style={{ color: '#F59E0B' }} />
                    <span className="text-xs" style={{ color: '#F59E0B' }}>
                      名称已存在，保存将覆盖原有配置内容
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* ── 新建模式：其他字段 ── */}
            {mode === 'new' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs mb-1.5 block" style={{ color: '#999' }}>配置类型</Label>
                    <div className="h-9 flex items-center px-3 rounded-md border text-sm" style={{ background: '#F5F5F5', color: '#666', borderColor: '#E8E8E8' }}>
                      {configType}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs mb-1.5 block" style={{ color: '#999' }}>厂商</Label>
                    <div className="h-9 flex items-center px-3 rounded-md border text-sm" style={{ background: '#F5F5F5', color: '#666', borderColor: '#E8E8E8' }}>
                      {vendor}
                    </div>
                  </div>
                </div>
                <div>
                  <Label className="text-xs font-medium mb-1.5 block" style={{ color: '#555' }}>
                    备注（可选）
                  </Label>
                  <Input
                    placeholder="添加备注说明..."
                    value={remark}
                    onChange={e => setRemark(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
              </>
            )}

            {/* ── 配置预览（前5行）── */}
            <div>
              <Label className="text-xs mb-1.5 block" style={{ color: '#999' }}>
                {mode === 'append' ? '即将追加的内容（前5行）' : '配置预览（前5行）'}
              </Label>
              <pre className="text-xs p-3 rounded-lg font-mono leading-relaxed" style={{ background: '#0D1117', color: '#3FB950', maxHeight: 90, overflow: 'auto', fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>
                {content.split('\n').slice(0, 5).join('\n')}
                {content.split('\n').length > 5 ? '\n...' : ''}
              </pre>
            </div>
          </div>
        )}

        {!result && (
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => handleOpenChange(false)}>
              取消
            </Button>
            <Button
              size="sm"
              disabled={
                mode === 'new' ? !name.trim() :
                mode === 'append' ? !targetId : false
              }
              onClick={handleSave}
              style={{ background: 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', border: 'none' }}
            >
              {btnLabel}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
