import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import { useDeviceStore } from '@/store/deviceStore'
import { Checkbox } from '@/components/ui/checkbox'
import { Radio, Play, Loader2, CheckCircle2, XCircle, Clock } from 'lucide-react'

type PingStatus = 'idle' | 'pending' | 'success' | 'failed'

interface PingResult {
  ip: string
  name: string
  status: PingStatus
  latency?: number
  loss?: number
}

export default function BatchPingPage() {
  const { devices } = useDeviceStore()
  const [selectedDevices, setSelectedDevices] = useState<string[]>(devices.map(d => d.id))
  const [manualIps, setManualIps] = useState('')
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState<PingResult[]>([])
  const [progress, setProgress] = useState(0)

  const toggleDevice = (id: string) => {
    setSelectedDevices(prev => prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id])
  }

  const handleStart = () => {
    const targets: PingResult[] = [
      ...devices.filter(d => selectedDevices.includes(d.id)).map(d => ({
        ip: d.ip, name: d.name, status: 'pending' as PingStatus
      })),
      ...manualIps.split('\n').map(s => s.trim()).filter(Boolean).map(ip => ({
        ip, name: ip, status: 'pending' as PingStatus
      }))
    ]

    setResults(targets)
    setRunning(true)
    setProgress(0)

    let completed = 0
    targets.forEach((t, idx) => {
      const delay = idx * 400 + Math.random() * 200
      setTimeout(() => {
        const success = Math.random() > 0.2
        setResults(prev => prev.map(r => r.ip === t.ip ? {
          ...r,
          status: success ? 'success' : 'failed',
          latency: success ? Math.round(Math.random() * 50 + 1) : undefined,
          loss: success ? (Math.random() > 0.9 ? Math.round(Math.random() * 30) : 0) : 100,
        } : r))
        completed++
        setProgress(Math.round((completed / targets.length) * 100))
        if (completed === targets.length) setRunning(false)
      }, delay)
    })
  }

  const successCount = results.filter(r => r.status === 'success').length
  const failedCount = results.filter(r => r.status === 'failed').length

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">批量 Ping</h1>
        <p className="text-sm text-gray-500 mt-0.5">批量检测设备可达性</p>
      </div>

      <div className="flex gap-5 items-start">
        {/* 配置区 */}
        <div className="w-64 shrink-0 space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">从设备库选择</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {devices.map(d => (
                  <div key={d.id} className="flex items-center gap-2 cursor-pointer" onClick={() => toggleDevice(d.id)}>
                    <Checkbox checked={selectedDevices.includes(d.id)} onCheckedChange={() => toggleDevice(d.id)} />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium truncate">{d.name}</div>
                      <div className="text-xs text-gray-400 font-mono">{d.ip}</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">手动输入 IP</CardTitle></CardHeader>
            <CardContent>
              <Textarea
                value={manualIps}
                onChange={e => setManualIps(e.target.value)}
                placeholder="每行一个 IP 地址&#10;192.168.1.100&#10;192.168.1.101"
                rows={4}
                className="text-xs font-mono"
              />
            </CardContent>
          </Card>

          <Button className="w-full gap-2" disabled={running} onClick={handleStart}>
            {running ? <><Loader2 size={14} className="animate-spin" /> 检测中</> : <><Play size={14} /> 开始检测</>}
          </Button>
        </div>

        {/* 结果区 */}
        <div className="flex-1 space-y-4">
          {results.length > 0 && (
            <>
              <div className="flex items-center gap-4">
                {running && <Progress value={progress} className="flex-1 h-2" />}
                {!running && results.length > 0 && (
                  <div className="flex items-center gap-4 text-sm">
                    <span className="text-green-600 flex items-center gap-1"><CheckCircle2 size={14} /> {successCount} 可达</span>
                    <span className="text-red-500 flex items-center gap-1"><XCircle size={14} /> {failedCount} 不可达</span>
                  </div>
                )}
              </div>

              <Card>
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="text-left font-medium text-gray-500 px-4 py-2.5 text-xs">设备</th>
                        <th className="text-left font-medium text-gray-500 px-4 py-2.5 text-xs">IP</th>
                        <th className="text-left font-medium text-gray-500 px-4 py-2.5 text-xs">状态</th>
                        <th className="text-left font-medium text-gray-500 px-4 py-2.5 text-xs">延迟</th>
                        <th className="text-left font-medium text-gray-500 px-4 py-2.5 text-xs">丢包率</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((r, i) => (
                        <tr key={i} className="border-b hover:bg-gray-50">
                          <td className="px-4 py-2.5 text-xs font-medium text-gray-800">{r.name}</td>
                          <td className="px-4 py-2.5 text-xs font-mono text-gray-600">{r.ip}</td>
                          <td className="px-4 py-2.5">
                            {r.status === 'pending' ? (
                              <Loader2 size={13} className="animate-spin text-gray-400" />
                            ) : r.status === 'success' ? (
                              <Badge variant="outline" className="border-green-200 text-green-600 bg-green-50 text-xs">可达</Badge>
                            ) : (
                              <Badge variant="outline" className="border-red-200 text-red-600 bg-red-50 text-xs">不可达</Badge>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-xs">
                            {r.latency !== undefined ? (
                              <span className={r.latency > 30 ? 'text-yellow-600' : 'text-green-600'}>{r.latency} ms</span>
                            ) : '-'}
                          </td>
                          <td className="px-4 py-2.5 text-xs">
                            {r.loss !== undefined ? (
                              <span className={r.loss > 0 ? 'text-red-500' : 'text-green-600'}>{r.loss}%</span>
                            ) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </>
          )}

          {results.length === 0 && (
            <Card>
              <CardContent className="py-20 flex flex-col items-center gap-3 text-gray-400">
                <Radio size={40} className="opacity-20" />
                <p className="text-sm">选择设备后点击"开始检测"</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
