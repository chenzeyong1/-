import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Settings, Server, Bell, Shield, Info } from 'lucide-react'

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">设置</h1>
        <p className="text-sm text-gray-500 mt-0.5">平台配置与偏好设置</p>
      </div>

      {/* AI 引擎配置 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Server size={16} className="text-blue-600" /> AI 引擎配置
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>OpenAI API Key</Label>
            <Input type="password" placeholder="sk-..." className="font-mono" />
            <p className="text-xs text-gray-400">留空使用 Mock 模式演示</p>
          </div>
          <div className="space-y-1.5">
            <Label>API Base URL</Label>
            <Input placeholder="https://api.openai.com/v1" />
          </div>
          <div className="space-y-1.5">
            <Label>模型</Label>
            <Input placeholder="gpt-4o" defaultValue="gpt-4o" />
          </div>
          <Button size="sm">保存配置</Button>
        </CardContent>
      </Card>

      <Separator />

      {/* SSH 全局配置 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield size={16} className="text-green-600" /> SSH 连接设置
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>连接超时（秒）</Label>
            <Input type="number" defaultValue={10} className="w-24" />
          </div>
          <div className="space-y-1.5">
            <Label>命令超时（秒）</Label>
            <Input type="number" defaultValue={30} className="w-24" />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label>严格主机验证</Label>
              <p className="text-xs text-gray-400 mt-0.5">验证 SSH Host Key（正式环境推荐开启）</p>
            </div>
            <Switch defaultChecked={false} />
          </div>
        </CardContent>
      </Card>

      <Separator />

      {/* 关于 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Info size={16} className="text-gray-500" /> 关于
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">版本</span>
            <Badge variant="secondary">v2.0.0</Badge>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">平台</span>
            <span className="text-gray-700">NetOps Studio</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">技术栈</span>
            <span className="text-gray-700">React + Vite + shadcn/ui</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
