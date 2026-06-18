/**
 * ConfigDeployTab — 配置下发页面
 * 从设备信息模块获取设备列表，选中配置后批量下发，含实时日志
 */
import { useState, useRef, useEffect } from 'react'
import { useDeviceStore, Device } from '@/store/deviceStore'
import { useConfigListStore, ConfigItem } from '@/store/configListStore'
import { useChangeLogStore, DeviceDeployResult } from '@/store/changeLogStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  CheckSquare, Square, Terminal, Play, Eye, Wifi, WifiOff,
  Search, Filter, ClipboardList,
} from 'lucide-react'

// ─── 模拟下发延迟 ─────────────────────────────────────────────────────────────
async function simulateDeploy(
  device: Device,
  config: ConfigItem,
  onLog: (line: string) => void,
): Promise<{ success: boolean; error?: string }> {
  const delay = (ms: number) => new Promise(r => setTimeout(r, ms))

  onLog(`[${new Date().toLocaleTimeString()}] 连接到 ${device.ip}:${device.sshPort}...`)
  await delay(400 + Math.random() * 600)

  if (device.status === 'offline') {
    onLog(`[${new Date().toLocaleTimeString()}] 连接失败：设备离线`)
    return { success: false, error: `设备 ${device.ip} 当前状态为离线，无法建立 SSH 连接` }
  }

  onLog(`[${new Date().toLocaleTimeString()}] SSH 握手成功（用户: ${device.username}）`)
  await delay(200 + Math.random() * 300)
  onLog(`[${new Date().toLocaleTimeString()}] 进入 system-view...`)
  await delay(150)

  const lines = config.content.split('\n').filter(l => l.trim())
  for (const line of lines.slice(0, Math.min(lines.length, 8))) {
    onLog(`[${new Date().toLocaleTimeString()}] > ${line}`)
    await delay(80 + Math.random() * 120)
  }
  if (lines.length > 8) {
    onLog(`[${new Date().toLocaleTimeString()}] ... (共 ${lines.length} 行命令)`)
  }

  await delay(200)
  // 模拟 10% 失败率（online 设备）
  const failed = Math.random() < 0.1
  if (failed) {
    onLog(`[${new Date().toLocaleTimeString()}] 错误：配置下发失败，设备返回错误码`)
    return { success: false, error: 'Device returned error: configuration syntax error on line 5' }
  }
  onLog(`[${new Date().toLocaleTimeString()}] 配置下发成功，保存配置...`)
  await delay(100)
  onLog(`[${new Date().toLocaleTimeString()}] 完成`)
  return { success: true }
}

