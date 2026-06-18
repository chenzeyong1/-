import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import { Plus, Globe, ChevronDown, ChevronRight } from 'lucide-react'

interface IpSegment {
  id: string
  name: string
  cidr: string
  used: number
  total: number
  reserved: number
}

const MOCK_SEGMENTS: IpSegment[] = [
  { id: '1', name: '办公网 VLAN 10', cidr: '192.168.10.0/24', used: 45, total: 254, reserved: 10 },
  { id: '2', name: '服务器 VLAN 20', cidr: '192.168.20.0/24', used: 12, total: 62, reserved: 5 },
  { id: '3', name: '管理 VLAN 99', cidr: '10.0.99.0/24', used: 8, total: 254, reserved: 20 },
  { id: '4', name: 'DMZ VLAN 100', cidr: '172.16.100.0/24', used: 3, total: 62, reserved: 2 },
]

export default function IpManagementPage() {
  const [segments] = useState<IpSegment[]>(MOCK_SEGMENTS)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const filtered = segments.filter(s =>
    !search || s.name.includes(search) || s.cidr.includes(search)
  )

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">IP 地址管理</h1>
          <p className="text-sm text-gray-500 mt-0.5">管理 IP 地址段，追踪已用 / 可用地址</p>
        </div>
        <Button size="sm" className="gap-1.5"><Plus size={14} /> 新增地址段</Button>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '地址段总数', value: segments.length },
          { label: 'IP 总量', value: segments.reduce((s, seg) => s + seg.total, 0) },
          { label: '已分配', value: segments.reduce((s, seg) => s + seg.used, 0) },
          { label: '可用', value: segments.reduce((s, seg) => s + seg.total - seg.used - seg.reserved, 0) },
        ].map(stat => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 搜索 */}
      <Input className="max-w-xs h-9" placeholder="搜索地址段..." value={search} onChange={e => setSearch(e.target.value)} />

      {/* 地址段列表 */}
      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left font-medium text-gray-500 px-4 py-3 text-xs">名称</th>
                <th className="text-left font-medium text-gray-500 px-4 py-3 text-xs">网段 (CIDR)</th>
                <th className="text-left font-medium text-gray-500 px-4 py-3 text-xs">使用率</th>
                <th className="text-left font-medium text-gray-500 px-4 py-3 text-xs">已用 / 总量</th>
                <th className="text-left font-medium text-gray-500 px-4 py-3 text-xs">可用</th>
                <th className="text-right font-medium text-gray-500 px-4 py-3 text-xs">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(seg => {
                const pct = Math.round((seg.used / seg.total) * 100)
                const available = seg.total - seg.used - seg.reserved
                const pctColor = pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-yellow-500' : 'bg-green-500'
                return (
                  <tr key={seg.id} className="border-b hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Globe size={14} className="text-blue-500 shrink-0" />
                        <span className="font-medium text-gray-800">{seg.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">{seg.cidr}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className={`h-full ${pctColor}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-gray-500">{pct}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">{seg.used} / {seg.total}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={available > 10 ? 'border-green-200 text-green-600' : 'border-red-200 text-red-600'}>
                        {available}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" className="h-7 text-xs">查看明细</Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
