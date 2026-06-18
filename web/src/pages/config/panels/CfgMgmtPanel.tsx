import { useState } from 'react'
import { Copy, Download, CheckCircle2, AlertCircle, BookmarkPlus} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { downloadFile } from '@/utils/compose'
import { AddToConfigListDialog } from '@/components/AddToConfigListDialog'

/**
 * 配置文件管理 Panel
 * 来源：H3C S5570S-EI 配置指导 - 基础配置指导 第1章 配置文件管理
 * 操作：保存当前配置、指定下次启动文件、备份/恢复、恢复出厂设置
 */

type CfgAction = 'save' | 'backup' | 'restore' | 'startup' | 'rollback' | 'reset'

interface CfgMgmtConfig {
  action: CfgAction
  saveFile: string
  backupSrc: string
  backupDst: string
  startupMain: string
  startupBackup: string
  rollbackFile: string
  encrypted: boolean
}

function generateCli(c: CfgMgmtConfig): string {
  const lines: string[] = []

  switch (c.action) {
    case 'save':
      lines.push('# 保存当前配置到主用配置文件')
      lines.push(`save${c.saveFile ? ` ${c.saveFile}` : ''}`)
      break

    case 'backup':
      lines.push('# 备份配置文件到另一个位置')
      lines.push(`copy ${c.backupSrc || 'startup.cfg'} ${c.backupDst || 'backup.cfg'}`)
      break

    case 'restore':
      lines.push('# 从备份文件恢复配置（设为下次启动文件并重启生效）')
      lines.push('system-view')
      lines.push(` startup saved-configuration ${c.backupSrc || 'backup.cfg'}`)
      lines.push('quit')
      lines.push('# 验证设置')
      lines.push('display startup')
      lines.push('# 重启设备使配置生效')
      lines.push('# reboot')
      break

    case 'startup':
      lines.push('# 指定下次启动配置文件')
      lines.push('system-view')
      if (c.startupMain) lines.push(` startup saved-configuration ${c.startupMain}`)
      if (c.startupBackup) lines.push(` startup saved-configuration ${c.startupBackup} backup`)
      lines.push('quit')
      lines.push('display startup')
      break

    case 'rollback':
      lines.push('# 配置回滚（恢复到某个时间点的配置）')
      lines.push('system-view')
      lines.push(` configuration replace file ${c.rollbackFile || 'startup.cfg'}`)
      lines.push('quit')
      break

    case 'reset':
      lines.push('# ⚠️  恢复出厂设置（清除所有配置，谨慎操作！）')
      lines.push('reset saved-configuration')
      lines.push('# 确认后设备会清除配置文件，重启后以出厂配置启动')
      lines.push('# reboot')
      break
  }

  return lines.join('\n')
}

const DEFAULT: CfgMgmtConfig = {
  action: 'save', saveFile: '', backupSrc: 'startup.cfg', backupDst: 'backup.cfg',
  startupMain: 'startup.cfg', startupBackup: '', rollbackFile: '', encrypted: false,
}

const ACTION_LABELS: Record<CfgAction, string> = {
  save: '保存当前配置',
  backup: '备份配置文件',
  restore: '恢复配置文件',
  startup: '指定启动配置',
  rollback: '配置回滚',
  reset: '⚠️ 恢复出厂设置',
}

