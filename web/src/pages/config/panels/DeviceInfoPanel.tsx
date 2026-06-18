import { useState } from 'react'
import { Copy, Download, CheckCircle2, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

interface DevInfo { hostname: string; location: string; contact: string; snmpCommunity: string; ntpServer: string; timezone: string }
function genCli(d: DevInfo) {
  const lines = ['system-view', '']
  if (d.hostname) lines.push(`sysname ${d.hostname}`, '')
  if (d.location) lines.push(`snmp-agent sys-info location ${d.location}`)
  if (d.contact) lines.push(`snmp-agent sys-info contact ${d.contact}`)
  if (d.snmpCommunity) lines.push('snmp-agent', `snmp-agent community read ${d.snmpCommunity}`, '')
  if (d.ntpServer) lines.push(`ntp-service unicast-server ${d.ntpServer}`, '')
  if (d.timezone) lines.push(`clock timezone ${d.timezone} add 08:00:00`)
  return lines.join('\n')
}
export default function DeviceInfoPanel() {
  const [info, setInfo] = useState<DevInfo>({ hostname:'', location:'', contact:'', snmpCommunity:'public', ntpServer:'', timezone:'Beijing' })
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const upd = (u: Partial<DevInfo>) => setInfo(p=>({...p,...u}))
  const cli = genCli(info)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <div className="rounded-xl border p-5 space-y-3" style={{background:'white',borderColor:'#F0F0F0'}}>
          <h3 className="text-sm font-semibold" style={{color:'#1A1A1A',borderBottom:'2px solid #FF3141',display:'inline-block',paddingBottom:'4px'}}>设备基础信息</h3>
          <div className="grid grid-cols-2 gap-3">
            <div><div className="text-xs mb-1" style={{color:'#999'}}>设备名称（Hostname）</div><Input className="h-8 text-sm" value={info.hostname} onChange={e => upd({hostname:e.target.value})} placeholder="core-switch-01"/></div>
            <div><div className="text-xs mb-1" style={{color:'#999'}}>设备位置</div><Input className="h-8 text-sm" value={info.location} onChange={e => upd({location:e.target.value})} placeholder="机房A-机架01"/></div>
            <div><div className="text-xs mb-1" style={{color:'#999'}}>联系人</div><Input className="h-8 text-sm" value={info.contact} onChange={e => upd({contact:e.target.value})} placeholder="网络管理员 138xxxx"/></div>
            <div><div className="text-xs mb-1" style={{color:'#999'}}>SNMP Community</div><Input className="h-8 text-sm" value={info.snmpCommunity} onChange={e => upd({snmpCommunity:e.target.value})}/></div>
            <div><div className="text-xs mb-1" style={{color:'#999'}}>NTP 服务器</div><Input className="h-8 text-sm" value={info.ntpServer} onChange={e => upd({ntpServer:e.target.value})} placeholder="192.168.1.100"/></div>
            <div><div className="text-xs mb-1" style={{color:'#999'}}>时区</div><Input className="h-8 text-sm" value={info.timezone} onChange={e => upd({timezone:e.target.value})} placeholder="Beijing"/></div>
          </div>
        </div>
      </div>
      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{background:'#0D1117',borderColor:'#30363D'}}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{borderColor:'#F0F0F0'}}>
            <h4 className="text-sm font-semibold">配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>{copied?<><CheckCircle2 size={10} className="text-green-500"/>已复制</>:<><Copy size={10}/>复制</>}</Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('device-info.cfg',cli)}><Download size={10}/>下载</Button>
              <Button
                size="sm"
                variant="outline"
                className="h-6 gap-1 text-xs"
                onClick={() => setShowAddDialog(true)}
                disabled={!cli}
              >
                <BookmarkPlus size={10} />存入
              </Button>
            </div>
          </div>
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{maxHeight:'calc(100vh - 320px)',background:'#0D1117',color:'#3FB950',fontFamily:'"JetBrains Mono",Menlo,Monaco,"Courier New",monospace'}}>{cli}</pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`设备信息-配置`}
        configType={"设备信息"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}