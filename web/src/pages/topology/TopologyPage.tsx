import React, { useCallback } from 'react'
import { useDeviceStore, Device } from '@/store/deviceStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import ReactFlow, {
  MiniMap, Controls, Background,
  Node, Edge, addEdge, Connection,
  useNodesState, useEdgesState,
} from 'reactflow'
import 'reactflow/dist/style.css'

const buildGraph = (devices: Device[]) => {
  const nodes: Node[] = devices.map((d, i) => ({
    id: d.id,
    type: 'default',
    position: {
      x: 200 + (i % 3) * 250,
      y: 100 + Math.floor(i / 3) * 200,
    },
    data: {
      label: (
        <div className="text-center px-3 py-2">
          <div className="text-xs font-semibold text-gray-800">{d.name}</div>
          <div className="text-[10px] text-gray-400 font-mono">{d.ip}</div>
          <div className={`mt-1 text-[10px] ${d.status === 'online' ? 'text-green-600' : d.status === 'offline' ? 'text-red-500' : 'text-gray-400'}`}>
            ● {d.status === 'online' ? '在线' : d.status === 'offline' ? '离线' : '未知'}
          </div>
        </div>
      )
    },
    style: {
      background: 'white',
      border: `2px solid ${d.status === 'online' ? '#22c55e' : d.status === 'offline' ? '#ef4444' : '#d1d5db'}`,
      borderRadius: 8,
      minWidth: 140,
    }
  }))

  const edges: Edge[] = []
  if (devices.length >= 2) {
    // 简单的星形连接：第一台设备作为核心
    devices.slice(1).forEach(d => {
      edges.push({
        id: `e-${devices[0].id}-${d.id}`,
        source: devices[0].id,
        target: d.id,
        type: 'smoothstep',
        style: { stroke: '#94a3b8', strokeWidth: 1.5 },
        label: '1G',
        labelStyle: { fontSize: 10, fill: '#94a3b8' },
      })
    })
  }

  return { nodes, edges }
}

export default function TopologyPage() {
  const { devices } = useDeviceStore()
  const { nodes: initialNodes, edges: initialEdges } = buildGraph(devices)
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  const onConnect = useCallback((params: Connection) => {
    setEdges((eds) => addEdge(params, eds))
  }, [setEdges])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">网络拓扑</h1>
          <p className="text-sm text-gray-500 mt-0.5">设备拓扑关系可视化，可拖拽布局</p>
        </div>
        <div className="flex items-center gap-3 text-sm text-gray-500">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-green-500" /> 在线 {devices.filter(d => d.status === 'online').length}</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-400" /> 离线 {devices.filter(d => d.status === 'offline').length}</span>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-hidden rounded-xl" style={{ height: 'calc(100vh - 240px)', minHeight: 500 }}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            fitView
          >
            <Controls />
            <MiniMap />
            <Background gap={16} size={1} />
          </ReactFlow>
        </CardContent>
      </Card>
    </div>
  )
}
