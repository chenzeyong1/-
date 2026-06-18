# 多厂商配置生成平台 — 知识包架构

## 目标

把"设备知识"和"平台逻辑"彻底解耦，新增任何厂商/型号/版本只需添加知识包文件，平台代码不改。

## 知识包目录结构

```
server/data/registry/
├── H3C/
│   ├── S5560X-EI/
│   │   └── R6636/
│   │       ├── meta.json          ← 型号元信息
│   │       ├── commands.json      ← 命令字典（原 h3c-index-R6636.json）
│   │       └── chapters.json      ← 章节目录（原 chapters-R6636.json）
│   ├── S5570S-EI/
│   │   └── R11xx/
│   │       ├── meta.json
│   │       ├── commands.json      ← 待提取
│   │       └── chapters.json      ← 待补全
│   └── S6520X-EI/
│       └── R6636/
│           └── meta.json          ← 共享 S5560 知识包（alias）
├── Cisco/                         ← 未来扩展
│   └── Catalyst9300/
└── Huawei/                        ← 未来扩展
    └── CE6870/
```

## meta.json 规范

```json
{
  "vendor": "H3C",
  "vendor_display": "新华三",
  "family": "S5000系列",
  "model": "S5560X-EI",
  "model_aliases": ["S6520X-EI", "S6520-SI", "S5560X-HI", "S5000-EI", "MS4600"],
  "version": "R6636",
  "cli_os": "Comware V7",
  "doc_base_url": "https://www.h3c.com/cn/",
  "commands_file": "commands.json",
  "chapters_file": "chapters.json",
  "guide_files": ["guide-vlan.json"],
  "coverage": {
    "subsystems": ["VLAN", "Interface", "FTP", "ARP", "DHCP"],
    "command_count": 52,
    "chapter_count": 16
  },
  "built_at": "2026-05-29T18:22:10+08:00",
  "notes": ""
}
```

## 加载逻辑

```
knowledgeRegistry.resolve(vendor?, model, version)
  → 扫描 registry/{vendor}/{model}/{version}/meta.json
  → 按 model_aliases 模糊匹配
  → 返回 KnowledgePack { meta, commands, chapters, guides }
```

## 迁移步骤

1. 创建 registry 目录结构
2. 移动现有数据文件到对应路径
3. 生成 meta.json
4. 重写 skillClient.ts → knowledgeRegistry.ts (向后兼容旧接口)
5. 重写 chaptersClient.ts 指向 registry
6. 更新前端 /targets API 返回完整 registry 列表
