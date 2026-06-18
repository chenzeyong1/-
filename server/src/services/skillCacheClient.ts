// skillCacheClient — 调 h3c-config-helper skill 的 sync_model.py
// 读 dist/sync-{model}-{version}.json 并适配为 ChapterCatalog 格式
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { Chapter, ChapterCatalog, Subtopic } from './chaptersClient.js';

const execFileAsync = promisify(execFile);

const SKILL_DIR =
  process.env.H3C_SKILL_DIR ||
  path.join(os.homedir(), '.codeflicker/remote-skills/h3c-config-helper');
const PYTHON = path.join(SKILL_DIR, '.venv/bin/python');
const SYNC_SCRIPT = path.join(SKILL_DIR, 'scripts/sync_model.py');
const DIST_DIR = path.join(SKILL_DIR, 'dist');

// skill 输出格式
interface SkillSubtopic {
  no: string;
  title: string;
  url: string;
  html_size?: number;
  parsed?: boolean;
  scenario_count?: number;
  status: 'ready' | 'partial' | 'pending';
  status_label?: string;
  status_note?: string;
  local_path?: string;
}
interface SkillSyncResult {
  meta: {
    model: string;
    version: string;
    generated_at: string;
    catalog_url?: string;
    family?: string;
    config_guide_book?: string;
    resolved_via?: string;
  };
  summary: { total: number; ready: number; partial: number; pending: number; failed: number };
  subtopics: SkillSubtopic[];
}

function distPath(model: string, version: string): string {
  return path.join(DIST_DIR, `sync-${model}-${version}.json`);
}

function adapt(raw: SkillSyncResult, model: string): ChapterCatalog {
  // 平铺：每个 skill subtopic → 1 个 Chapter
  const chapters: Chapter[] = raw.subtopics.map((s) => ({
    no: s.no,
    title: s.title,
    subsystem_tag: '',
    subsystems: [],
    config_guide_url: s.url,
    has_commands: !!s.parsed,
    has_scenarios: (s.scenario_count ?? 0) > 0,
    cmd_count: 0,
    scenario_count: s.scenario_count ?? 0,
    status: s.status,
    status_label:
      s.status_label || (s.status === 'ready' ? '已支持' : s.status === 'partial' ? '部分支持' : '待导入'),
    status_note: s.status_note || '',
    subtopics: [] as Subtopic[],
  }));

  return {
    vendor: 'H3C',
    model_family: raw.meta.family || '',
    models: [model],
    version: raw.meta.version,
    release_label: raw.meta.config_guide_book || raw.meta.version,
    source_catalog_url: raw.meta.catalog_url || '',
    url_base: raw.meta.catalog_url?.replace(/\/00$/, '/') || '',
    chapters,
  };
}

/** 读 skill dist 缓存。命中返回 ChapterCatalog，未命中返回 null */
export function loadFromSkillCache(model: string, version: string): ChapterCatalog | null {
  const fpath = distPath(model, version);
  if (!fs.existsSync(fpath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(fpath, 'utf-8')) as SkillSyncResult;
    return adapt(raw, model);
  } catch (e: any) {
    console.error(`[skillCacheClient] 解析 ${fpath} 失败:`, e.message);
    return null;
  }
}

/** 检查依赖是否就绪 */
export function checkSkillReady(): { ok: boolean; reason?: string } {
  if (!fs.existsSync(PYTHON)) return { ok: false, reason: `Python venv 不存在: ${PYTHON}` };
  if (!fs.existsSync(SYNC_SCRIPT)) return { ok: false, reason: `sync_model.py 不存在: ${SYNC_SCRIPT}` };
  return { ok: true };
}