export default function ConfigDeployTab() {
  const { devices } = useDeviceStore()
  const { items: configItems } = useConfigListStore()
  const { addLog, updateDeviceResult } = useChangeLogStore()

  // 筛选
  const [vendorFilter, setVendorFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('')
  const [searchFilter, setSearchFilter] = useState('')
  const [selectedDevices, setSelectedDevices] = useState<Set<string>>(new Set())

  // 配置选择
  const [showConfigPicker, setShowConfigPicker] = useState(false)
  const [selectedConfig, setSelectedConfig] = useState<ConfigItem | null>(null)

  // 下发进度
  const [isDeploying, setIsDeploying] = useState(false)
  const [deployResults, setDeployResults] = useState<Record<string, DeviceDeployResult>>({})
  const [showRealtime, setShowRealtime] = useState(false)
  const logEndRef = useRef<HTMLDivElement>(null)

  const allVendors = [...new Set(devices.map(d => d.vendor))]
  const allTags = [...new Set(devices.flatMap(d => d.tags))]

  const filteredDevices = devices.filter(d => {
    const matchVendor = vendorFilter === 'all' || d.vendor === vendorFilter
    const matchTag = !tagFilter || d.tags.includes(tagFilter)
    const matchSearch = !searchFilter || d.name.toLowerCase().includes(searchFilter.toLowerCase()) || d.ip.includes(searchFilter)
    return matchVendor && matchTag && matchSearch
  })

  useEffect(() => {
    if (showRealtime) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [deployResults, showRealtime])

  const toggleDevice = (id: string) => {
    setSelectedDevices(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (selectedDevices.size === filteredDevices.length) {
      setSelectedDevices(new Set())
    } else {
      setSelectedDevices(new Set(filteredDevices.map(d => d.id)))
    }
  }

  const handleDeploy = async () => {
    if (!selectedConfig || selectedDevices.size === 0) return

    const targetDevices = devices.filter(d => selectedDevices.has(d.id))
    setIsDeploying(true)
    setShowRealtime(true)

    // 初始化结果
    const initResults: Record<string, DeviceDeployResult> = {}
    targetDevices.forEach(d => {
      initResults[d.id] = {
        deviceId: d.id, deviceName: d.name, deviceIp: d.ip,
        status: 'pending', log: [],
      }
    })
    setDeployResults(initResults)

    // 创建变更记录
    const logId = addLog({
      configId: selectedConfig.id,
      configName: selectedConfig.name,
      configType: selectedConfig.configType,
      operator: 'admin',
      results: targetDevices.map(d => initResults[d.id]),
      totalCount: targetDevices.length,
      successCount: 0,
      failedCount: 0,
      status: 'running',
    })

    // 并行下发
    const promises = targetDevices.map(async (device) => {
      // 标记运行中
      setDeployResults(prev => ({
        ...prev,
        [device.id]: { ...prev[device.id], status: 'running', startedAt: new Date().toISOString() },
      }))
      updateDeviceResult(logId, device.id, { status: 'running', startedAt: new Date().toISOString() })

      const appendLog = (line: string) => {
        setDeployResults(prev => ({
          ...prev,
          [device.id]: { ...prev[device.id], log: [...(prev[device.id]?.log ?? []), line] },
        }))
        updateDeviceResult(logId, device.id, { log: [] }) // will be overwritten by state
      }

      const result = await simulateDeploy(device, selectedConfig, appendLog)
      const finalStatus = result.success ? 'success' : 'failed'
      const finishedAt = new Date().toISOString()

      setDeployResults(prev => ({
        ...prev,
        [device.id]: { ...prev[device.id], status: finalStatus, errorDetail: result.error, finishedAt },
      }))
      updateDeviceResult(logId, device.id, { status: finalStatus, errorDetail: result.error, finishedAt })
    })

    await Promise.all(promises)
    setIsDeploying(false)
  }

  const allLogs = Object.values(deployResults).flatMap(r =>
    r.log.map(l => ({ deviceName: r.deviceName, deviceIp: r.deviceIp, line: l, status: r.status }))
  )

  return (
    <div className="flex-1 flex flex-col gap-4 min-h-0">
      {/* 顶部操作栏 */}
      <div className="flex items-center gap-3 flex-wrap">
        <Button
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => setShowConfigPicker(true)}
          style={{ background: selectedConfig ? '#0D1117' : 'linear-gradient(135deg,#FF3141,#FF6B35)', color: 'white', border: 'none' }}
        >
          <ClipboardList size={13} />
          {selectedConfig ? `已选配置：${selectedConfig.name}` : '选择配置'}
        </Button>

        {selectedConfig && (
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => {}}
            variant="outline"
            style={{ borderColor: '#3FB950', color: '#3FB950' }}
          >
            <Eye size={13} />查看选中配置
          </Button>
        )}

        <Button
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={handleDeploy}
          disabled={!selectedConfig || selectedDevices.size === 0 || isDeploying}
          style={{
            background: selectedConfig && selectedDevices.size > 0 && !isDeploying
              ? 'linear-gradient(135deg,#10B981,#059669)' : '#E5E7EB',
            color: selectedConfig && selectedDevices.size > 0 && !isDeploying ? 'white' : '#9CA3AF',
            border: 'none',
          }}
        >
          <Play size={13} />
          {isDeploying ? '下发中...' : `批量下发${selectedDevices.size > 0 ? ` (${selectedDevices.size}台)` : ''}`}
        </Button>

        {Object.keys(deployResults).length > 0 && (
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setShowRealtime(true)}
          >
            <Terminal size={13} />实时日志
          </Button>
        )}
      </div>

      {/* 筛选栏 */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: '#CCC' }} />
          <Input
            placeholder="搜索设备..."
            value={searchFilter}
            onChange={e => setSearchFilter(e.target.value)}
            className="h-8 pl-8 text-xs w-48"
          />
        </div>
        <Select value={vendorFilter} onValueChange={setVendorFilter}>
          <SelectTrigger className="h-8 text-xs w-32">
            <Filter size={12} className="mr-1" />
            <SelectValue placeholder="厂商" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部厂商</SelectItem>
            {allVendors.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={tagFilter || 'all'} onValueChange={v => setTagFilter(v === 'all' ? '' : v)}>
          <SelectTrigger className="h-8 text-xs w-36">
            <SelectValue placeholder="位置/标签" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部位置</SelectItem>
            {allTags.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="text-xs ml-2" style={{ color: '#888' }}>
          共 {filteredDevices.length} 台设备
          {selectedDevices.size > 0 && `，已选 ${selectedDevices.size} 台`}
        </span>
      </div>

      {/* 设备列表 */}
      <div className="rounded-xl border overflow-hidden flex-1 min-h-0 overflow-y-auto" style={{ borderColor: '#F0F0F0' }}>
        <div className="grid grid-cols-[40px_50px_120px_120px_120px_1fr_120px_80px_80px_100px] text-xs font-semibold px-4 py-3"
          style={{ background: '#FAFAFA', color: '#888', borderBottom: '1px solid #F0F0F0' }}>
          <div className="flex items-center justify-center cursor-pointer" onClick={toggleAll}>
            {selectedDevices.size === filteredDevices.length && filteredDevices.length > 0
              ? <CheckSquare size={14} style={{ color: '#FF3141' }} />
              : <Square size={14} style={{ color: '#CCC' }} />}
          </div>
          <div>序号</div>
          <div>厂商</div>
          <div>设备类型</div>
          <div>型号</div>
          <div>主机名</div>
          <div>IP 地址</div>
          <div>在线状态</div>
          <div>协议</div>
          <div>下发状态</div>
        </div>

        <div className="divide-y" style={{ background: 'white' }}>
          {filteredDevices.map((d, idx) => {
            const res = deployResults[d.id]
            const isOnline = d.status === 'online'
            return (
              <div
                key={d.id}
                className="grid grid-cols-[40px_50px_120px_120px_120px_1fr_120px_80px_80px_100px] px-4 py-3 items-center hover:bg-gray-50 transition-colors"
                style={{ background: selectedDevices.has(d.id) ? '#FFF5F5' : 'white' }}
              >
                <div className="flex justify-center cursor-pointer" onClick={() => toggleDevice(d.id)}>
                  {selectedDevices.has(d.id)
                    ? <CheckSquare size={14} style={{ color: '#FF3141' }} />
                    : <Square size={14} style={{ color: '#CCC' }} />}
                </div>
                <div className="text-xs" style={{ color: '#888' }}>{idx + 1}</div>
                <div className="text-xs" style={{ color: '#444' }}>{d.vendor}</div>
                <div className="text-xs" style={{ color: '#444' }}>{'switch'}</div>
                <div className="text-xs truncate" style={{ color: '#444' }}>{d.model || '—'}</div>
                <div className="text-xs truncate font-medium" style={{ color: '#1A1A1A' }}>{d.name}</div>
                <div className="text-xs font-mono" style={{ color: '#444' }}>{d.ip}</div>
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs"
                    style={{
                      background: isOnline ? '#D1FAE5' : '#FEE2E2',
                      color: isOnline ? '#065F46' : '#991B1B',
                    }}>
                    {isOnline ? <Wifi size={10} /> : <WifiOff size={10} />}
                    {isOnline ? '在线' : '离线'}
                  </span>
                </div>
                <div className="text-xs" style={{ color: '#888' }}>ssh</div>
                <div>
                  {!res && <span className="text-xs" style={{ color: '#CCC' }}>未下发</span>}
                  {res?.status === 'pending' && <span className="text-xs" style={{ color: '#F59E0B' }}>等待中</span>}
                  {res?.status === 'running' && <span className="text-xs" style={{ color: '#3B82F6' }}>下发中...</span>}
                  {res?.status === 'success' && (
                    <span className="px-2 py-0.5 rounded text-xs" style={{ background: '#D1FAE5', color: '#065F46' }}>成功</span>
                  )}
                  {res?.status === 'failed' && (
                    <span className="px-2 py-0.5 rounded text-xs" style={{ background: '#FEE2E2', color: '#991B1B' }}>失败</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 配置选择对话框 */}
      <Dialog open={showConfigPicker} onOpenChange={setShowConfigPicker}>
        <DialogContent style={{ maxWidth: 560 }}>
          <DialogHeader>
            <DialogTitle>选择要下发的配置</DialogTitle>
          </DialogHeader>
          {configItems.length === 0 ? (
            <div className="py-8 text-center text-sm" style={{ color: '#CCC' }}>
              配置列表为空，请先在「配置生成」中生成并添加配置
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {configItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => { setSelectedConfig(item); setShowConfigPicker(false) }}
                  className="w-full text-left p-3 rounded-lg border transition-all hover:border-red-300"
                  style={{
                    borderColor: selectedConfig?.id === item.id ? '#FF3141' : '#F0F0F0',
                    background: selectedConfig?.id === item.id ? '#FFF5F5' : 'white',
                  }}
                >
                  <div className="flex items-start justify-between">
                    <div className="font-medium text-sm" style={{ color: '#1A1A1A' }}>{item.name}</div>
                    <div className="flex gap-1.5 ml-2 shrink-0">
                      <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: '#F5F5F5', color: '#666' }}>{item.configType}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: '#EFF6FF', color: '#3B82F6' }}>{item.vendor}</span>
                    </div>
                  </div>
                  {item.remark && <div className="text-xs mt-1" style={{ color: '#999' }}>{item.remark}</div>}
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 实时日志对话框 */}
      <Dialog open={showRealtime} onOpenChange={setShowRealtime}>
        <DialogContent style={{ maxWidth: 700 }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Terminal size={16} />
              实时下发日志
              {isDeploying && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: '#DBEAFE', color: '#1D4ED8' }}>下发中...</span>}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {/* 汇总状态 */}
            {Object.keys(deployResults).length > 0 && (
              <div className="flex gap-3 p-3 rounded-lg text-xs" style={{ background: '#F8FAFC' }}>
                {['pending','running','success','failed'].map(s => {
                  const count = Object.values(deployResults).filter(r => r.status === s).length
                  if (count === 0) return null
                  const colors: Record<string, [string, string]> = {
                    pending: ['#FEF3C7','#92400E'], running: ['#DBEAFE','#1E40AF'],
                    success: ['#D1FAE5','#065F46'], failed: ['#FEE2E2','#991B1B'],
                  }
                  const labels: Record<string, string> = { pending: '等待', running: '进行中', success: '成功', failed: '失败' }
                  return (
                    <span key={s} className="px-2 py-0.5 rounded-full" style={{ background: colors[s][0], color: colors[s][1] }}>
                      {labels[s]} {count}
                    </span>
                  )
                })}
              </div>
            )}
            {/* 日志流 */}
            <div className="rounded-lg p-3 font-mono text-xs overflow-y-auto" style={{ background: '#0D1117', color: '#3FB950', height: 320 }}>
              {Object.entries(deployResults).map(([devId, res]) => (
                <div key={devId} className="mb-3">
                  <div className="font-bold mb-1" style={{ color: '#E6EDF3' }}>
                    [{res.deviceName} / {res.deviceIp}]
                    {res.status === 'success' && <span className="ml-2 text-green-400">✓ 成功</span>}
                    {res.status === 'failed' && <span className="ml-2 text-red-400">✗ 失败</span>}
                    {res.status === 'running' && <span className="ml-2 text-blue-400">▶ 下发中</span>}
                  </div>
                  {res.log.map((l, i) => <div key={i} style={{ color: '#3FB950' }}>{l}</div>)}
                  {res.errorDetail && <div style={{ color: '#F87171' }}>错误详情: {res.errorDetail}</div>}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
