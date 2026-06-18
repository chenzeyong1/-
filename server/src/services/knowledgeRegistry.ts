// knowledgeRegistry.ts
// 多厂商知识包注册中心 — 替代原 skillClient.ts + chaptersClient.ts 的硬编码加载逻辑
//
// 目录结构:
//   data/registry/{vendor}/{model}/{version}/meta.json
//                                           /commands.json
//                                           /chapters.json
//                                           /guide-*.json
//
// 新增设备：只需在 registry 目录下按规范添加文件，代码不改

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REGISTRY_DIR = path.resolve(__dirname, '../../data/registry');

// ─── 类型定义 ──────────────────────────────────────────

export interface KnowledgeMeta {
  vendor: string;
  vendor_display: string;
  family: string;
  model: string;
  model_aliases: string[];
  version: string;
  cli_os: string;
  doc_base_url: string;
  commands_file: string | null;
  chapters_file: string | null;
  guide_files: string[];
  coverage: {
    subsystems: string[];
    command_count: number;
    chapter_count: number;
  };
  built_at: string | null;
  notes: string;
}

export interface KnowledgePack {
  meta: KnowledgeMeta;
  pack_dir: string;
  commands: any | null;    // IndexFile 结构
  chapters: any | null;   // ChapterCatalog 结构
  guides: Record<string, any>;
}

export interface TargetInfo {
  vendor: string;
  vendor_display: string;
  model: string;
  model_aliases: string[];
  version: string;
  cli_os: string;
  has_commands: boolean;
  command_count: number;
  chapter_count: number;
}

// ─── 扫描注册表 ────────────────────────────────────────

let _registryTargets: TargetInfo[] | null = null;

/** 扫描 registry 目录，返回所有可用目标 */
export function listRegistryTargets(): TargetInfo[] {
  if (_registryTargets) return _registryTargets;

  const targets: TargetInfo[] = [];

  if (!fs.existsSync(REGISTRY_DIR)) {
    console.warn(`[registry] REGISTRY_DIR not found: ${REGISTRY_DIR}`);
    return targets;
  }

  const vendors = fs.readdirSync(REGISTRY_DIR).filter(
    (v) => fs.statSync(path.join(REGISTRY_DIR, v)).isDirectory()
  );

  for (const vendor of vendors) {
    const vendorDir = path.join(REGISTRY_DIR, vendor);
    const models = fs.readdirSync(vendorDir).filter(
      (m) => fs.statSync(path.join(vendorDir, m)).isDirectory()
    );

    for (const model of models) {
      const modelDir = path.join(vendorDir, model);
      const versions = fs.readdirSync(modelDir).filter(
        (v) => fs.statSync(path.join(modelDir, v)).isDirectory()
      );

      for (const version of versions) {
        const metaPath = path.join(modelDir, version, 'meta.json');
        if (!fs.existsSync(metaPath)) continue;

        try {
          const meta: KnowledgeMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
          targets.push({
            vendor: meta.vendor,
            vendor_display: meta.vendor_display,
            model: meta.model,
            model_aliases: meta.model_aliases || [],
            version: meta.version,
            cli_os: meta.cli_os,
            has_commands: !!meta.commands_file,
            command_count: meta.coverage.command_count,
            chapter_count: meta.coverage.chapter_count,
          });
        } catch (e) {
          console.warn(`[registry] Failed to parse meta: ${metaPath}`, e);
        }
      }
    }
  }

  _registryTargets = targets;
  return targets;
}

// ─── 知识包解析（按 model + version 查找，支持 alias 模糊匹配） ────

const packCache = new Map<string, KnowledgePack>();

/** 找到某个 model+version 对应的 pack_dir */
function findPackDir(model: string, version: string): string | null {
  const modelNorm = model.toUpperCase().replace(/[\s-]/g, '');

  if (!fs.existsSync(REGISTRY_DIR)) return null;

  const vendors = fs.readdirSync(REGISTRY_DIR).filter(
    (v) => fs.statSync(path.join(REGISTRY_DIR, v)).isDirectory()
  );

  for (const vendor of vendors) {
    const vendorDir = path.join(REGISTRY_DIR, vendor);
    const models = fs.readdirSync(vendorDir).filter(
      (m) => fs.statSync(path.join(vendorDir, m)).isDirectory()
    );

    for (const m of models) {
      const versionDir = path.join(vendorDir, m, version);
      if (!fs.existsSync(versionDir)) continue;

      const metaPath = path.join(versionDir, 'meta.json');
      if (!fs.existsSync(metaPath)) continue;

      try {
        const meta: KnowledgeMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        const allModels = [meta.model, ...(meta.model_aliases || [])].map(
          (x) => x.toUpperCase().replace(/[\s-]/g, '')
        );
        // 精确匹配 or 包含匹配
        if (allModels.some((am) => am === modelNorm || am.includes(modelNorm) || modelNorm.includes(am.slice(0, 6)))) {
          return versionDir;
        }
      } catch {
        // ignore
      }
    }
  }
  return null;
}

