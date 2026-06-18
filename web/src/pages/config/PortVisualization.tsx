import React, { useState } from 'react'
import { PORT_SPECS } from '@/store/deviceStore'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LayoutGrid, List } from 'lucide-react'

export type PortStatus = 'up' | 'down' | 'shutdown' | 'selected'

export interface PortInfo {
  id: string
  name: string
  type: 'ge' | 'sfp' | 'uplink'
  status: PortStatus
  vlan?: number
  description?: string
  linkType?: 'access' | 'trunk' | 'hybrid'
  stp?: boolean
}

interface Props {
  model: string
  ports: PortInfo[]
  selectedPort: string | null
  onSelectPort: (portId: string) => void
}

const STATUS_COLOR: Record<PortStatus, string> = {
  up: 'bg-green-500',
  down: 'bg-gray-300',
  shutdown: 'bg-red-400',
  selected: 'bg-blue-500',
}

const STATUS_LABEL: Record<PortStatus, string> = {
  up: 'Up', down: 'Down', shutdown: 'Shutdown', selected: '已选择',
}

export default function PortVisualization({ model, ports, selectedPort, onSelectPort }: Props) {
  const [viewMode, setViewMode] = useState<'graphic' | 'table'>('graphic')
  const spec = PORT_SPECS[model]

  const gePorts = ports.filter(p => p.type === 'ge')
  const sfpPorts = ports.filter(p => p.type === 'sfp')
  const uplinkPorts = ports.filter(p => p.type === 'uplink')

  const PortBox = ({ port }: { port: PortInfo }) => {
    const isSelected = selectedPort === port.id
    const colorClass = isSelected ? STATUS_COLOR.selected : STATUS_COLOR[port.status]
    return (
      <div
        onClick={() => onSelectPort(port.id)}
        title={`${port.name}${port.description ? ' - ' + port.description : ''}\n状态: ${STATUS_LABEL[port.status]}${port.vlan ? ' VLAN: ' + port.vlan : ''}`}
        className={cn(
          'relative w-8 h-10 rounded cursor-pointer transition-all border-2',
          'hover:scale-110 hover:shadow-md',
          isSelected ? 'border-blue-400 shadow-md shadow-blue-200' : 'border-transparent',
          colorClass
        )}
      >
        <div className="absolute bottom-0 left-0 right-0 text-center pb-0.5">
          <span className="text-white text-[8px] font-mono leading-none">
            {port.name.replace(/^GE|^SFP/, '').split('/').pop()}
          </span>
        </div>
        {port.vlan && (
          <div className="absolute -top-1.5 -right-1 bg-yellow-400 rounded-full w-3.5 h-3.5 flex items-center justify-center">
            <span className="text-[6px] font-bold text-yellow-900">V</span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* 视图切换 + 图例 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {Object.entries(STATUS_COLOR).filter(([k]) => k !== 'selected').map(([status, color]) => (
            <div key={status} className="flex items-center gap-1.5 text-xs text-gray-500">
              <div className={`w-3 h-3 rounded-sm ${color}`} />
              {STATUS_LABEL[status as PortStatus]}
            </div>
          ))}
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <div className="w-3 h-3 rounded-sm bg-blue-500" />
            已选
          </div>
        </div>
        <div className="flex rounded-md overflow-hidden border">
          <button
            onClick={() => setViewMode('graphic')}
            className={cn('px-2.5 py-1.5 text-xs flex items-center gap-1 transition-colors',
              viewMode === 'graphic' ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50')}
          >
            <LayoutGrid size={12} /> 图形
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={cn('px-2.5 py-1.5 text-xs flex items-center gap-1 transition-colors border-l',
              viewMode === 'table' ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50')}
          >
            <List size={12} /> 表格
          </button>
        </div>
      </div>

      {viewMode === 'graphic' ? (
        /* 图形视图 - 仿交换机面板 */
        <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
          <div className="flex items-center justify-between mb-3">
            <span className="text-gray-400 text-xs font-mono">{model || 'Unknown Model'}</span>
            <div className="flex gap-1">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <div className="w-2 h-2 rounded-full bg-yellow-500" />
            </div>
          </div>

          {/* GE 口（主要端口，两排显示） */}
          {gePorts.length > 0 && (
            <div className="mb-3">
              <div className="text-gray-500 text-[10px] mb-1.5 uppercase tracking-wider">GE Ports</div>
              <div className="flex flex-wrap gap-1.5">
                {gePorts.map(port => (
                  <PortBox key={port.id} port={port} />
                ))}
              </div>
            </div>
          )}

          {/* SFP / Uplink */}
          {(sfpPorts.length > 0 || uplinkPorts.length > 0) && (
            <div>
              <div className="text-gray-500 text-[10px] mb-1.5 uppercase tracking-wider">SFP / Uplink</div>
              <div className="flex gap-1.5">
                {[...sfpPorts, ...uplinkPorts].map(port => (
                  <div key={port.id} className="flex flex-col items-center gap-0.5">
                    <div
                      onClick={() => onSelectPort(port.id)}
                      className={cn(
                        'w-8 h-12 rounded cursor-pointer transition-all border-2',
                        'hover:scale-110 hover:shadow-md flex flex-col justify-end pb-1 items-center',
                        selectedPort === port.id ? 'border-blue-400' : 'border-transparent',
                        selectedPort === port.id ? 'bg-blue-500' : STATUS_COLOR[port.status]
                      )}
                    >
                      <span className="text-white text-[8px] font-mono">
                        {port.name.split('/').pop()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* 表格视图 */
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b">
                <th className="text-left font-medium text-gray-500 px-3 py-2 text-xs">端口</th>
                <th className="text-left font-medium text-gray-500 px-3 py-2 text-xs">类型</th>
                <th className="text-left font-medium text-gray-500 px-3 py-2 text-xs">状态</th>
                <th className="text-left font-medium text-gray-500 px-3 py-2 text-xs">VLAN</th>
                <th className="text-left font-medium text-gray-500 px-3 py-2 text-xs">链路类型</th>
                <th className="text-left font-medium text-gray-500 px-3 py-2 text-xs">描述</th>
              </tr>
            </thead>
            <tbody>
              {ports.map(port => (
                <tr
                  key={port.id}
                  onClick={() => onSelectPort(port.id)}
                  className={cn(
                    'border-b cursor-pointer transition-colors',
                    selectedPort === port.id ? 'bg-blue-50' : 'hover:bg-gray-50'
                  )}
                >
                  <td className="px-3 py-2 font-mono text-xs">{port.name}</td>
                  <td className="px-3 py-2 text-xs text-gray-500 uppercase">{port.type}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${STATUS_COLOR[port.status]}`} />
                      <span className="text-xs">{STATUS_LABEL[port.status]}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-xs">{port.vlan ?? '-'}</td>
                  <td className="px-3 py-2 text-xs capitalize">{port.linkType ?? '-'}</td>
                  <td className="px-3 py-2 text-xs text-gray-500">{port.description ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
