/**
 * SecureCrtImportDialog
 * 支持两种输入：
 *   A. 多选 .ini 文件（平铺导入，无文件夹结构）
 *   B. 上传 Sessions 文件夹打包成的 .zip（保留完整目录层级）
 *
 * SecureCRT Session .ini 关键字段：
 *   S:"Hostname"=192.168.1.1
 *   S:"Username"=admin
 *   I:"Port"=00000016        ← 十六进制，0x16=22
 *   S:"Description"=设备名
 *   S:"Protocol Name"=SSH2
 */
import { useState, useRef } from 'react'
import JSZip from 'jszip'
import { useDeviceStore } from '@/store/deviceStore'
import { useFolderStore } from '@/store/folderStore'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { CheckCircle, AlertCircle, FolderOpen, FileText, Upload } from 'lucide-react'

// ─── .ini 解析 ────────────────────────────────────────────────────────────────
interface ParsedDevice {
  name: string; ip: string; port: number; username: string
  connectType: 'SSH' | 'Telnet'; vendor: string
  folderPath: string[]   // 文件夹路径，如 ['数据中心', '核心层']
  valid: boolean; error?: string
  sourceFile: string
}

function parseSCRTIni(text: string, fileName: string, folderPath: string[]): ParsedDevice {
  const str = (key: string) => {
    const m = text.match(new RegExp(`S:"${key}"=(.+)`))
    return m ? m[1].trim().replace(/\r$/, '') : ''
  }
  const int = (key: string) => {
    const m = text.match(new RegExp(`I:"${key}"=([0-9A-Fa-f]+)`))
    return m ? parseInt(m[1], 16) : 0
  }

  const ip = str('Hostname')
  const username = str('Username') || 'admin'
  const port = int('Port') || 22
  const desc = str('Description')
  const proto = str('Protocol Name')
  const connectType = proto?.toLowerCase().includes('telnet') ? 'Telnet' : 'SSH'
  const name = desc || fileName.replace(/\.ini$/i, '')

  const vendorGuess = (() => {
    const n = (name + desc).toLowerCase()
    if (/h3c|hp|comware|hpe/.test(n)) return 'H3C'
    if (/huawei|vrp/.test(n)) return 'Huawei'
    if (/cisco|ios|nx-os/.test(n)) return 'Cisco'
    if (/juniper|junos/.test(n)) return 'Juniper'
    return 'H3C'
  })()

  if (!ip) {
    return { name, ip: '', port, username, connectType, vendor: vendorGuess, folderPath, valid: false, error: '缺少 Hostname 字段', sourceFile: fileName }
  }
  return { name, ip, port, username, connectType, vendor: vendorGuess, folderPath, valid: true, sourceFile: fileName }
}

import { DeviceFolder } from '@/store/folderStore'

// ─── 文件夹路径 → folderStore id ─────────────────────────────────────────────
function ensureFolderPath(
  path: string[],
  addFolder: (name: string, parentId?: string) => string,
  folders: DeviceFolder[]
): string {
  let parentId = ''
  for (const seg of path) {
    const existing = folders.find(f => f.name === seg && f.parentId === parentId)
    if (existing) {
      parentId = existing.id
    } else {
      parentId = addFolder(seg, parentId)
    }
  }
  return parentId
}

// ─── 主组件 ───────────────────────────────────────────────────────────────────
interface Props { open: boolean; onClose: () => void }

