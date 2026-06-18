// AI 配置生成 + 端口可视化配置 主页面
import { useEffect, useState, useCallback } from 'react'
import {
  Zap, Send, Copy, Download, CheckCircle2, XCircle, BookOpen,
  ExternalLink, Rocket, Lightbulb, Code2, AlertTriangle, Database,
  Sparkles, Server, ChevronDown,
} from 'lucide-react'
import Editor from '@monaco-editor/react'
import { h3cApi, type AiGenerateResult, type AiStatus } from '@/api/h3c'
import { useTargetStore } from '@/store/targetStore'
import { useDeviceStore, PORT_SPECS } from '@/store/deviceStore'
import { downloadFile } from '@/utils/compose'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import PortVisualization, { PortInfo, PortStatus } from './PortVisualization'
import PortConfigPanel from './PortConfigPanel'

const EXAMPLES = [
  '把 GigabitEthernet1/0/1 配置成 Trunk，允许 VLAN 10 和 20',
  '创建 VLAN 100、200、300',
  '把 GigabitEthernet1/0/2 配成 Access 口，加入 VLAN 100',
  '配置 SSH 登录，禁用 Telnet，本地用户 admin 密码 Admin@123',
  '配置 VRRP，主备 VLAN 10 网关，虚拟 IP 192.168.10.254',
  '配置 SNMP v2c，community 为 public/private',
  '配置 NTP 服务器 192.168.1.100',
  '配置 DHCP 池 192.168.10.0/24，网关 .254，DNS 8.8.8.8',
]

// 根据型号生成初始端口列表
function generatePorts(model: string): PortInfo[] {
  const spec = PORT_SPECS[model]
  if (!spec) return []
  const ports: PortInfo[] = []

  for (let i = 1; i <= spec.ge; i++) {
    const status: PortStatus = i <= Math.floor(spec.ge * 0.6) ? 'up'
      : i <= Math.floor(spec.ge * 0.75) ? 'down' : 'shutdown'
    ports.push({
      id: `ge-${i}`,
      name: `GigabitEthernet1/0/${i}`,
      type: 'ge',
      status,
      vlan: status === 'up' ? (i % 3 === 0 ? 100 : i % 3 === 1 ? 200 : 1) : undefined,
      linkType: 'access',
      stp: true,
    })
  }

  for (let i = 1; i <= spec.sfp; i++) {
    ports.push({
      id: `sfp-${i}`,
      name: `GigabitEthernet1/0/${spec.ge + i}`,
      type: 'sfp',
      status: i <= 2 ? 'up' : 'down',
      linkType: 'trunk',
      stp: true,
    })
  }

  return ports
}

