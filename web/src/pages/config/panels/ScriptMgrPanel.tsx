import { useState } from 'react'
import { Copy, Download, CheckCircle2, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadFile } from '@/utils/compose'

export default function ScriptMgrPanel() {
  const [script, setScript] = useState(`system-view\n\n# 在此输入配置脚本\n# 每行一条命令\n\nquit`)
  const [copied, setCopied] = useState(false)
  const doCopy = () => { navigator.clipboard.writeText(script); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <div className="rounded-xl border p-5 space-y-3" style={{background:'white',borderColor:'#F0F0F0'}}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{color:'#1A1A1A',borderBottom:'2px solid #FF3141',display:'inline-block',paddingBottom:'4px'}}>脚本管理</h3>
          </div>
          <p className="text-xs" style={{color:'#999'}}>在下方直接编写或粘贴 CLI 配置脚本，可复制或下载</p>
          <textarea
            className="w-full rounded-lg border p-3 text-sm font-mono leading-relaxed resize-none focus:outline-none"
            style={{borderColor:'#E8E8E8',minHeight:'360px',background:'#FAFAFA'}}
            value={script}
            onChange={e => setScript(e.target.value)}
            spellCheck={false}
          />
        </div>
      </div>
      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{background:'#0D1117',borderColor:'#30363D'}}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{borderColor:'#F0F0F0'}}>
            <h4 className="text-sm font-semibold">配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>{copied?<><CheckCircle2 size={10} className="text-green-500"/>已复制</>:<><Copy size={10}/>复制</>}</Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('script.cfg',script)}><Download size={10}/>下载</Button>
            </div>
          </div>
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{maxHeight:'calc(100vh - 320px)',background:'#0D1117',color:'#3FB950',fontFamily:'"JetBrains Mono",Menlo,Monaco,"Courier New",monospace'}}>{script}</pre>
        </div>
      </div>
    </div>
  )
}
