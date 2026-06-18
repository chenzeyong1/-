const VENDOR_NAMES: Record<string, string> = {
  huawei: '华为', sangfor: '山石', ruijie: '锐捷', maipu: '迈普',
}

export default function PlaceholderPanel({ vendor }: { vendor: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="text-4xl mb-4">🚧</div>
      <h3 className="text-base font-semibold mb-1" style={{ color: '#1A1A1A' }}>
        {VENDOR_NAMES[vendor] ?? vendor} 配置开发中
      </h3>
      <p className="text-sm" style={{ color: '#999' }}>当前支持华三（H3C）配置生成，其他厂商即将上线</p>
    </div>
  )
}