export default function SecureCrtImportDialog({ open, onClose }: Props) {
  const { importDevices } = useDeviceStore()
  const { addFolder, folders } = useFolderStore()

  const [mode, setMode] = useState<'ini' | 'zip'>('zip')
  const [parsed, setParsed] = useState<ParsedDevice[]>([])
  const [loading, setLoading] = useState(false)
  const iniRef = useRef<HTMLInputElement>(null)
  const zipRef = useRef<HTMLInputElement>(null)

  // ── 多 .ini 文件 ──
  const handleIniFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (!files.length) return
    const results: ParsedDevice[] = []
    let done = 0
    files.forEach(file => {
      const reader = new FileReader()
      reader.onload = ev => {
        results.push(parseSCRTIni(ev.target?.result as string, file.name, []))
        if (++done === files.length) setParsed([...results])
      }
      reader.readAsText(file, 'utf-8')
    })
  }

  // ── ZIP 整包 ──
  const handleZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    setLoading(true)
    try {
      const zip = await JSZip.loadAsync(file)
      const results: ParsedDevice[] = []

      const iniFiles = Object.entries(zip.files).filter(([name, f]) =>
        !f.dir && name.toLowerCase().endsWith('.ini')
      )

      await Promise.all(iniFiles.map(async ([path, zipFile]) => {
        const text = await zipFile.async('string')
        const parts = path.replace(/\\/g, '/').split('/')
        const fileName = parts[parts.length - 1]
        // 去掉最后一段（文件名），其余作为文件夹路径
        // 同时过滤掉 SecureCRT 系统文件夹（__MACOSX、Default 等）
        const folderPath = parts.slice(0, -1).filter(p =>
          p && !p.startsWith('__') && p !== 'Sessions' && p !== 'Default'
        )
        results.push(parseSCRTIni(text, fileName, folderPath))
      }))

      setParsed(results.sort((a, b) => a.folderPath.join('/').localeCompare(b.folderPath.join('/'))))
    } catch (err) {
      alert('ZIP 解析失败，请确认文件格式正确')
    } finally {
      setLoading(false)
    }
  }

  const validRows = parsed.filter(r => r.valid)
  const errorRows = parsed.filter(r => !r.valid)

  // 按 folderPath 分组展示
  const grouped = validRows.reduce<Record<string, ParsedDevice[]>>((acc, d) => {
    const key = d.folderPath.join(' / ') || '（未归档）'
    acc[key] = [...(acc[key] ?? []), d]
    return acc
  }, {})

  const handleImport = () => {
    // 先建文件夹结构（addFolder 是同步的，但 folders 是快照，需要用可变 map 跟踪）
    const pathToId: Record<string, string> = {}

    const getOrCreate = (path: string[]): string => {
      const key = path.join('/')
      if (pathToId[key] !== undefined) return pathToId[key]
      let parentId = ''
      let curPath: string[] = []
      for (const seg of path) {
        curPath.push(seg)
        const curKey = curPath.join('/')
        if (pathToId[curKey] !== undefined) {
          parentId = pathToId[curKey]
        } else {
          const existing = folders.find(f => f.name === seg && f.parentId === parentId)
          if (existing) {
            parentId = existing.id
          } else {
            parentId = addFolder(seg, parentId)
          }
          pathToId[curKey] = parentId
        }
      }
      return parentId
    }

    importDevices(validRows.map(r => ({
      name: r.name,
      ip: r.ip,
      sshPort: r.port,
      username: r.username,
      password: '',
      vendor: r.vendor as any,
      model: '',
      version: '',
      tags: [r.connectType, '从SecureCRT导入'],
      remark: `从 SecureCRT 导入（${r.sourceFile}）`,
      folderId: r.folderPath.length > 0 ? getOrCreate(r.folderPath) : '',
      connectType: r.connectType,
    })))

    onClose()
    setParsed([])
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent style={{ maxWidth: 600 }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload size={18} />从 SecureCRT 导入会话
          </DialogTitle>
        </DialogHeader>

        {/* 模式切换 */}
        <div className="flex gap-2">
          {[
            { key: 'zip', label: 'ZIP 整包（推荐）', icon: <FolderOpen size={13} />, desc: '保留文件夹层级，自动同步区域管理' },
            { key: 'ini', label: '多个 .ini 文件', icon: <FileText size={13} />, desc: '平铺导入，不含文件夹结构' },
          ].map(tab => (
            <button key={tab.key} onClick={() => { setMode(tab.key as any); setParsed([]) }}
              className="flex-1 flex flex-col items-center gap-1 px-3 py-3 rounded-xl border text-xs font-medium transition-colors"
              style={{
                background: mode === tab.key ? '#FFF0F0' : 'white',
                borderColor: mode === tab.key ? '#FF3141' : '#E5E7EB',
                color: mode === tab.key ? '#FF3141' : '#555',
              }}>
              <span className="flex items-center gap-1.5">{tab.icon}{tab.label}</span>
              <span style={{ color: '#AAA', fontWeight: 400 }}>{tab.desc}</span>
            </button>
          ))}
        </div>

        {/* 说明 & 上传区 */}
        {mode === 'zip' ? (
          <div className="space-y-3">
            <div className="text-xs rounded-lg px-3 py-2 space-y-1" style={{ background: '#F5F5F5', color: '#666' }}>
              <p>在 macOS 打开 Finder，前往：</p>
              <code className="block px-2 py-1 rounded text-xs" style={{ background: '#E8E8E8', color: '#333' }}>
                ~/Library/Application Support/VanDyke/SecureCRT/Config/Sessions
              </code>
              <p>右键 <strong>Sessions 文件夹</strong> → 压缩「Sessions」→ 上传生成的 Sessions.zip</p>
            </div>
            <div
              className="border-2 border-dashed rounded-xl p-8 text-center cursor-pointer hover:border-red-300 transition-colors"
              style={{ borderColor: '#E5E7EB' }}
              onClick={() => zipRef.current?.click()}
            >
              <FolderOpen size={32} className="mx-auto mb-2" style={{ color: '#DDD' }} />
              <div className="text-sm" style={{ color: '#AAA' }}>
                {loading ? '正在解析 ZIP...' : '点击上传 Sessions.zip'}
              </div>
              <input ref={zipRef} type="file" accept=".zip" className="hidden" onChange={handleZip} />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs" style={{ color: '#888' }}>
              在 Sessions 文件夹中选中所有 .ini 文件上传（可多选，不含文件夹层级）
            </p>
            <div
              className="border-2 border-dashed rounded-xl p-8 text-center cursor-pointer hover:border-blue-300 transition-colors"
              style={{ borderColor: '#E5E7EB' }}
              onClick={() => iniRef.current?.click()}
            >
              <FileText size={32} className="mx-auto mb-2" style={{ color: '#DDD' }} />
              <div className="text-sm" style={{ color: '#AAA' }}>点击选择 .ini 文件（可多选）</div>
              <input ref={iniRef} type="file" accept=".ini" multiple className="hidden" onChange={handleIniFiles} />
            </div>
          </div>
        )}

        {/* 解析结果 */}
        {parsed.length > 0 && (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            <div className="flex items-center gap-3 text-sm">
              <span className="flex items-center gap-1 text-green-600">
                <CheckCircle size={13} />{validRows.length} 台有效
              </span>
              {errorRows.length > 0 && (
                <span className="flex items-center gap-1 text-red-500">
                  <AlertCircle size={13} />{errorRows.length} 个错误
                </span>
              )}
              {mode === 'zip' && Object.keys(grouped).length > 0 && (
                <span className="text-xs ml-auto" style={{ color: '#888' }}>
                  将创建 {Object.keys(grouped).filter(k => k !== '（未归档）').length} 个区域文件夹
                </span>
              )}
            </div>

            {/* 按文件夹分组展示 */}
            {mode === 'zip'
              ? Object.entries(grouped).map(([folder, devs]) => (
                  <div key={folder}>
                    <div className="flex items-center gap-1.5 text-xs font-medium py-1" style={{ color: '#666' }}>
                      <FolderOpen size={12} style={{ color: '#3B82F6' }} />{folder}
                      <span style={{ color: '#CCC' }}>({devs.length})</span>
                    </div>
                    {devs.map((d, i) => (
                      <div key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs mb-1"
                        style={{ background: '#F9FAFB', marginLeft: 16 }}>
                        <CheckCircle size={11} className="text-green-500 shrink-0" />
                        <span className="font-mono shrink-0">{d.ip}</span>
                        <span className="font-medium truncate">{d.name}</span>
                        <span className="shrink-0" style={{ color: '#AAA' }}>{d.vendor}</span>
                        <span className="shrink-0 text-xs px-1.5 py-0.5 rounded"
                          style={{ background: d.connectType === 'SSH' ? '#EFF6FF' : '#FFF7ED', color: d.connectType === 'SSH' ? '#3B82F6' : '#F59E0B' }}>
                          {d.connectType}
                        </span>
                      </div>
                    ))}
                  </div>
                ))
              : validRows.map((d, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs"
                    style={{ background: d.valid ? '#F0FDF4' : '#FEF2F2' }}>
                    {d.valid ? <CheckCircle size={11} className="text-green-500 shrink-0" /> : <AlertCircle size={11} className="text-red-500 shrink-0" />}
                    <span className="font-mono shrink-0">{d.ip}</span>
                    <span className="font-medium truncate">{d.name}</span>
                    {!d.valid && <span className="text-red-500 ml-auto">{d.error}</span>}
                  </div>
                ))
            }
            {errorRows.map((d, i) => (
              <div key={`err-${i}`} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs"
                style={{ background: '#FEF2F2' }}>
                <AlertCircle size={11} className="text-red-500 shrink-0" />
                <span className="font-medium truncate">{d.name || d.sourceFile}</span>
                <span className="text-red-500 ml-auto">{d.error}</span>
              </div>
            ))}

            <p className="text-xs" style={{ color: '#F59E0B' }}>
              ⚠ SecureCRT 不导出密码，导入后请在设备编辑中补填各设备密码
            </p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button onClick={handleImport} disabled={validRows.length === 0 || loading}>
            导入 {validRows.length} 台设备
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