/** 加载知识包（懒加载 + 内存缓存） */
export function loadKnowledgePack(model: string, version: string): KnowledgePack {
  const cacheKey = `${model}|${version}`;
  if (packCache.has(cacheKey)) return packCache.get(cacheKey)!;

  const packDir = findPackDir(model, version);
  if (!packDir) {
    throw new Error(`No knowledge pack found for model=${model} version=${version}. Available: ${listRegistryTargets().map(t => `${t.model}@${t.version}`).join(', ')}`);
  }

  const metaPath = path.join(packDir, 'meta.json');
  const meta: KnowledgeMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));

  // 加载命令字典
  let commands: any | null = null;
  if (meta.commands_file) {
    const cmdPath = path.join(packDir, meta.commands_file);
    if (fs.existsSync(cmdPath)) {
      commands = JSON.parse(fs.readFileSync(cmdPath, 'utf-8'));
    }
  }

  // 加载章节目录
  let chapters: any | null = null;
  if (meta.chapters_file) {
    const chPath = path.join(packDir, meta.chapters_file);
    if (fs.existsSync(chPath)) {
      chapters = JSON.parse(fs.readFileSync(chPath, 'utf-8'));
    }
  }

  // 加载向导文件
  const guides: Record<string, any> = {};
  for (const gf of meta.guide_files) {
    const gPath = path.join(packDir, gf);
    if (fs.existsSync(gPath)) {
      const guideId = gf.replace(/^guide-/, '').replace(/\.json$/, '');
      guides[guideId] = JSON.parse(fs.readFileSync(gPath, 'utf-8'));
    }
  }

  const pack: KnowledgePack = { meta, pack_dir: packDir, commands, chapters, guides };
  packCache.set(cacheKey, pack);
  return pack;
}

/** 使 registry 缓存失效（热更新） */
export function invalidateRegistry(): void {
  _registryTargets = null;
  packCache.clear();
}

// ─── 向后兼容：替代 skillClient 的 query / list / validate ──────────

export function queryFromRegistry(opts: {
  model: string;
  version: string;
  intent?: string;
  subsystem?: string;
  keyword?: string;
  limit?: number;
}) {
  const { model, version, intent = '', subsystem = '', keyword = '', limit = 20 } = opts;
  const pack = loadKnowledgePack(model, version);

  if (!pack.commands) {
    return {
      vendor: pack.meta.vendor,
      model_family: pack.meta.family,
      models: [pack.meta.model, ...pack.meta.model_aliases],
      version: pack.meta.version,
      query: { intent, subsystem, keyword },
      match_count: 0,
      commands: [],
      doc_references: [],
    };
  }

  const allCmds: any[] = pack.commands.commands || [];
  const q = `${intent} ${subsystem} ${keyword}`.toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored = allCmds.map((cmd: any) => {
    let score = 0;
    const haystack = (
      cmd.command_name + ' ' + cmd.command_template + ' ' +
      cmd.description + ' ' + (cmd.intent_tags || []).join(' ')
    ).toLowerCase();
    for (const tk of tokens) {
      if (haystack.includes(tk)) score += 3;
      if (cmd.command_name.toLowerCase().includes(tk)) score += 5;
    }
    if (subsystem && cmd.subsystem?.toLowerCase() === subsystem.toLowerCase()) score += 4;
    return { cmd, score };
  });

  const matched = scored
    .filter((s) => !q.trim() || s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.cmd);

  return {
    vendor: pack.meta.vendor,
    model_family: pack.meta.family,
    models: [pack.meta.model, ...pack.meta.model_aliases],
    version: pack.meta.version,
    query: { intent, subsystem, keyword },
    match_count: matched.length,
    commands: matched,
    doc_references: [],
  };
}
