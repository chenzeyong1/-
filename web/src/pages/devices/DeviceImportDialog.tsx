import React, { useState, useRef } from 'react'
import { useDeviceStore } from '@/store/deviceStore'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Upload, Download, CheckCircle, AlertCircle, FileText, Terminal } from 'lucide-react'

// ─── CSV 解析 ─────────────────────────────────────────────────────────────────
const CSV_TEMPLATE = `name,ip,sshPort,username,vendor,model,version,tags,remark
核心交换机-01,192.168.1.1,22,admin,H3C,S5560X-EI-48G-SFP,R6636,"核心;生产",数据中心核心
接入交换机-B01,192.168.1.10,22,admin,H3C,S5570S-EI-48P,R11xx,接入,楼B接入层`

interface ParsedRow {
  name: string; ip: string; sshPort: number; username: string
  vendor: string; model: string; version: string; tags: string[]; remark: string
  valid: boolean; error?: string; source?: string
}

function parseCSV(text: string): ParsedRow[] {
  const lines = text.trim().split('\n').filter(Boolean)
  if (lines.length < 2) return []
  return lines.slice(1).map((line, idx) => {
    const cols = line.split(',').map(c => c.replace(/^"|"$/g, '').trim())
    const [name, ip, sshPort, username, vendor, model, version, tags, remark] = cols
    if (!name || !ip) return { name, ip, sshPort: 22, username, vendor, model, version, tags: [], remark, valid: false, error: `第 ${idx + 2} 行缺少设备名或IP` }
    return {
      name, ip, sshPort: Number(sshPort) || 22, username: username || 'admin',
      vendor: vendor || 'H3C', model: model || '', version: version || '',
      tags: tags ? tags.split(';').map(t => t.trim()).filter(Boolean) : [],
      remark: remark || '', valid: true,
    }
  })
}

// ─── SecureCRT .ini 解析 ──────────────────────────────────────────────────────
/**
 * SecureCRT Session .ini 格式示例：
 *   S:"Hostname"=192.168.1.1
 *   S:"Username"=admin
 *   I:"Port"=00000016        ← 十六进制 int，0x16 = 22
 *   S:"Description"=核心交换机
 *   S:"Protocol Name"=SSH2   ← 也可能是 Telnet
 */
function parseSCRTIni(text: string, fileName: string): ParsedRow {
  const get = (key: string): string => {
    const m = text.match(new RegExp(`S:"${key}"=(.+)`))
    return m ? m[1].trim().replace(/\r$/, '') : ''
  }
  const getInt = (key: string): number => {
    const m = text.match(new RegExp(`I:"${key}"=([0-9A-Fa-f]+)`))
    return m ? parseInt(m[1], 16) : 0
  }

  const ip = get('Hostname')
  const username = get('Username') || 'admin'
  const port = getInt('Port') || 22
  const desc = get('Description')
  const proto = get('Protocol Name')  // SSH2 / Telnet / ...

  // 设备名：优先用 Description，否则用文件名（去掉 .ini 后缀）
  const name = desc || fileName.replace(/\.ini$/i, '')

  // 猜测厂商
  const vendorGuess = (() => {
    const n = (name + ' ' + desc).toLowerCase()
    if (n.includes('h3c') || n.includes('hp') || n.includes('comware')) return 'H3C'
    if (n.includes('huawei') || n.includes('hw')) return 'Huawei'
    if (n.includes('cisco') || n.includes('ios')) return 'Cisco'
    if (n.includes('juniper') || n.includes('junos')) return 'Juniper'
    return 'H3C'
  })()

  const connectType = proto?.toLowerCase().includes('telnet') ? 'Telnet' : 'SSH'

  if (!ip) {
    return { name, ip: '', sshPort: port, username, vendor: vendorGuess, model: '', version: '', tags: [], remark: '', valid: false, error: '未找到 Hostname 字段', source: fileName }
  }

  return {
    name, ip, sshPort: port, username,
    vendor: vendorGuess, model: '', version: '',
    tags: [connectType === 'Telnet' ? 'Telnet' : 'SSH', '从SecureCRT导入'],
    remark: `从 SecureCRT 导入（${fileName}）`,
    valid: true, source: fileName,
  }
}

// ─── 主组件 ───────────────────────────────────────────────────────────────────
interface Props { open: boolean; onClose: () => void }

type ImportMode = 'csv' | 'scrt'

