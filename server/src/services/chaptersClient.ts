// 章节目录 client — 加载某个 model/version 下的全部章节元数据
// V6.5: 加 fallback 到 skill dist 缓存（H3C_SKILL_DIR/dist/sync-{model}-{version}.json）
import fs from 'node:fs';
import path from 'node:path';
import { loadFromSkillCache } from './skillCacheClient.js';

export interface Subtopic {
  no: string;
  title: string;
  url: string;
  matches_subsystems: string[];
  status: 'ready' | 'partial' | 'pending';
  status_label: string;
  status_note: string;
  cmd_count: number;
  scenario_count: number;
}

export interface Chapter {
  no: string;
  title: string;
  subsystem_tag: string;
  subsystems: string[];
  config_guide_url: string;
  has_commands: boolean;
  has_scenarios: boolean;
  cmd_count: number;
  scenario_count: number;
  status: 'ready' | 'partial' | 'pending';
  status_label: string;
  status_note: string;
  subtopics: Subtopic[];
}

export interface ChapterCatalog {
  vendor: string;
  model_family: string;
  models: string[];
  version: string;
  release_label: string;
  source_catalog_url: string;
  url_base: string;
  chapters: Chapter[];
  /** V6.5: 'curated'=人工精修 / 'skill_cache'=skill 自动 */
  source?: 'curated' | 'skill_cache';
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const cache = new Map<string, ChapterCatalog>();

/** 当前可用的目录文件：按 version 索引（多 model 共享同一份 family 数据） */
const CATALOG_FILES: Record<string, string> = {
  R6636: 'chapters-R6636.json',
};

export function getCatalog(model: string, version: string): ChapterCatalog {
  const key = `${model}|${version}`;
  const cached = cache.get(key);
  if (cached) return cached;

  // 1) 优先：skill 自动缓存（真实抓取，31 章节，数据完整）
  const fromSkill = loadFromSkillCache(model, version);
  if (fromSkill) {
    fromSkill.source = 'skill_cache';
    cache.set(key, fromSkill);
    return fromSkill;
  }

  // 2) fallback：人工精修版（server/data/chapters-{version}.json）
  const fname = CATALOG_FILES[version];
  if (fname) {
    const fpath = path.join(DATA_DIR, fname);
    if (fs.existsSync(fpath)) {
      const raw = JSON.parse(fs.readFileSync(fpath, 'utf-8')) as ChapterCatalog;
      if (raw.models.includes(model)) {
        cache.set(key, raw);
        raw.source = 'curated';
        return raw;
      }
    }
  }

  // 3) 未收录 → 抛错，前端引导用户点同步
  throw new Error(
    `当前未收录 ${model} / ${version} 的章节目录。可点击「同步」按钮从 H3C 官网抓取。`,
  );
}

/** 清缓存（sync 完成后调用，强制下次重新读 dist） */
export function invalidateCatalogCache(model?: string, version?: string) {
  if (model && version) cache.delete(`${model}|${version}`);
  else cache.clear();
}

/** 仅返回 status 统计，供 mini 看板使用 */
export function getCoverageStats(model: string, version: string) {
  const cat = getCatalog(model, version);
  const stats = { total: cat.chapters.length, ready: 0, partial: 0, pending: 0 };
  for (const c of cat.chapters) stats[c.status]++;
  return stats;
}