/** 触发完整 sync_model.py（阻塞，2 min 内）。返回 catalog 已就绪状态 */
export async function syncFromSkill(
  model: string,
  version: string,
  opts: { force?: boolean; timeoutMs?: number } = {},
): Promise<{ ok: boolean; summary?: any; durationMs: number; stderr?: string }> {
  const ready = checkSkillReady();
  if (!ready.ok) {
    return { ok: false, durationMs: 0, stderr: ready.reason };
  }

  const args = ['scripts/sync_model.py', '--model', model, '--version', version, '--sleep', '2'];
  if (opts.force) args.push('--force');

  const startedAt = Date.now();
  try {
    const { stdout } = await execFileAsync(PYTHON, args, {
      cwd: SKILL_DIR,
      timeout: opts.timeoutMs ?? 5 * 60 * 1000,
      maxBuffer: 20 * 1024 * 1024,
    });
    const summary = JSON.parse(stdout.trim());
    return { ok: true, summary, durationMs: Date.now() - startedAt };
  } catch (e: any) {
    return {
      ok: false,
      durationMs: Date.now() - startedAt,
      stderr: e.stderr?.toString?.() || e.message,
    };
  }
}

// ─── FormSchema 类型 ───────────────────────────────────────────
export interface IntentParam {
  name: string;
  label: string;
  type: 'string' | 'number' | 'password' | 'select' | 'interface';
  placeholder?: string;
  required: boolean;
  options?: string[];
  range?: string;
}

export interface ConfigIntent {
  id: string;
  label: string;
  description: string;
  params: IntentParam[];
  commands: string[];
  keywords: string[];
}

export interface ChapterFormSchema {
  chapter_no: string;
  chapter_title: string;
  has_intents: boolean;
  source_url?: string;
  intents: ConfigIntent[];
}

export interface FormSchema {
  meta: { model: string; version: string; generated_by: string; total_chapters: number };
  chapters: ChapterFormSchema[];
}

function formSchemaPath(model: string, version: string): string {
  return path.join(DIST_DIR, `form_schema-${model}-${version}.json`);
}

/** 读取 form_schema（AI 预生成的配置意图知识库）。未找到返回 null */
export function loadFormSchema(model: string, version: string): FormSchema | null {
  const fpath = formSchemaPath(model, version);
  if (!fs.existsSync(fpath)) return null;
  try {
    return JSON.parse(fs.readFileSync(fpath, 'utf-8')) as FormSchema;
  } catch (e: any) {
    console.error(`[skillCacheClient] 解析 form_schema ${fpath} 失败:`, e.message);
    return null;
  }
}

// ─── Books Catalog 类型（多分册结构）───────────────────────────────
export interface BookChapter {
  no: string;
  title: string;
  url: string;
}

export interface Book {
  vol: string;
  title: string;
  catalog_url?: string;
  chapters: BookChapter[];
}

export interface BooksCatalog {
  meta: {
    model: string;
    version: string;
    family?: string;
    config_guide_book?: string;
    base_catalog_url?: string;
    source?: string;
    total_books: number;
    total_chapters: number;
  };
  books: Book[];
}

function booksCatalogPath(model: string, version: string): string {
  return path.join(DIST_DIR, `books-${model}-${version}.json`);
}

/** 读取多分册目录（books-{model}-{version}.json）。未找到返回 null */
export function loadBooksCatalog(model: string, version: string): BooksCatalog | null {
  const fpath = booksCatalogPath(model, version);
  if (!fs.existsSync(fpath)) return null;
  try {
    return JSON.parse(fs.readFileSync(fpath, 'utf-8')) as BooksCatalog;
  } catch (e: any) {
    console.error(`[skillCacheClient] 解析 books ${fpath} 失败:`, e.message);
    return null;
  }
}

/** 列出 skill 已缓存的所有 model+version */
export function listSkillCachedTargets(): Array<{ model: string; version: string }> {
  if (!fs.existsSync(DIST_DIR)) return [];
  const out: Array<{ model: string; version: string }> = [];
  for (const fname of fs.readdirSync(DIST_DIR)) {
    const m = fname.match(/^sync-(.+)-([^-]+)\.json$/);  // 贪婪：model 可含 -，version 不含
    if (m) out.push({ model: m[1], version: m[2] });
  }
  return out;
}