export default function CfgMgmtPanel() {
  const [cfg, setCfg] = useState<CfgMgmtConfig>(DEFAULT)
  const [copied, setCopied] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const update = (u: Partial<CfgMgmtConfig>) => setCfg(p => ({ ...p, ...u }))
  const cli = generateCli(cfg)
  const doCopy = () => { navigator.clipboard.writeText(cli); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div className="flex gap-4">
      <div className="flex-1 min-w-0 space-y-4">
        {/* 操作选择 */}
        <div className="rounded-xl border p-5" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: '#1A1A1A', borderBottom: '2px solid #FF3141', display: 'inline-block', paddingBottom: 4 }}>配置文件管理操作</h3>
          <div className="grid grid-cols-3 gap-2 mb-4">
            {(Object.entries(ACTION_LABELS) as [CfgAction, string][]).map(([key, label]) => (
              <button key={key} onClick={() => update({ action: key })}
                className="px-3 py-2 rounded-lg text-xs border text-left"
                style={cfg.action === key
                  ? { background: key === 'reset' ? '#FEF2F2' : 'linear-gradient(135deg,#FF3141,#FF6B35)', color: key === 'reset' ? '#DC2626' : 'white', borderColor: 'transparent' }
                  : { background: 'white', color: '#555', borderColor: '#E8E8E8' }}>
                {label}
              </button>
            ))}
          </div>

          {/* 动态表单 */}
          {cfg.action === 'save' && (
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>保存到文件名（留空使用当前启动文件）</div>
              <Input className="h-8 text-sm w-64" value={cfg.saveFile} onChange={e => update({ saveFile: e.target.value })} placeholder="startup.cfg（留空直接 save）" />
              <p className="text-xs mt-2" style={{ color: '#999' }}>直接执行 <code>save</code> 命令会将当前运行配置保存到主用启动文件</p>
            </div>
          )}

          {cfg.action === 'backup' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>源文件</div>
                <Input className="h-8 text-sm" value={cfg.backupSrc} onChange={e => update({ backupSrc: e.target.value })} placeholder="startup.cfg" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>目标文件名</div>
                <Input className="h-8 text-sm" value={cfg.backupDst} onChange={e => update({ backupDst: e.target.value })} placeholder="backup_20240101.cfg" />
              </div>
            </div>
          )}

          {cfg.action === 'restore' && (
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>要恢复的备份文件名</div>
              <Input className="h-8 text-sm w-64" value={cfg.backupSrc} onChange={e => update({ backupSrc: e.target.value })} placeholder="backup.cfg" />
              <p className="text-xs mt-2 flex items-center gap-1" style={{ color: '#F59E0B' }}>
                <AlertCircle size={11} />
                设置后需要执行 reboot 重启设备才能生效
              </p>
            </div>
          )}

          {cfg.action === 'startup' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>主用启动文件</div>
                <Input className="h-8 text-sm" value={cfg.startupMain} onChange={e => update({ startupMain: e.target.value })} placeholder="startup.cfg" />
              </div>
              <div>
                <div className="text-xs mb-1" style={{ color: '#999' }}>备用启动文件（可选）</div>
                <Input className="h-8 text-sm" value={cfg.startupBackup} onChange={e => update({ startupBackup: e.target.value })} placeholder="backup.cfg" />
              </div>
            </div>
          )}

          {cfg.action === 'rollback' && (
            <div>
              <div className="text-xs mb-1" style={{ color: '#999' }}>回滚目标文件</div>
              <Input className="h-8 text-sm w-64" value={cfg.rollbackFile} onChange={e => update({ rollbackFile: e.target.value })} placeholder="startup.cfg" />
              <p className="text-xs mt-2" style={{ color: '#999' }}>配置回滚会立即生效，不需要重启设备</p>
            </div>
          )}

          {cfg.action === 'reset' && (
            <div className="p-3 rounded-lg border" style={{ background: '#FEF2F2', borderColor: '#FECACA' }}>
              <p className="text-xs font-medium" style={{ color: '#DC2626' }}>⚠️ 危险操作！恢复出厂设置将清除所有配置文件！</p>
              <p className="text-xs mt-1" style={{ color: '#EF4444' }}>操作后需执行 reboot 命令重启，设备将以出厂默认配置启动</p>
            </div>
          )}
        </div>

        {/* 常用查看命令提示 */}
        <div className="rounded-xl border p-4" style={{ background: 'white', borderColor: '#F0F0F0' }}>
          <div className="text-xs font-medium mb-2" style={{ color: '#555' }}>常用查看命令</div>
          <div className="space-y-1 font-mono text-xs" style={{ color: '#374151' }}>
            <div><span style={{ color: '#6B7280' }}>查看当前配置：</span>display current-configuration</div>
            <div><span style={{ color: '#6B7280' }}>查看启动配置：</span>display saved-configuration</div>
            <div><span style={{ color: '#6B7280' }}>查看启动文件：</span>display startup</div>
            <div><span style={{ color: '#6B7280' }}>查看存储文件：</span>dir flash:</div>
          </div>
        </div>
      </div>

      <div className="w-80 shrink-0">
        <div className="rounded-xl border sticky top-0" style={{ background: '#0D1117', borderColor: '#30363D' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#30363D' }}>
            <h4 className="text-sm font-semibold" style={{ color: '#E6EDF3' }}>配置预览</h4>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-6 gap-1 text-xs" onClick={doCopy}>
                {copied ? <><CheckCircle2 size={10} className="text-green-500" />已复制</> : <><Copy size={10} />复制</>}
              </Button>
              <Button size="sm" className="h-6 gap-1 text-xs" onClick={() => downloadFile('cfgmgmt.cfg', cli)}>
                <Download size={10} />下载
              </Button>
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
          <pre className="text-xs p-4 font-mono leading-relaxed overflow-auto" style={{ maxHeight: 'calc(100vh - 280px)', background: '#0D1117', color: '#3FB950', fontFamily: '"JetBrains Mono",Menlo,Monaco,"Courier New",monospace' }}>
            {cli}
          </pre>
        </div>
      </div>

      <AddToConfigListDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        defaultName={`配置管理-配置`}
        configType={"配置管理"}
        vendor={"H3C"}
        content={cli}
      />
    </div>
  )
}