export default function DeviceImportDialog({ open, onClose }: Props) {
  const { importDevices } = useDeviceStore()
  const [mode, setMode] = useState<ImportMode>('csv')

  // CSV
  const [csvParsed, setCsvParsed] = useState<ParsedRow[]>([])
  const [csvFileName, setCsvFileName] = useState('')
  const csvRef = useRef<HTMLInputElement>(null)

  // SecureCRT
  const [scrtParsed, setScrtParsed] = useState<ParsedRow[]>([])
  const [scrtFileCount, setScrtFileCount] = useState(0)
  const scrtRef = useRef<HTMLInputElement>(null)

  const handleCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    setCsvFileName(file.name)
    const reader = new FileReader()
    reader.onload = ev => setCsvParsed(parseCSV(ev.target?.result as string))
    reader.readAsText(file, 'utf-8')
  }

  const handleSCRT = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (!files.length) return
    setScrtFileCount(files.length)
    const results: ParsedRow[] = []
    let done = 0
    files.forEach(file => {
      const reader = new FileReader()
      reader.onload = ev => {
        results.push(parseSCRTIni(ev.target?.result as string, file.name))
        done++
        if (done === files.length) setScrtParsed([...results])
      }
      reader.readAsText(file, 'utf-8')
    })
  }

  const downloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'devices-template.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const parsed = mode === 'csv' ? csvParsed : scrtParsed
  const validRows = parsed.filter(r => r.valid)
  const errorRows = parsed.filter(r => !r.valid)

  const handleImport = () => {
    importDevices(validRows.map(r => ({
      name: r.name, ip: r.ip, sshPort: r.sshPort, username: r.username,
      password: '', vendor: r.vendor as any, model: r.model, version: r.version,
      tags: r.tags, remark: r.remark,
      folderId: '', connectType: r.tags.includes('Telnet') ? 'Telnet' as const : 'SSH' as const,
    })))
    onClose()
    setCsvParsed([]); setCsvFileName(''); setScrtParsed([]); setScrtFileCount(0)
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload size={18} /> 批量导入设备
          </DialogTitle>
        </DialogHeader>

        {/* ── 模式切换 Tab ── */}
        <div className="flex rounded-lg overflow-hidden border text-xs font-medium" style={{ borderColor: '#E5E7EB' }}>
          {[
            { key: 'csv', label: 'CSV 文件导入', icon: <FileText size={13} /> },
            { key: 'scrt', label: 'SecureCRT .ini 导入', icon: <Terminal size={13} /> },
          ].map(tab => (
            <button key={tab.key} onClick={() => setMode(tab.key as ImportMode)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 transition-colors"
              style={{
                background: mode === tab.key ? '#FF3141' : 'white',
                color: mode === tab.key ? 'white' : '#555',
              }}>
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-4 py-1">
          {mode === 'csv' ? (
            <>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <span>请按模板格式准备 CSV 文件</span>
                <Button variant="link" size="sm" className="h-auto p-0 text-blue-500" onClick={downloadTemplate}>
                  <Download size={13} className="mr-1" />下载模板
                </Button>
              </div>
              <div
                className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center cursor-pointer hover:border-blue-300 transition-colors"
                onClick={() => csvRef.current?.click()}
              >
                <FileText size={28} className="mx-auto mb-2 text-gray-300" />
                <div className="text-sm" style={{ color: csvFileName ? '#333' : '#AAA' }}>
                  {csvFileName || '点击上传 CSV 文件'}
                </div>
                <input ref={csvRef} type="file" accept=".csv" className="hidden" onChange={handleCSV} />
              </div>
            </>
          ) : (
            <>
              <div className="text-sm text-gray-500 space-y-1">
                <p>在 macOS 打开 Finder，前往：</p>
                <code className="block text-xs px-2 py-1 rounded" style={{ background: '#F5F5F5', color: '#333' }}>
                  ~/Library/Application Support/VanDyke/SecureCRT/Config/Sessions/
                </code>
                <p>选中所有 <strong>.ini</strong> 文件后上传（密码不会导出，需导入后手动补填）</p>
              </div>
              <div
                className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center cursor-pointer hover:border-green-300 transition-colors"
                onClick={() => scrtRef.current?.click()}
              >
                <Terminal size={28} className="mx-auto mb-2 text-gray-300" />
                <div className="text-sm" style={{ color: scrtFileCount > 0 ? '#333' : '#AAA' }}>
                  {scrtFileCount > 0 ? `已选择 ${scrtFileCount} 个 .ini 文件` : '点击选择 SecureCRT .ini 文件（可多选）'}
                </div>
                <div className="text-xs mt-1" style={{ color: '#CCC' }}>支持多选，可拖拽</div>
                <input ref={scrtRef} type="file" accept=".ini" multiple className="hidden" onChange={handleSCRT} />
              </div>
            </>
          )}

          {/* 解析结果预览 */}
          {parsed.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-sm">
                <span className="flex items-center gap-1 text-green-600">
                  <CheckCircle size={14} />{validRows.length} 条有效
                </span>
                {errorRows.length > 0 && (
                  <span className="flex items-center gap-1 text-red-500">
                    <AlertCircle size={14} />{errorRows.length} 条错误
                  </span>
                )}
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {parsed.map((row, i) => (
                  <div key={i} className={`flex items-center gap-2 p-2 rounded text-xs ${row.valid ? 'bg-green-50' : 'bg-red-50'}`}>
                    {row.valid
                      ? <CheckCircle size={12} className="text-green-500 shrink-0" />
                      : <AlertCircle size={12} className="text-red-500 shrink-0" />}
                    <span className="font-mono shrink-0">{row.ip || '—'}</span>
                    <span className="text-gray-700 font-medium truncate">{row.name}</span>
                    <span className="shrink-0 text-gray-400">{row.vendor}</span>
                    <span className="shrink-0 text-blue-400">{row.sshPort}</span>
                    {!row.valid && <span className="text-red-500 ml-auto shrink-0">{row.error}</span>}
                  </div>
                ))}
              </div>
              {mode === 'scrt' && validRows.length > 0 && (
                <p className="text-xs" style={{ color: '#F59E0B' }}>
                  ⚠ 密码字段为空，导入后请在「编辑」中补填各设备密码
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button onClick={handleImport} disabled={validRows.length === 0}>
            导入 {validRows.length} 台设备
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
