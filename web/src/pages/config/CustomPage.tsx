import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Copy, Download, Terminal, Plus, Trash2, Play } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface Template {
  id: string
  name: string
  commands: string
  category: string
}

const BUILTIN_TEMPLATES: Template[] = [
  { id: 't1', name: '保存配置', commands: 'save\nY', category: '常用' },
  { id: 't2', name: '查看版本信息', commands: 'display version', category: '查询' },
  { id: 't3', name: '查看接口状态', commands: 'display interface brief', category: '查询' },
  { id: 't4', name: '查看路由表', commands: 'display ip routing-table', category: '查询' },
  { id: 't5', name: '查看 MAC 地址表', commands: 'display mac-address', category: '查询' },
  { id: 't6', name: '清除 ARP 缓存', commands: 'reset arp all', category: '维护' },
]

export default function CustomPage() {
  const [commands, setCommands] = useState('system-view\n')
  const [scriptName, setScriptName] = useState('custom-script')
  const [copied, setCopied] = useState(false)

  const handleCopy = () => { navigator.clipboard.writeText(commands); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  const handleDownload = () => {
    const blob = new Blob([commands], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${scriptName}.cfg`; a.click(); URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Terminal size={22} className="text-blue-600" /> 自定义命令
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">自由编辑 CLI 命令，支持模板快速插入</p>
      </div>

      <div className="flex gap-5">
        {/* 模板库 */}
        <div className="w-52 shrink-0 space-y-2">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-1">命令模板</div>
          {BUILTIN_TEMPLATES.map(t => (
            <button
              key={t.id}
              onClick={() => setCommands(prev => prev + '\n' + t.commands + '\n')}
              className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors"
            >
              <div className="text-xs font-medium text-gray-700">{t.name}</div>
              <Badge variant="secondary" className="text-[10px] mt-0.5">{t.category}</Badge>
            </button>
          ))}
        </div>

        {/* 编辑区 */}
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <Input
                value={scriptName}
                onChange={e => setScriptName(e.target.value)}
                placeholder="脚本名称"
                className="h-9"
              />
            </div>
            <Button variant="outline" size="sm" className="h-9 gap-1.5" onClick={handleCopy}>
              <Copy size={14} /> {copied ? '已复制' : '复制'}
            </Button>
            <Button size="sm" className="h-9 gap-1.5" onClick={handleDownload}>
              <Download size={14} /> 下载 .cfg
            </Button>
          </div>

          <Card>
            <CardContent className="p-0 overflow-hidden rounded-lg">
              <div className="bg-gray-800 px-3 py-2 flex items-center gap-2 border-b border-gray-700">
                <Terminal size={13} className="text-gray-400" />
                <span className="text-xs text-gray-400 font-mono">{scriptName}.cfg</span>
                <div className="ml-auto text-xs text-gray-500">
                  {commands.split('\n').length} 行
                </div>
              </div>
              <Textarea
                value={commands}
                onChange={e => setCommands(e.target.value)}
                className="font-mono text-sm bg-gray-900 text-green-400 border-0 rounded-none resize-none min-h-96 focus-visible:ring-0"
                spellCheck={false}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
