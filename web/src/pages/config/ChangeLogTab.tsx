/**
 * ChangeLogTab — 变更记录页面
 * 展示配置下发历史，含成功/失败状态、失败详情回现
 */
import { useState } from 'react'
import { useChangeLogStore, ChangeLog } from '@/store/changeLogStore'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  CheckCircle2, XCircle, AlertTriangle, Clock, Trash2, ChevronDown, ChevronRight,
  Inbox, Terminal,
} from 'lucide-react'

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch { return iso }
}

const STATUS_CONFIG = {
  running:  { label: '进行中', icon: <Clock size={12} />, bg: '#DBEAFE', color: '#1E40AF' },
  success:  { label: '全部成功', icon: <CheckCircle2 size={12} />, bg: '#D1FAE5', color: '#065F46' },
  partial:  { label: '部分成功', icon: <AlertTriangle size={12} />, bg: '#FEF3C7', color: '#92400E' },
  failed:   { label: '全部失败', icon: <XCircle size={12} />, bg: '#FEE2E2', color: '#991B1B' },
}

export default function ChangeLogTab() {
  const { logs, removeLog, clearAll } = useChangeLogStore()
  const [viewLog, setViewLog] = useState<ChangeLog | null>(null)
  const [expandedDevices, setExpandedDevices] = useState<Set<string>>(new Set())
  const [confirmClear, setConfirmClear] = useState(false)

  const toggleDevice = (id: string) => {
    setExpandedDevices(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  return (
    <div className="flex-1 flex flex-col gap-3 min-h-0">
      {/* 工具栏 */}
      <div className="flex items-center justify-between">
        <span className="text-sm" style={{ color: '#888' }}>共 {logs.length} 条变更记录</span>
        {logs.length > 0 && (
          <Button
            size="sm" variant="outline"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setConfirmClear(true)}
            style={{ borderColor: '#FCA5A5', color: '#EF4444' }}
          >
            <Trash2 size={13} />清空记录
          </Button>
        )}
      </div>

      {/* 列表 */}
      {logs.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center" style={{ color: '#CCC' }}>
          <Inbox size={48} className="mb-3 opacity-30" />
          <p className="text-sm">暂无变更记录，请在「配置下发」中执行下发操作</p>
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden" style={{ borderColor: '#F0F0F0' }}>
          {/* 表头 */}
          <div className="grid grid-cols-[60px_180px_200px_150px_100px_180px_80px_100px] text-xs font-semibold px-4 py-3"
            style={{ background: '#FAFAFA', color: '#888', borderBottom: '1px solid #F0F0F0' }}>
            <div>序号</div>
            <div>时间</div>
            <div>设备</div>
            <div>配置类型</div>
            <div>操作人</div>
            <div>配置名称</div>
            <div>状态</div>
            <div>操作</div>
          </div>

          <div className="divide-y" style={{ background: 'white' }}>
            {logs.map((log, idx) => {
              const sc = STATUS_CONFIG[log.status]
              const deviceSummary = log.results.length === 1
                ? log.results[0].deviceIp
                : `${log.results.length} 台设备`
              return (
                <div key={log.id} className="grid grid-cols-[60px_180px_200px_150px_100px_180px_80px_100px] px-4 py-3 items-center hover:bg-gray-50">
                  <div className="text-xs" style={{ color: '#888' }}>log-{idx + 1}</div>
                  <div className="text-xs" style={{ color: '#555' }}>{formatDate(log.createdAt)}</div>
                  <div className="text-xs truncate" style={{ color: '#444' }}>{deviceSummary}</div>
                  <div className="text-xs truncate" style={{ color: '#666' }}>{log.configType}</div>
                  <div className="text-xs" style={{ color: '#666' }}>{log.operator}</div>
                  <div className="text-xs truncate font-medium" style={{ color: '#1A1A1A' }}>{log.configName}</div>
                  <div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs"
                      style={{ background: sc.bg, color: sc.color }}>
                      {sc.icon}{sc.label}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setViewLog(log)}
                      className="px-2 py-1 rounded text-xs"
                      style={{ background: '#EFF6FF', color: '#3B82F6' }}
                    >
                      详情
                    </button>
                    <button
                      onClick={() => removeLog(log.id)}
                      className="px-2 py-1 rounded text-xs"
                      style={{ background: '#FEF2F2', color: '#EF4444' }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 详情对话框 */}
      <Dialog open={!!viewLog} onOpenChange={v => !v && setViewLog(null)}>
        <DialogContent style={{ maxWidth: 680 }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Terminal size={16} />
              变更详情 — {viewLog?.configName}
            </DialogTitle>
          </DialogHeader>
          {viewLog && (
            <div className="space-y-3">
              {/* 基本信息 */}
              <div className="grid grid-cols-3 gap-3 text-xs p-3 rounded-lg" style={{ background: '#F8FAFC' }}>
                <div><span style={{ color: '#888' }}>配置名称：</span><strong>{viewLog.configName}</strong></div>
                <div><span style={{ color: '#888' }}>配置类型：</span><strong>{viewLog.configType}</strong></div>
                <div><span style={{ color: '#888' }}>操作人：</span><strong>{viewLog.operator}</strong></div>
                <div><span style={{ color: '#888' }}>开始时间：</span><strong>{formatDate(viewLog.createdAt)}</strong></div>
                <div><span style={{ color: '#888' }}>完成时间：</span><strong>{viewLog.finishedAt ? formatDate(viewLog.finishedAt) : '—'}</strong></div>
                <div>
                  <span style={{ color: '#888' }}>汇总：</span>
                  <strong className="text-green-600">成功 {viewLog.successCount}</strong>
                  <span> / </span>
                  <strong className="text-red-500">失败 {viewLog.failedCount}</strong>
                </div>
              </div>

              {/* 设备结果列表 */}
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {viewLog.results.map(res => {
                  const isExpanded = expandedDevices.has(res.deviceId)
                  const hasFailed = res.status === 'failed'
                  return (
                    <div key={res.deviceId} className="rounded-lg border overflow-hidden" style={{ borderColor: hasFailed ? '#FECACA' : '#E5E7EB' }}>
                      <button
                        onClick={() => toggleDevice(res.deviceId)}
                        className="w-full flex items-center justify-between px-3 py-2.5 text-xs"
                        style={{ background: hasFailed ? '#FFF5F5' : '#F9FAFB' }}
                      >
                        <div className="flex items-center gap-2">
                          {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                          <strong>{res.deviceName}</strong>
                          <span style={{ color: '#888' }}>{res.deviceIp}</span>
                        </div>
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full"
                          style={{
                            background: res.status === 'success' ? '#D1FAE5' : res.status === 'failed' ? '#FEE2E2' : '#DBEAFE',
                            color: res.status === 'success' ? '#065F46' : res.status === 'failed' ? '#991B1B' : '#1E40AF',
                          }}>
                          {res.status === 'success' ? <CheckCircle2 size={10} /> : res.status === 'failed' ? <XCircle size={10} /> : <Clock size={10} />}
                          {res.status === 'success' ? '成功' : res.status === 'failed' ? '失败' : res.status}
                        </span>
                      </button>

                      {isExpanded && (
                        <div>
                          {res.errorDetail && (
                            <div className="px-3 py-2 text-xs" style={{ background: '#FEF2F2', color: '#B91C1C' }}>
                              失败原因：{res.errorDetail}
                            </div>
                          )}
                          {res.log.length > 0 && (
                            <pre className="text-xs p-3 font-mono leading-relaxed overflow-x-auto" style={{ background: '#0D1117', color: '#3FB950', margin: 0, maxHeight: 180 }}>
                              {res.log.join('\n')}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button size="sm" onClick={() => setViewLog(null)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 清空确认 */}
      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent style={{ maxWidth: 360 }}>
          <DialogHeader><DialogTitle>确认清空</DialogTitle></DialogHeader>
          <p className="text-sm" style={{ color: '#666' }}>确定清空全部 {logs.length} 条变更记录？</p>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setConfirmClear(false)}>取消</Button>
            <Button size="sm" onClick={() => { clearAll(); setConfirmClear(false) }} style={{ background: '#EF4444', color: 'white', border: 'none' }}>清空</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
