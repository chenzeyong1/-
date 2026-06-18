import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useDeviceStore } from '@/store/deviceStore'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CheckCircle2, XCircle, AlertTriangle, Play, FileText, Loader2 } from 'lucide-react'
import { Progress } from '@/components/ui/progress'

type InspectStatus = 'pass' | 'warn' | 'fail'

interface InspectItem {
  id: string
  rule: string
  category: string
  status: InspectStatus
  actual: string
  expected: string
  desc: string
}

const MOCK_RESULTS: InspectItem[] = [
  { id: '1', rule: 'SSH 启用', category: '安全', status: 'pass', actual: 'ssh server enable', expected: 'ssh server enable', desc: 'SSH 服务已开启' },
  { id: '2', rule: 'Telnet 禁用', category: '安全', status: 'fail', actual: 'telnet server enable', expected: 'undo telnet server enable', desc: 'Telnet 未禁用，存在安全风险' },
  { id: '3', rule: 'VLAN 1 无设备', category: 'VLAN', status: 'warn', actual: '3 个端口在 VLAN 1', expected: '0 个端口在 VLAN 1', desc: '建议将端口迁离默认 VLAN 1' },
  { id: '4', rule: 'STP 全局开启', category: 'STP', status: 'pass', actual: 'stp global enable', expected: 'stp global enable', desc: 'STP 已全局启用' },
  { id: '5', rule: 'NTP 服务器配置', category: '系统', status: 'warn', actual: '未配置 NTP', expected: 'ntp-service unicast-server xxx', desc: '建议配置 NTP 服务器同步时间' },
  { id: '6', rule: 'SNMP 社区字符串', category: '安全', status: 'fail', actual: 'snmp-agent community public', expected: '非 public/private', desc: '使用了弱 SNMP community 字符串' },
]

const STATUS_CONFIG = {
  pass: { label: '通过', icon: <CheckCircle2 size={14} />, color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-200' },
  warn: { label: '警告', icon: <AlertTriangle size={14} />, color: 'text-yellow-600', bg: 'bg-yellow-50', border: 'border-yellow-200' },
  fail: { label: '失败', icon: <XCircle size={14} />, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200' },
}

export default function InspectPage() {
  const { devices } = useDeviceStore()
  const [selectedDevice, setSelectedDevice] = useState('')
  const [scanning, setScanning] = useState(false)
  const [results, setResults] = useState<InspectItem[]>([])
  const [progress, setProgress] = useState(0)

  const handleInspect = () => {
    if (!selectedDevice) return
    setScanning(true)
    setResults([])
    setProgress(0)

    let p = 0
    const timer = setInterval(() => {
      p += Math.random() * 20 + 10
      if (p >= 100) {
        p = 100
        clearInterval(timer)
        setScanning(false)
        setResults(MOCK_RESULTS)
      }
      setProgress(Math.min(100, p))
    }, 250)
  }

  const passCount = results.filter(r => r.status === 'pass').length
  const warnCount = results.filter(r => r.status === 'warn').length
  const failCount = results.filter(r => r.status === 'fail').length

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">配置巡检</h1>
        <p className="text-sm text-gray-500 mt-0.5">对比基线规则，自动发现配置问题</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <Select value={selectedDevice} onValueChange={setSelectedDevice}>
              <SelectTrigger className="w-64 h-9"><SelectValue placeholder="选择设备" /></SelectTrigger>
              <SelectContent>
                {devices.map(d => <SelectItem key={d.id} value={d.id}>{d.name} · {d.ip}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button className="h-9 gap-1.5" disabled={!selectedDevice || scanning} onClick={handleInspect}>
              {scanning ? <><Loader2 size={14} className="animate-spin" /> 巡检中</> : <><Play size={14} /> 开始巡检</>}
            </Button>
            {scanning && <Progress value={progress} className="flex-1 h-2" />}
          </div>
        </CardContent>
      </Card>

      {results.length > 0 && (
        <>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-sm text-green-600"><CheckCircle2 size={15} /> {passCount} 通过</div>
            <div className="flex items-center gap-1.5 text-sm text-yellow-600"><AlertTriangle size={15} /> {warnCount} 警告</div>
            <div className="flex items-center gap-1.5 text-sm text-red-600"><XCircle size={15} /> {failCount} 失败</div>
          </div>

          <div className="space-y-3">
            {results.map(item => {
              const sc = STATUS_CONFIG[item.status]
              return (
                <Card key={item.id} className={`border ${sc.border}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 ${sc.color}`}>{sc.icon}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-gray-800 text-sm">{item.rule}</span>
                          <Badge variant="secondary" className="text-xs">{item.category}</Badge>
                          <Badge variant="outline" className={`text-xs ${sc.color} ${sc.border} ${sc.bg}`}>{sc.label}</Badge>
                        </div>
                        <p className="text-xs text-gray-500 mb-2">{item.desc}</p>
                        {item.status !== 'pass' && (
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-gray-400">当前：</span>
                              <code className="ml-1 bg-red-50 text-red-700 px-1.5 py-0.5 rounded font-mono">{item.actual}</code>
                            </div>
                            <div>
                              <span className="text-gray-400">期望：</span>
                              <code className="ml-1 bg-green-50 text-green-700 px-1.5 py-0.5 rounded font-mono">{item.expected}</code>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </>
      )}

      {!scanning && results.length === 0 && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center gap-3 text-gray-400">
            <FileText size={40} className="opacity-20" />
            <p className="text-sm">选择设备后开始巡检</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
