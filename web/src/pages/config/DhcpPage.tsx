import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Copy, Download, Plus, Trash2, Zap } from 'lucide-react'
import { downloadFile } from '@/utils/compose'

interface DhcpPool {
  id: string
  name: string
  network: string
  mask: string
  gateway: string
  dns1: string
  dns2: string
  leaseDay: number
  excluded: string[]
}

function generateCli(pools: DhcpPool[]): string {
  return pools.map(p => `dhcp server pool ${p.name}
 network ${p.network} mask ${p.mask}
 gateway-list ${p.gateway}
 dns-list ${p.dns1}${p.dns2 ? ` ${p.dns2}` : ''}
 expired day ${p.leaseDay}
#`).join('\n\n')
}

const DEFAULT_POOL: Omit<DhcpPool, 'id'> = {
  name: 'POOL_VLAN10', network: '192.168.10.0', mask: '255.255.255.0',
  gateway: '192.168.10.254', dns1: '8.8.8.8', dns2: '8.8.4.4',
  leaseDay: 1, excluded: ['192.168.10.254'],
}

export default function DhcpPage() {
  const [pools, setPools] = useState<DhcpPool[]>([
    { id: '1', ...DEFAULT_POOL }
  ])
  const [selected, setSelected] = useState('1')
  const [copied, setCopied] = useState(false)

  const current = pools.find(p => p.id === selected)
  const updatePool = (updates: Partial<DhcpPool>) => {
    setPools(prev => prev.map(p => p.id === selected ? { ...p, ...updates } : p))
  }

  const addPool = () => {
    const id = Date.now().toString()
    setPools(prev => [...prev, { id, ...DEFAULT_POOL, name: `POOL_VLAN${pools.length + 1}0` }])
    setSelected(id)
  }

  const cli = generateCli(pools)

  const handleCopy = () => {
    navigator.clipboard.writeText(cli)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">DHCP 配置</h1>
        <p className="text-sm text-gray-500 mt-0.5">配置 DHCP 地址池，自动生成 H3C CLI</p>
      </div>

      <div className="flex gap-5">
        {/* 左：池列表 */}
        <div className="w-56 shrink-0 space-y-2">
          {pools.map(p => (
            <button
              key={p.id}
              onClick={() => setSelected(p.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                selected === p.id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-medium">{p.name}</div>
              <div className="text-xs text-gray-400 mt-0.5">{p.network}</div>
            </button>
          ))}
          <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={addPool}>
            <Plus size={14} /> 新增地址池
          </Button>
        </div>

        {/* 中：配置表单 */}
        {current && (
          <Card className="flex-1">
            <CardHeader>
              <CardTitle className="text-sm">地址池配置</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">池名称</Label>
                  <Input value={current.name} onChange={e => updatePool({ name: e.target.value })} className="h-8" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">网络地址</Label>
                  <Input value={current.network} onChange={e => updatePool({ network: e.target.value })} className="h-8" placeholder="192.168.10.0" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">子网掩码</Label>
                  <Input value={current.mask} onChange={e => updatePool({ mask: e.target.value })} className="h-8" placeholder="255.255.255.0" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">默认网关</Label>
                  <Input value={current.gateway} onChange={e => updatePool({ gateway: e.target.value })} className="h-8" placeholder="192.168.10.254" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">DNS 主</Label>
                  <Input value={current.dns1} onChange={e => updatePool({ dns1: e.target.value })} className="h-8" placeholder="8.8.8.8" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">DNS 备</Label>
                  <Input value={current.dns2} onChange={e => updatePool({ dns2: e.target.value })} className="h-8" placeholder="8.8.4.4（可选）" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">租约时长（天）</Label>
                  <Input type="number" value={current.leaseDay} onChange={e => updatePool({ leaseDay: Number(e.target.value) })} className="h-8" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 右：CLI 预览 */}
        <div className="w-80 shrink-0">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">CLI 预览</CardTitle>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleCopy}>
                    <Copy size={12} /> {copied ? '已复制' : '复制'}
                  </Button>
                  <Button size="sm" className="h-7 text-xs gap-1" onClick={() => downloadFile('dhcp.cfg', cli)}>
                    <Download size={12} /> 导出
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <pre className="bg-gray-900 text-green-400 text-xs p-3 rounded-lg font-mono leading-relaxed overflow-auto max-h-96">
                {cli || '# 填写配置后自动生成CLI'}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
