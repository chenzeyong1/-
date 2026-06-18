import React, { useState } from 'react'
import { useDeviceStore } from '@/store/deviceStore'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Radar, Loader2, Server } from 'lucide-react'

interface ScannedDevice {
  ip: string
  name: string
  vendor: string
  model: string
  status: 'open' | 'closed'
  selected: boolean
}

const MOCK_SCAN_RESULTS: Omit<ScannedDevice, 'selected'>[] = [
  { ip: '192.168.1.100', name: '未知设备', vendor: 'H3C', model: 'S5560X-EI-48G-SFP', status: 'open' },
  { ip: '192.168.1.101', name: '未知设备', vendor: 'H3C', model: 'S5570S-EI-48P', status: 'open' },
  { ip: '192.168.1.102', name: '未知设备', vendor: 'Huawei', model: 'S5735-L24T4S', status: 'open' },
  { ip: '192.168.1.103', name: '未知设备', vendor: 'H3C', model: 'S5130S-28P-EI', status: 'closed' },
  { ip: '192.168.1.105', name: '未知设备', vendor: 'Cisco', model: 'Catalyst 9300', status: 'open' },
]

interface Props {
  open: boolean
  onClose: () => void
}

export default function DeviceScanDialog({ open, onClose }: Props) {
  const { addDevice } = useDeviceStore()
  const [cidr, setCidr] = useState('192.168.1.0/24')
  const [scanning, setScanning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [results, setResults] = useState<ScannedDevice[]>([])
  const [done, setDone] = useState(false)

  const handleScan = () => {
    setScanning(true)
    setProgress(0)
    setResults([])
    setDone(false)

    let p = 0
    const timer = setInterval(() => {
      p += Math.random() * 15 + 5
      if (p >= 100) {
        p = 100
        clearInterval(timer)
        setScanning(false)
        setDone(true)
        setResults(MOCK_SCAN_RESULTS.map(r => ({ ...r, selected: r.status === 'open' })))
      }
      setProgress(Math.min(100, p))
    }, 200)
  }

  const toggleSelect = (ip: string) => {
    setResults(prev => prev.map(r => r.ip === ip ? { ...r, selected: !r.selected } : r))
  }

  const handleImport = () => {
    results.filter(r => r.selected).forEach(r => {
      addDevice({
        name: `${r.vendor}-${r.ip.split('.').pop()}`,
        ip: r.ip, sshPort: 22, username: 'admin', password: '',
        vendor: r.vendor as any, model: r.model, version: '',
        tags: ['扫描发现'], remark: `通过扫描 ${cidr} 发现`,
        folderId: '', connectType: 'SSH' as const,
      })
    })
    onClose()
    setResults([])
    setDone(false)
  }

  const selectedCount = results.filter(r => r.selected).length

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Radar size={18} /> 扫描发现设备
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>IP 段（CIDR）</Label>
            <div className="flex gap-2">
              <Input
                value={cidr}
                onChange={e => setCidr(e.target.value)}
                placeholder="192.168.1.0/24"
                disabled={scanning}
                className="flex-1"
              />
              <Button onClick={handleScan} disabled={scanning || !cidr} className="shrink-0">
                {scanning ? <Loader2 size={15} className="animate-spin mr-1.5" /> : <Radar size={15} className="mr-1.5" />}
                {scanning ? '扫描中' : '开始扫描'}
              </Button>
            </div>
          </div>

          {scanning && (
            <div className="space-y-1.5">
              <div className="text-xs text-gray-500">正在扫描 {cidr}...</div>
              <Progress value={progress} className="h-1.5" />
            </div>
          )}

          {done && results.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm text-gray-600 font-medium">
                发现 {results.filter(r => r.status === 'open').length} 台可达设备
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {results.map(r => (
                  <div
                    key={r.ip}
                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      r.status === 'closed' ? 'opacity-50 cursor-not-allowed bg-gray-50' :
                      r.selected ? 'border-blue-200 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => r.status === 'open' && toggleSelect(r.ip)}
                  >
                    <Checkbox
                      checked={r.selected}
                      disabled={r.status === 'closed'}
                      onCheckedChange={() => r.status === 'open' && toggleSelect(r.ip)}
                    />
                    <Server size={15} className="text-gray-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-800 font-mono">{r.ip}</div>
                      <div className="text-xs text-gray-400">{r.vendor} · {r.model}</div>
                    </div>
                    <Badge
                      variant="outline"
                      className={r.status === 'open'
                        ? 'border-green-200 text-green-600 bg-green-50 text-xs'
                        : 'border-gray-200 text-gray-400 bg-gray-50 text-xs'}
                    >
                      {r.status === 'open' ? 'SSH 可达' : '不可达'}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {done && results.length === 0 && (
            <div className="text-center text-gray-400 py-6 text-sm">未发现任何设备</div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          {done && selectedCount > 0 && (
            <Button onClick={handleImport}>
              导入 {selectedCount} 台设备
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
