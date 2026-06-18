import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useDeviceStore } from '@/store/deviceStore'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import {
  Upload, CheckCircle2, Clock, AlertTriangle, Play, ChevronRight,
  FileText, Server, Loader2,
} from 'lucide-react'
import Editor from '@monaco-editor/react'

type DeployStatus = 'pending' | 'deploying' | 'success' | 'failed'

interface DeployTask {
  id: string
  name: string
  cli: string
  createdAt: string
  status: DeployStatus
  targets: string[]
  progress: number
}

const MOCK_TASKS: DeployTask[] = [
  {
    id: 't1', name: 'VLAN 配置 - 2026-06-15', status: 'pending', progress: 0,
    cli: 'vlan 100\n description User_VLAN\n#\nvlan 200\n description Server_VLAN\n#\ninterface GigabitEthernet1/0/1\n port link-type access\n port default vlan 100\n undo shutdown\n#',
    createdAt: '2026-06-15 14:20',
    targets: ['dev-001', 'dev-002'],
  },
  {
    id: 't2', name: 'SSH 安全配置', status: 'success', progress: 100,
    cli: 'ssh server enable\nundo telnet server enable\n#',
    createdAt: '2026-06-14 10:05',
    targets: ['dev-001'],
  },
]

const STATUS_CONFIG = {
  pending: { label: '待部署', color: 'border-yellow-200 text-yellow-600 bg-yellow-50' },
  deploying: { label: '部署中', color: 'border-blue-200 text-blue-600 bg-blue-50' },
  success: { label: '成功', color: 'border-green-200 text-green-600 bg-green-50' },
  failed: { label: '失败', color: 'border-red-200 text-red-600 bg-red-50' },
}

export default function DeployPage() {
  const { devices } = useDeviceStore()
  const [tasks, setTasks] = useState<DeployTask[]>(MOCK_TASKS)
  const [selectedTask, setSelectedTask] = useState<DeployTask | null>(tasks[0] ?? null)
  const [selectedDevices, setSelectedDevices] = useState<string[]>([])

  const handleDeploy = () => {
    if (!selectedTask) return
    setTasks(prev => prev.map(t => t.id === selectedTask.id ? { ...t, status: 'deploying', progress: 0 } : t))
    
    let p = 0
    const timer = setInterval(() => {
      p += Math.random() * 20 + 10
      if (p >= 100) {
        p = 100
        clearInterval(timer)
        setTasks(prev => prev.map(t => t.id === selectedTask.id ? { ...t, status: 'success', progress: 100 } : t))
      } else {
        setTasks(prev => prev.map(t => t.id === selectedTask.id ? { ...t, progress: Math.min(100, p) } : t))
      }
    }, 300)
  }

  const toggleDevice = (id: string) => {
    setSelectedDevices(prev => prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id])
  }

  const currentTask = tasks.find(t => t.id === selectedTask?.id) ?? selectedTask

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">配置部署</h1>
        <p className="text-sm text-gray-500 mt-0.5">审核配置，选择目标设备，一键下发</p>
      </div>

      <div className="flex gap-5 items-start">
        {/* 任务列表 */}
        <div className="w-56 shrink-0 space-y-2">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-1">配置任务</div>
          {tasks.map(t => {
            const sc = STATUS_CONFIG[t.status]
            return (
              <button
                key={t.id}
                onClick={() => setSelectedTask(t)}
                className={`w-full text-left px-3 py-3 rounded-lg border text-sm transition-colors ${
                  selectedTask?.id === t.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <div className="font-medium text-xs text-gray-800 truncate">{t.name}</div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Badge variant="outline" className={`text-[10px] ${sc.color}`}>{sc.label}</Badge>
                  <span className="text-[10px] text-gray-400">{t.createdAt.split(' ')[0]}</span>
                </div>
              </button>
            )
          })}
        </div>

        {/* 中：配置预览 */}
        {currentTask && (
          <div className="flex-1 min-w-0 space-y-3">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText size={15} className="text-gray-400" />
                    <CardTitle className="text-sm">{currentTask.name}</CardTitle>
                    <Badge variant="outline" className={`text-xs ${STATUS_CONFIG[currentTask.status].color}`}>
                      {STATUS_CONFIG[currentTask.status].label}
                    </Badge>
                  </div>
                  <span className="text-xs text-gray-400">{currentTask.createdAt}</span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg overflow-hidden border">
                  <Editor
                    height={200}
                    language="shell"
                    value={currentTask.cli}
                    theme="vs-dark"
                    options={{
                      readOnly: true,
                      minimap: { enabled: false },
                      fontSize: 12,
                      lineNumbers: 'on',
                      scrollBeyondLastLine: false,
                      padding: { top: 10, bottom: 10 },
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* 部署进度 */}
            {currentTask.status === 'deploying' && (
              <Card>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Loader2 size={14} className="animate-spin text-blue-500" />
                    正在下发配置...
                  </div>
                  <Progress value={currentTask.progress} className="h-2" />
                  <div className="text-xs text-gray-400">{Math.round(currentTask.progress)}%</div>
                </CardContent>
              </Card>
            )}

            {currentTask.status === 'success' && (
              <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 rounded-lg p-3 border border-green-200">
                <CheckCircle2 size={15} />
                配置已成功下发到 {currentTask.targets.length} 台设备
              </div>
            )}
          </div>
        )}

        {/* 右：设备选择 + 操作 */}
        <div className="w-60 shrink-0 space-y-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Server size={14} /> 选择目标设备
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {devices.map(d => (
                  <div
                    key={d.id}
                    className="flex items-center gap-2 cursor-pointer"
                    onClick={() => toggleDevice(d.id)}
                  >
                    <Checkbox
                      checked={selectedDevices.includes(d.id)}
                      onCheckedChange={() => toggleDevice(d.id)}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium truncate">{d.name}</div>
                      <div className="text-xs text-gray-400">{d.ip}</div>
                    </div>
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      d.status === 'online' ? 'bg-green-500' :
                      d.status === 'offline' ? 'bg-red-400' : 'bg-gray-300'
                    }`} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Button
            className="w-full gap-1.5"
            disabled={selectedDevices.length === 0 || currentTask?.status === 'deploying' || currentTask?.status === 'success'}
            onClick={handleDeploy}
          >
            {currentTask?.status === 'deploying' ? (
              <><Loader2 size={14} className="animate-spin" /> 部署中...</>
            ) : (
              <><Play size={14} /> 开始下发 ({selectedDevices.length})</>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
