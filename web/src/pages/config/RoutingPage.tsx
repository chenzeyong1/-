import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface StaticRoute {
  id: string
  dest: string
  mask: string
  nextHop: string
  preference: number
  description: string
}

function generateCli(routes: StaticRoute[]): string {
  return routes.map(r =>
    `ip route-static ${r.dest} ${r.mask} ${r.nextHop}${r.preference !== 60 ? ` preference ${r.preference}` : ''}${r.description ? ` description ${r.description}` : ''}`
  ).join('\n') + '\n#'
}

const DEFAULT_ROUTE: Omit<StaticRoute, 'id'> = {
  dest: '0.0.0.0', mask: '0.0.0.0', nextHop: '192.168.1.254', preference: 60, description: '默认路由',
}

export default function RoutingPage() {
  const [routes, setRoutes] = useState<StaticRoute[]>([
    { id: '1', ...DEFAULT_ROUTE },
    { id: '2', dest: '10.0.0.0', mask: '255.0.0.0', nextHop: '192.168.1.1', preference: 60, description: 'IT内网' },
  ])
  const [copied, setCopied] = useState(false)

  const addRoute = () => {
    setRoutes(prev => [...prev, { id: Date.now().toString(), ...DEFAULT_ROUTE, description: '' }])
  }

  const updateRoute = (id: string, updates: Partial<StaticRoute>) => {
    setRoutes(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r))
  }

  const removeRoute = (id: string) => {
    setRoutes(prev => prev.filter(r => r.id !== id))
  }

  const cli = generateCli(routes)
  const handleCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">路由配置</h1>
          <p className="text-sm text-gray-500 mt-0.5">静态路由配置，自动生成 H3C CLI</p>
        </div>
        <Button size="sm" onClick={addRoute} className="gap-1.5"><Plus size={14} /> 添加路由</Button>
      </div>

      <div className="flex gap-5">
        <Card className="flex-1">
          <CardHeader><CardTitle className="text-sm">路由表</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {routes.map(r => (
                <div key={r.id} className="grid grid-cols-6 gap-2 items-center p-3 border rounded-lg">
                  <Input className="h-8 text-xs col-span-1" value={r.dest} onChange={e => updateRoute(r.id, { dest: e.target.value })} placeholder="目的地址" />
                  <Input className="h-8 text-xs col-span-1" value={r.mask} onChange={e => updateRoute(r.id, { mask: e.target.value })} placeholder="掩码" />
                  <Input className="h-8 text-xs col-span-1" value={r.nextHop} onChange={e => updateRoute(r.id, { nextHop: e.target.value })} placeholder="下一跳" />
                  <Input className="h-8 text-xs col-span-1" type="number" value={r.preference} onChange={e => updateRoute(r.id, { preference: Number(e.target.value) })} placeholder="优先级" />
                  <Input className="h-8 text-xs col-span-1" value={r.description} onChange={e => updateRoute(r.id, { description: e.target.value })} placeholder="描述" />
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-400 hover:text-red-600 col-span-1" onClick={() => removeRoute(r.id)}>
                    <Trash2 size={13} />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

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
