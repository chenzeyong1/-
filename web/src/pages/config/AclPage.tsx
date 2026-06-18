import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Copy, Plus, Trash2, Shield } from 'lucide-react'

interface AclRule {
  id: string
  seq: number
  action: 'permit' | 'deny'
  protocol: string
  src: string
  srcPort?: string
  dst: string
  dstPort?: string
}

interface AclGroup {
  id: string
  name: string
  number: string
  type: 'basic' | 'advanced'
  rules: AclRule[]
}

function generateCli(groups: AclGroup[]): string {
  return groups.map(g => `acl ${g.type === 'advanced' ? 'advanced' : 'basic'} ${g.number}\n` +
    g.rules.map(r =>
      ` rule ${r.seq} ${r.action} ${r.protocol !== 'any' ? r.protocol + ' ' : ''}source ${r.src}${r.srcPort ? ` source-port eq ${r.srcPort}` : ''} destination ${r.dst}${r.dstPort ? ` destination-port eq ${r.dstPort}` : ''}`
    ).join('\n') + '\n#'
  ).join('\n\n')
}

const MOCK_GROUPS: AclGroup[] = [
  {
    id: '1', name: 'Block_Internet', number: '3001', type: 'advanced',
    rules: [
      { id: 'r1', seq: 5, action: 'deny', protocol: 'tcp', src: '192.168.10.0 0.0.0.255', dst: 'any', dstPort: '80' },
      { id: 'r2', seq: 10, action: 'deny', protocol: 'tcp', src: '192.168.10.0 0.0.0.255', dst: 'any', dstPort: '443' },
      { id: 'r3', seq: 100, action: 'permit', protocol: 'any', src: 'any', dst: 'any' },
    ]
  }
]

export default function AclPage({ embedded }: { embedded?: boolean } = {}) {
  const [groups, setGroups] = useState<AclGroup[]>(MOCK_GROUPS)
  const [selectedId, setSelectedId] = useState('1')
  const [copied, setCopied] = useState(false)

  const current = groups.find(g => g.id === selectedId)
  const cli = generateCli(groups)
  const handleCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  const addRule = () => {
    if (!current) return
    const seq = (Math.max(0, ...current.rules.map(r => r.seq)) + 5)
    const newRule: AclRule = { id: Date.now().toString(), seq, action: 'permit', protocol: 'any', src: 'any', dst: 'any' }
    setGroups(prev => prev.map(g => g.id === selectedId ? { ...g, rules: [...g.rules, newRule] } : g))
  }

  const updateRule = (ruleId: string, updates: Partial<AclRule>) => {
    setGroups(prev => prev.map(g =>
      g.id === selectedId ? { ...g, rules: g.rules.map(r => r.id === ruleId ? { ...r, ...updates } : r) } : g
    ))
  }

  const removeRule = (ruleId: string) => {
    setGroups(prev => prev.map(g => g.id === selectedId ? { ...g, rules: g.rules.filter(r => r.id !== ruleId) } : g))
  }

  return (
    <div className="space-y-5">
      {!embedded && (
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Shield size={22} className="text-blue-600" /> 访问控制 (ACL)
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">配置访问控制列表，自动生成 H3C CLI</p>
        </div>
      </div>
      )}

      <div className="flex gap-5">
        <div className="w-48 shrink-0 space-y-2">
          {groups.map(g => (
            <button
              key={g.id}
              onClick={() => setSelectedId(g.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                selectedId === g.id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-medium text-xs">{g.name}</div>
              <div className="text-xs text-gray-400">ACL {g.number} · {g.rules.length} 条规则</div>
            </button>
          ))}
          <Button variant="outline" size="sm" className="w-full gap-1" onClick={() => {}}>
            <Plus size={13} /> 新增 ACL
          </Button>
        </div>

        {current && (
          <Card className="flex-1">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">ACL {current.number} - {current.name}</CardTitle>
                <Button size="sm" onClick={addRule} className="h-7 text-xs gap-1"><Plus size={12} /> 添加规则</Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="grid grid-cols-7 gap-2 text-xs text-gray-400 font-medium px-2">
                  <span>序号</span><span>动作</span><span>协议</span><span>源地址</span><span>源端口</span><span>目的地址</span><span>操作</span>
                </div>
                {current.rules.map(r => (
                  <div key={r.id} className="grid grid-cols-7 gap-2 items-center p-2 border rounded-lg">
                    <Input className="h-7 text-xs" type="number" value={r.seq} onChange={e => updateRule(r.id, { seq: Number(e.target.value) })} />
                    <Select value={r.action} onValueChange={v => updateRule(r.id, { action: v as any })}>
                      <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="permit">permit</SelectItem>
                        <SelectItem value="deny">deny</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={r.protocol} onValueChange={v => updateRule(r.id, { protocol: v })}>
                      <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="any">any</SelectItem>
                        <SelectItem value="tcp">tcp</SelectItem>
                        <SelectItem value="udp">udp</SelectItem>
                        <SelectItem value="icmp">icmp</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input className="h-7 text-xs" value={r.src} onChange={e => updateRule(r.id, { src: e.target.value })} placeholder="源地址" />
                    <Input className="h-7 text-xs" value={r.srcPort ?? ''} onChange={e => updateRule(r.id, { srcPort: e.target.value })} placeholder="端口" />
                    <Input className="h-7 text-xs" value={r.dst} onChange={e => updateRule(r.id, { dst: e.target.value })} placeholder="目的地址" />
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-400" onClick={() => removeRule(r.id)}><Trash2 size={12} /></Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="w-72 shrink-0">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">CLI 预览</CardTitle>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleCopy}>
                  <Copy size={12} /> {copied ? '已复制' : '复制'}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <pre className="bg-gray-900 text-green-400 text-xs p-3 rounded-lg font-mono leading-relaxed overflow-auto max-h-80">{cli}</pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
