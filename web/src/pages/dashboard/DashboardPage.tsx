import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useDeviceStore } from '@/store/deviceStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Server,
  Wifi,
  FileText,
  Upload,
  ArrowRight,
  Cpu,
  Globe,
  Radio,
  CheckCircle,
  XCircle,
  Clock,
  Activity,
} from 'lucide-react'

const RECENT_ACTIVITIES = [
  { id: 1, type: 'config', desc: '为 核心交换机-01 生成了 VLAN 配置', time: '5 分钟前', icon: <Cpu size={14} />, color: 'text-blue-500' },
  { id: 2, type: 'deploy', desc: '向 接入交换机-B01 下发了端口配置', time: '32 分钟前', icon: <Upload size={14} />, color: 'text-green-500' },
  { id: 3, type: 'device', desc: '新增设备 汇聚交换机-02', time: '1 小时前', icon: <Server size={14} />, color: 'text-purple-500' },
  { id: 4, type: 'inspect', desc: '配置巡检发现 2 个异常项', time: '3 小时前', icon: <CheckCircle size={14} />, color: 'text-orange-500' },
  { id: 5, type: 'deploy', desc: '批量下发 ACL 配置到 5 台设备', time: '昨天 16:20', icon: <Upload size={14} />, color: 'text-green-500' },
]

export default function DashboardPage() {
  const navigate = useNavigate()
  const { devices } = useDeviceStore()

  const totalDevices = devices.length
  const onlineDevices = devices.filter(d => d.status === 'online').length
  const offlineDevices = devices.filter(d => d.status === 'offline').length

  const STATS = [
    {
      title: '设备总数',
      value: totalDevices,
      icon: <Server size={20} />,
      color: 'text-[#FF3141]',
      bg: 'bg-[#FFF2F3]',
      desc: `${onlineDevices} 台在线`,
      path: '/devices',
      highlight: true,
    },
    {
      title: '在线设备',
      value: onlineDevices,
      icon: <Wifi size={20} />,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      desc: `${offlineDevices} 台离线`,
      path: '/devices',
    },
    {
      title: '本周配置生成',
      value: 47,
      icon: <FileText size={20} />,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
      desc: '较上周 +12',
      path: '/config/generate',
    },
    {
      title: '待部署配置',
      value: 3,
      icon: <Upload size={20} />,
      color: 'text-orange-600',
      bg: 'bg-orange-50',
      desc: '等待人工复核',
      path: '/deploy',
    },
  ]

  const QUICK_ACTIONS = [
    { label: '配置生成', icon: <Cpu size={18} />, path: '/config/generate', desc: '厂商配置模块化生成' },
    { label: '设备管理', icon: <Server size={18} />, path: '/devices', desc: '管理网络设备信息' },
    { label: '配置部署', icon: <Upload size={18} />, path: '/deploy', desc: '审核并下发配置' },
    { label: 'IP 地址管理', icon: <Globe size={18} />, path: '/ip-management', desc: '规划管理 IP 地址' },
    { label: '批量 Ping', icon: <Radio size={18} />, path: '/batch-ping', desc: '检测设备连通性' },
    { label: '配置巡检', icon: <Activity size={18} />, path: '/inspect', desc: '对比基线检查配置' },
  ]

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#1A1A1A' }}>总览</h1>
        <p className="text-sm mt-0.5" style={{ color: '#999' }}>欢迎使用 NetOps Studio 网络设备管理平台</p>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STATS.map((stat, i) => (
          <div
            key={stat.title}
            className="rounded-xl cursor-pointer transition-all duration-200"
            style={{
              background: i === 0
                ? 'linear-gradient(135deg, #FF3141 0%, #FF6B35 100%)'
                : 'white',
              border: i === 0 ? 'none' : '1px solid #F0F0F0',
              boxShadow: i === 0
                ? '0 4px 16px rgba(255,49,65,0.25)'
                : '0 1px 3px rgba(0,0,0,0.04)',
              padding: '20px',
            }}
            onClick={() => navigate(stat.path)}
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-1px)'
              if (i !== 0) e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)'
              if (i !== 0) e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)'
            }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm" style={{ color: i === 0 ? 'rgba(255,255,255,0.8)' : '#999' }}>{stat.title}</p>
                <p className="text-3xl font-bold mt-1" style={{ color: i === 0 ? 'white' : '#1A1A1A' }}>{stat.value}</p>
                <p className="text-xs mt-1" style={{ color: i === 0 ? 'rgba(255,255,255,0.65)' : '#bbb' }}>{stat.desc}</p>
              </div>
              <div
                className="p-2.5 rounded-xl"
                style={{
                  background: i === 0 ? 'rgba(255,255,255,0.2)' : undefined,
                }}
              >
                <span className={i === 0 ? 'text-white' : stat.color}>{stat.icon}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 最近活动 */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">最近操作</CardTitle>
              <Button variant="ghost" size="sm" className="text-xs text-gray-400 h-7">
                查看全部 <ArrowRight size={12} className="ml-1" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {RECENT_ACTIVITIES.map((act) => (
                <div key={act.id} className="flex items-start gap-3">
                  <div className={`mt-0.5 ${act.color}`}>{act.icon}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-700 truncate">{act.desc}</p>
                    <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                      <Clock size={10} />
                      {act.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 设备状态摘要 */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">设备状态</CardTitle>
              <Button variant="ghost" size="sm" className="text-xs text-gray-400 h-7" onClick={() => navigate('/devices')}>
                管理 <ArrowRight size={12} className="ml-1" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {devices.slice(0, 5).map((dev) => (
                <div key={dev.id} className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{dev.name}</p>
                    <p className="text-xs text-gray-400 truncate">{dev.ip} · {dev.model}</p>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      dev.status === 'online'
                        ? 'border-green-200 text-green-600 bg-green-50'
                        : dev.status === 'offline'
                        ? 'border-red-200 text-red-600 bg-red-50'
                        : 'border-gray-200 text-gray-500 bg-gray-50'
                    }
                  >
                    {dev.status === 'online' ? '在线' : dev.status === 'offline' ? '离线' : '未知'}
                  </Badge>
                </div>
              ))}
              {devices.length === 0 && (
                <div className="text-center py-6 text-sm text-gray-400">
                  暂无设备，<span className="text-blue-500 cursor-pointer" onClick={() => navigate('/devices')}>立即添加</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 快速入口 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">快速入口</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.label}
                onClick={() => navigate(action.path)}
                className="flex flex-col items-center gap-2 p-4 rounded-xl border transition-all group"
                style={{ borderColor: '#F0F0F0', background: 'white' }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = '#FF3141'
                  e.currentTarget.style.background = '#FFF2F3'
                  e.currentTarget.style.transform = 'translateY(-2px)'
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(255,49,65,0.12)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = '#F0F0F0'
                  e.currentTarget.style.background = 'white'
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                <div
                  className="p-2.5 rounded-xl transition-colors"
                  style={{ background: '#F5F5F5' }}
                >
                  <span style={{ color: '#666' }}>{action.icon}</span>
                </div>
                <span className="text-xs font-medium" style={{ color: '#333' }}>{action.label}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