export default function AiConfigPage() {
  const target = useTargetStore((s) => s.target)
  const { devices } = useDeviceStore()

  // AI Tab 状态
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AiGenerateResult | null>(null)
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [copyDone, setCopyDone] = useState(false)

  // Port Tab 状态
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('')
  const [ports, setPorts] = useState<PortInfo[]>([])
  const [selectedPortId, setSelectedPortId] = useState<string | null>(null)
  const [configQueue, setConfigQueue] = useState<{ portName: string; cli: string }[]>([])

  useEffect(() => {
    h3cApi.aiStatus().then(setStatus).catch(() => undefined)
  }, [])

  // 当选择设备时，根据型号生成端口
  useEffect(() => {
    if (!selectedDeviceId) return
    const dev = devices.find(d => d.id === selectedDeviceId)
    if (dev?.model) {
      setPorts(generatePorts(dev.model))
      setSelectedPortId(null)
    }
  }, [selectedDeviceId])

  const onSubmit = async () => {
    if (!query.trim()) return
    if (!target) {
      alert('请先选择型号 / 版本')
      return
    }
    setLoading(true)
    setResult(null)
    try {
      const data = await h3cApi.aiGenerate({
        query: query.trim(),
        model: target.model,
        version: target.version,
      })
      setResult(data)
    } catch (e: any) {
      alert('生成失败：' + e.message)
    } finally {
      setLoading(false)
    }
  }

  const onCopy = async () => {
    if (!result) return
    await navigator.clipboard.writeText(result.script)
    setCopyDone(true)
    setTimeout(() => setCopyDone(false), 2000)
  }

  const handleApplyPort = (port: PortInfo, cli: string) => {
    setConfigQueue(prev => {
      const exists = prev.findIndex(q => q.portName === port.name)
      if (exists >= 0) {
        const updated = [...prev]
        updated[exists] = { portName: port.name, cli }
        return updated
      }
      return [...prev, { portName: port.name, cli }]
    })
    // 更新端口状态
    setPorts(prev => prev.map(p => p.id === port.id ? port : p))
  }

  const selectedPort = ports.find(p => p.id === selectedPortId) ?? null
  const selectedDevice = devices.find(d => d.id === selectedDeviceId)

  const passRate = result?.summary.pass_rate ?? 0
  const passColor = passRate >= 90 ? 'text-green-600' : passRate >= 60 ? 'text-yellow-600' : 'text-red-500'
  const passBarColor = passRate >= 90 ? 'bg-green-500' : passRate >= 60 ? 'bg-yellow-500' : 'bg-red-500'

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">配置生成</h1>
        <p className="text-sm text-gray-500 mt-0.5">AI 自动生成配置 · 端口可视化配置</p>
      </div>

      <Tabs defaultValue="ai" className="space-y-4">
        <TabsList>
          <TabsTrigger value="ai" className="gap-1.5">
            <Zap size={14} /> AI 配置生成
          </TabsTrigger>
          <TabsTrigger value="port" className="gap-1.5">
            <Server size={14} /> 端口可视化配置
          </TabsTrigger>
        </TabsList>

        {/* ===== AI 配置生成 Tab ===== */}
        <TabsContent value="ai">
          <div className="flex gap-4 items-start" style={{ minHeight: 'calc(100vh - 240px)' }}>
            {/* 左栏 */}
            <aside className="w-64 shrink-0 space-y-3">
              <Card className="shadow-sm">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Rocket size={14} className="text-blue-600" /> LLM 引擎
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 space-y-1.5">
                  {status?.available ? (
                    <Badge className="gap-1 bg-green-100 text-green-700 border-green-200 hover:bg-green-100">
                      <CheckCircle2 size={11} /> {status.model}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="gap-1 border-yellow-300 text-yellow-700">
                      <AlertTriangle size={11} /> Mock 模式
                    </Badge>
                  )}
                  <p className="text-xs text-gray-400 leading-relaxed">
                    {status?.available ? '使用真实 LLM 生成' : '基于规则模板演示，配置 OPENAI_API_KEY 启用 LLM'}
                  </p>
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Lightbulb size={14} className="text-yellow-500" /> 示例
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-2 pb-3 pt-0 space-y-0.5">
                  {EXAMPLES.map((e, i) => (
                    <button
                      key={i}
                      className="w-full text-left text-xs rounded-md px-3 py-2 text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors leading-relaxed"
                      onClick={() => setQuery(e)}
                    >
                      {e}
                    </button>
                  ))}
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardContent className="px-4 py-3 space-y-0.5">
                  <p className="text-xs text-gray-400">当前目标</p>
                  <p className="text-sm font-semibold text-gray-800">
                    {target ? `${target.model} · ${target.version}` : '未选择'}
                  </p>
                </CardContent>
              </Card>
            </aside>

            {/* 主区域 */}
            <div className="flex-1 min-w-0 space-y-4">
              <Card className="shadow-sm">
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 mb-1">
                    <Zap size={18} className="text-blue-600 fill-blue-600" />
                    <h2 className="text-base font-semibold">一句话生成 H3C 配置</h2>
                  </div>
                  <p className="text-xs text-gray-400 mb-3">
                    用自然语言描述需求，系统基于 H3C Comware V7 文档自动生成准确配置
                  </p>
                  <div className="flex gap-2 items-end">
                    <Textarea
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="例：把 GigabitEthernet1/0/1 配置成 Trunk，允许 VLAN 10 和 20"
                      className="resize-none text-sm flex-1"
                      rows={2}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          onSubmit()
                        }
                      }}
                    />
                    <Button
                      onClick={onSubmit}
                      disabled={loading || !query.trim()}
                      className="h-[72px] px-5 gap-1.5 shrink-0"
                    >
                      {loading ? (
                        <span className="flex items-center gap-1.5">
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          生成中
                        </span>
                      ) : (
                        <><Send size={16} /> 生成</>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {!result && !loading && (
                <Card className="shadow-sm">
                  <CardContent className="py-16 flex flex-col items-center gap-3 text-gray-400">
                    <Sparkles size={40} className="opacity-20" />
                    <p className="text-sm">输入需求或点击左侧示例，开始生成配置</p>
                  </CardContent>
                </Card>
              )}

              {loading && (
                <Card className="shadow-sm">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                      <span className="text-sm text-gray-400">正在生成配置...</span>
                    </div>
                    {[40, 70, 55].map((w, i) => (
                      <div key={i} className="h-3 bg-gray-100 rounded animate-pulse" style={{ width: `${w}%` }} />
                    ))}
                  </CardContent>
                </Card>
              )}

              {result && (
                <Card className="shadow-sm">
                  <CardHeader className="pb-3 pt-4 px-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Code2 size={15} className="text-gray-400" />
                        <CardTitle className="text-sm font-semibold">生成结果</CardTitle>
                        <Badge variant="outline" className="text-xs">
                          {result.summary.llm_mode === 'openai' ? 'LLM' : 'Mock'}
                        </Badge>
                        {(result as any).s5570_knowledge_used && (
                          <Badge variant="outline" className="text-xs gap-1 border-blue-300 text-blue-600">
                            <Database size={10} /> S5570 知识库
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="outline" className="text-xs h-7 px-2.5 gap-1" onClick={onCopy}>
                          {copyDone ? <CheckCircle2 size={13} className="text-green-500" /> : <Copy size={13} />}
                          {copyDone ? '已复制' : '复制'}
                        </Button>
                        <Button
                          size="sm"
                          className="text-xs h-7 px-2.5 gap-1"
                          onClick={() => downloadFile('h3c-ai-generated.cfg', result.script)}
                        >
                          <Download size={13} /> 下载
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="px-5 pb-5 space-y-4">
                    {/* 通过率 */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className={`h-full ${passBarColor} transition-all`} style={{ width: `${passRate}%` }} />
                      </div>
                      <span className={`text-sm font-semibold ${passColor}`}>{passRate}% 通过</span>
                    </div>

                    {/* 命令状态 */}
                    {result.checks && result.checks.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {result.checks.map((check, i) => (
                          <Badge
                            key={i}
                            variant="outline"
                            className={cn(
                              'text-xs gap-1 font-mono',
                              check.ok
                                ? 'border-green-200 text-green-700'
                                : 'border-red-200 text-red-600'
                            )}
                          >
                            {check.ok ? <CheckCircle2 size={10} /> : <XCircle size={10} />}
                            {check.line}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {/* Monaco Editor */}
                    <div className="rounded-lg overflow-hidden border">
                      <Editor
                        height={Math.max(120, result.script.split('\n').length * 20)}
                        language="shell"
                        value={result.script}
                        theme="vs-dark"
                        options={{
                          readOnly: true,
                          minimap: { enabled: false },
                          fontSize: 13,
                          lineNumbers: 'on',
                          scrollBeyondLastLine: false,
                          padding: { top: 12, bottom: 12 },
                        }}
                      />
                    </div>

                    {/* 解释 */}
                    {result.retrieved && result.retrieved.length > 0 && (
                      <div className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 leading-relaxed">
                        <p className="text-xs font-medium text-gray-500 mb-1">引用文档</p>
                        {result.retrieved.slice(0, 3).map((r, i) => (
                          <div key={i} className="text-xs text-gray-600 truncate">{r.command_name}</div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* 右栏：引用文档 */}
            {result?.retrieved && result.retrieved.length > 0 && (
              <aside className="w-60 shrink-0 space-y-2">
                <div className="text-xs font-semibold text-gray-500 flex items-center gap-1.5 px-1">
                  <BookOpen size={12} /> 引用命令
                </div>
                {result.retrieved.slice(0, 5).map((ref, i) => (
                  <Card key={i} className="shadow-sm">
                    <CardContent className="p-3 space-y-1">
                      <div className="text-xs font-medium text-gray-800 leading-tight">{ref.command_name}</div>
                      <div className="text-xs text-gray-400 font-mono line-clamp-2">{ref.command_template}</div>
                    </CardContent>
                  </Card>
                ))}
              </aside>
            )}
          </div>
        </TabsContent>

        {/* ===== 端口可视化配置 Tab ===== */}
        <TabsContent value="port">
          <div className="space-y-4">
            {/* 选择设备 */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 flex-1 max-w-xs">
                    <Label className="text-sm shrink-0">选择设备</Label>
                    <Select value={selectedDeviceId} onValueChange={setSelectedDeviceId}>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="选择设备查看端口" />
                      </SelectTrigger>
                      <SelectContent>
                        {devices.map(d => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name} · {d.model}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {selectedDevice && (
                    <div className="text-sm text-gray-500">
                      <span className="font-medium text-gray-700">{selectedDevice.model}</span>
                      {' · '}
                      {ports.length} 个端口
                      {' · '}
                      {ports.filter(p => p.status === 'up').length} Up
                      {' / '}
                      {ports.filter(p => p.status === 'down').length} Down
                      {' / '}
                      {ports.filter(p => p.status === 'shutdown').length} Shutdown
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {!selectedDeviceId ? (
              <Card>
                <CardContent className="py-16 flex flex-col items-center gap-3 text-gray-400">
                  <Server size={40} className="opacity-20" />
                  <p className="text-sm">请先选择设备以查看端口</p>
                </CardContent>
              </Card>
            ) : (
              <div className="flex gap-4 items-start">
                {/* 端口可视化 */}
                <div className="flex-1 min-w-0">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">端口图</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <PortVisualization
                        model={selectedDevice?.model ?? ''}
                        ports={ports}
                        selectedPort={selectedPortId}
                        onSelectPort={setSelectedPortId}
                      />
                    </CardContent>
                  </Card>

                  {/* 配置队列 */}
                  {configQueue.length > 0 && (
                    <Card className="mt-4">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm">配置队列 ({configQueue.length})</CardTitle>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1"
                              onClick={() => {
                                const all = configQueue.map(q => q.cli).join('\n')
                                navigator.clipboard.writeText(all)
                              }}
                            >
                              <Copy size={12} /> 复制全部
                            </Button>
                            <Button
                              size="sm"
                              className="h-7 text-xs gap-1"
                              onClick={() => {
                                const all = configQueue.map(q => q.cli).join('\n')
                                downloadFile('port-config.cfg', all)
                              }}
                            >
                              <Download size={12} /> 导出
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <pre className="bg-gray-900 text-green-400 text-xs p-4 rounded-lg font-mono leading-relaxed overflow-auto max-h-64">
                          {configQueue.map(q => q.cli).join('\n')}
                        </pre>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* 端口配置面板 */}
                <div className="w-72 shrink-0">
                  <Card className="h-full min-h-96">
                    <PortConfigPanel
                      port={selectedPort}
                      onApply={handleApplyPort}
                      onClose={() => setSelectedPortId(null)}
                    />
                  </Card>
                </div>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
