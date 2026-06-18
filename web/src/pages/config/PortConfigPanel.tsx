import React, { useState, useEffect } from 'react'
import { PortInfo } from './PortVisualization'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Copy, CheckCheck, Zap, X } from 'lucide-react'

interface Props {
  port: PortInfo | null
  onApply: (port: PortInfo, cli: string) => void
  onClose: () => void
}

function generateCli(port: PortInfo): string {
  if (!port.name) return ''
  const lines: string[] = [
    `interface ${port.name}`,
  ]
  if (port.description) lines.push(` description ${port.description}`)
  if (port.linkType === 'access') {
    lines.push(` port link-type access`)
    if (port.vlan) lines.push(` port default vlan ${port.vlan}`)
  } else if (port.linkType === 'trunk') {
    lines.push(` port link-type trunk`)
    lines.push(` port trunk permit vlan all`)
    if (port.vlan) lines.push(` port trunk pvid vlan ${port.vlan}`)
  } else if (port.linkType === 'hybrid') {
    lines.push(` port link-type hybrid`)
    if (port.vlan) lines.push(` port hybrid pvid vlan ${port.vlan}`)
    lines.push(` port hybrid vlan ${port.vlan || 1} untagged`)
  }
  if (port.status === 'shutdown') {
    lines.push(` shutdown`)
  } else {
    lines.push(` undo shutdown`)
  }
  if (port.stp === false) lines.push(` stp disable`)
  lines.push(`#`)
  return lines.join('\n')
}

export default function PortConfigPanel({ port, onApply, onClose }: Props) {
  const [form, setForm] = useState<Partial<PortInfo>>({})
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (port) {
      setForm({
        vlan: port.vlan ?? 1,
        description: port.description ?? '',
        status: port.status === 'shutdown' ? 'shutdown' : 'up',
        linkType: port.linkType ?? 'access',
        stp: port.stp ?? true,
      })
    }
  }, [port?.id])

  if (!port) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3 p-8">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center">
          <Zap size={24} className="text-gray-300" />
        </div>
        <p className="text-sm text-center">点击端口图中的端口<br />查看并编辑配置</p>
      </div>
    )
  }

  const currentPort: PortInfo = { ...port, ...form }
  const cli = generateCli(currentPort)

  const handleCopy = () => {
    navigator.clipboard.writeText(cli)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleApply = () => {
    onApply(currentPort, cli)
  }

  return (
    <div className="flex flex-col h-full">
      {/* 标题 */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <div>
          <div className="text-sm font-semibold text-gray-800">{port.name}</div>
          <div className="text-xs text-gray-400">{port.type.toUpperCase()} 端口</div>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* 配置表单 */}
        <div className="p-4 space-y-4">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">端口配置</h4>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">VLAN ID</Label>
              <Input
                type="number"
                min={1} max={4094}
                value={form.vlan ?? 1}
                onChange={e => setForm(f => ({ ...f, vlan: Number(e.target.value) }))}
                className="h-8 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">端口描述</Label>
              <Input
                value={form.description ?? ''}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="如：连接 PC-01"
                className="h-8 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">链路类型</Label>
              <Select
                value={form.linkType ?? 'access'}
                onValueChange={v => setForm(f => ({ ...f, linkType: v as any }))}
              >
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="access">Access</SelectItem>
                  <SelectItem value="trunk">Trunk</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between py-1">
              <Label className="text-xs">端口状态</Label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">
                  {form.status === 'shutdown' ? '禁用' : '启用'}
                </span>
                <Switch
                  checked={form.status !== 'shutdown'}
                  onCheckedChange={v => setForm(f => ({ ...f, status: v ? 'up' : 'shutdown' }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between py-1">
              <Label className="text-xs">STP 状态</Label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">
                  {form.stp !== false ? '启用' : '禁用'}
                </span>
                <Switch
                  checked={form.stp !== false}
                  onCheckedChange={v => setForm(f => ({ ...f, stp: v }))}
                />
              </div>
            </div>
          </div>

          {/* CLI 预览 */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">CLI 预览</h4>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 text-xs text-gray-400 hover:text-blue-500 transition-colors"
              >
                {copied ? <CheckCheck size={12} className="text-green-500" /> : <Copy size={12} />}
                {copied ? '已复制' : '复制'}
              </button>
            </div>
            <pre className="bg-gray-900 text-green-400 text-xs p-3 rounded-lg font-mono leading-relaxed overflow-auto max-h-48">
              {cli}
            </pre>
          </div>
        </div>
      </div>

      {/* 底部操作 */}
      <div className="border-t p-3">
        <Button size="sm" className="w-full" onClick={handleApply}>
          <Zap size={14} className="mr-1.5" /> 应用到配置队列
        </Button>
      </div>
    </div>
  )
}
