// /autocode/server/src/utils/h3cSkillClient.ts
//
// H3C 配置助手客户端 - 纯 TS 实现版本
// 直接读取 index.json 内存检索，无 Python / 无 subprocess。
//
// 数据来源：h3c-config-helper Skill 在开发机生成的 index.json
// 数据加载路径：环境变量 H3C_INDEX_PATH，默认 /autocode/server/data/h3c/h3c-index-R6636.json
//
// 暴露 3 个方法：query / list / validate（与原 Python CLI 等价）

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============ 类型定义 ============

export interface AtomicCommand {
  id: string;
  vendor: string;
  model: string[];
  version: string;
  chapter_no: string;
  command_name: string;
  command_template: string;
  undo_command: string | null;
  context: string;
  description: string;
  default_value: string;
  placeholders: Array<{
    name: string;
    description: string;
    range?: [number, number];
  }>;
  usage_guide: string;
  examples: string[];
  example_comments: string[];
  validation: ValidationRule[];
  doc_anchor: {
    source_file: string;
    section_title: string;
    command_no: string;
    url: string;
  };
  subsystem: string;
  intent_tags: string[];
}

export type ValidationRule =
  | { type: 'range_check'; param: string; min: number; max: number; message?: string }
  | { type: 'reserved_check'; param: string; reserved: (string | number)[]; message?: string }
  | { type: 'regex_match'; param: string; pattern: string; message?: string }
  | { type: 'dependency_check'; param: string; depends_on: string; message?: string };

export interface IndexFile {
  meta: {
    vendor: string;
    model_family: string;
    models: string[];
    version: string;
    built_at: string;
    total: number;
  };
  commands: AtomicCommand[];
  unparsed: string[];
}

export interface QueryOptions {
  model: string;
  version: string;
  intent?: string;
  subsystem?: string;
  keyword?: string;
  limit?: number;
}

export interface QueryResult {
  vendor: string;
  model_family: string;
  models: string[];
  version: string;
  query: { intent: string; subsystem: string; keyword: string };
  match_count: number;
  commands: AtomicCommand[];
  doc_references: Array<{
    title: string;
    type: string;
    source_url: string;
  }>;
}

export interface ValidationResult {
  command_id: string;
  command_name: string;
  params: Record<string, unknown>;
  ok: boolean;
  results: Array<{
    param: string;
    rule: string;
    ok: boolean;
    message: string;
  }>;
}

// ============ 索引加载（懒加载 + 缓存） ============

const DEFAULT_INDEX_PATH =
  process.env.H3C_INDEX_PATH ||
  path.join(__dirname, '../../data/h3c-index-R6636.json');

const indexCache = new Map<string, IndexFile>();

function loadIndex(indexPath = DEFAULT_INDEX_PATH): IndexFile {
  if (indexCache.has(indexPath)) {
    return indexCache.get(indexPath)!;
  }
  if (!fs.existsSync(indexPath)) {
    throw new Error(
      `H3C index not found at ${indexPath}. Set H3C_INDEX_PATH env var to override.`,
    );
  }
  const data: IndexFile = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
  indexCache.set(indexPath, data);
  return data;
}

/** 列出所有可用的 (model, version) 组合（多型号共享 family 时各自展开） */
export function listAvailableTargets(): Array<{
  vendor: string;
  model: string;
  version: string;
}> {
  // 当前阶段只有一份索引，未来多文件时遍历目录
  const idx = loadIndex();
  return idx.meta.models.map(m => ({
    vendor: idx.meta.vendor,
    model: m,
    version: idx.meta.version,
  }));
}

/** 根据 model 模糊匹配到对应索引（"5560" -> S5560X-EI 共享语料） */
function resolveIndex(model: string, version: string): IndexFile {
  const idx = loadIndex();
  const modelNorm = model.toUpperCase().replace(/\s+/g, '');
  const models = idx.meta.models.map(m => m.toUpperCase());

  if (idx.meta.version !== version) {
    throw new Error(
      `Version mismatch: requested ${version}, index has ${idx.meta.version}`,
    );
  }
  if (
    models.includes(modelNorm) ||
    models.some(m => m.includes(modelNorm)) ||
    idx.meta.model_family.toUpperCase().includes(modelNorm)
  ) {
    return idx;
  }
  throw new Error(`Model not found: ${model} (available: ${models.join(', ')})`);
}

// ============ 检索核心 ============

/**
 * 中文 + 英文混合分词（轻量版，不引入 jieba）。
 * 策略：
 *   - 英文/数字按 \w 切
 *   - 中文按 1~3 字滑窗 + 整串
 */
function tokenize(text: string): string[] {
  const t = text.toLowerCase();
  const out = new Set<string>();
  out.add(t);
  // 英文 + 数字
  for (const m of t.matchAll(/[a-z0-9-]+/g)) out.add(m[0]);
  // 中文滑窗
  const cn = t.replace(/[^\u4e00-\u9fa5]/g, ' ');
  for (const seg of cn.split(/\s+/)) {
    if (!seg) continue;
    for (let n = 1; n <= 3; n++) {
      for (let i = 0; i + n <= seg.length; i++) {
        out.add(seg.substring(i, i + n));
      }
    }
  }
  return [...out].filter(s => s.length > 0);
}

function scoreCommand(c: AtomicCommand, tokens: string[], keyword: string): number {
  let score = 0;
  const cmdName = c.command_name.toLowerCase();
  const tagText = (c.intent_tags || []).join(' ').toLowerCase();
  const haystack = (
    c.command_name +
    ' ' +
    (c.description || '') +
    ' ' +
    (c.intent_tags || []).join(' ') +
    ' ' +
    (c.subsystem || '')
  ).toLowerCase();

  for (const tok of tokens) {
    if (!tok) continue;
    if (haystack.includes(tok)) {
      if (tagText.includes(tok)) score += 5;
      else if (cmdName.includes(tok)) score += 4;
      else score += 1;
    }
  }
  if (keyword) {
    const kw = keyword.toLowerCase();
    if (cmdName.includes(kw)) score += 10;
    else if (haystack.includes(kw)) score += 2;
  }
  return score;
}

// ============ 公共 API ============

/** query 检索命令片段 */
export function query(opts: QueryOptions): QueryResult {
  const { model, version, intent = '', subsystem = '', keyword = '', limit = 20 } = opts;
  const idx = resolveIndex(model, version);

  const tokens = intent ? tokenize(intent) : [];
  const subLc = subsystem.toLowerCase();

  let scored: Array<{ cmd: AtomicCommand; score: number }> = [];
  for (const c of idx.commands) {
    if (subsystem && (c.subsystem || '').toLowerCase() !== subLc) continue;
    let score = scoreCommand(c, tokens, keyword);
    if (!intent && !keyword) score = 1; // 全列模式
    if (score > 0) scored.push({ cmd: c, score });
  }
  scored.sort((a, b) => b.score - a.score || a.cmd.chapter_no.localeCompare(b.cmd.chapter_no));
  const top = scored.slice(0, limit).map(x => x.cmd);

  // 去重收集 doc_references
  const docRefs = new Map<string, { title: string; type: string; source_url: string }>();
  for (const c of top) {
    const a = c.doc_anchor;
    if (a?.url && !docRefs.has(a.url)) {
      docRefs.set(a.url, {
        title: a.section_title,
        type: 'command_ref',
        source_url: a.url,
      });
    }
  }

  return {
    vendor: idx.meta.vendor,
    model_family: idx.meta.model_family,
    models: idx.meta.models,
    version: idx.meta.version,
    query: { intent, subsystem, keyword },
    match_count: top.length,
    commands: top,
    doc_references: [...docRefs.values()],
  };
}

/** list 列出全部命令的简览（id / name / subsystem / context） */
export function list(opts: { model: string; version: string }): {
  meta: IndexFile['meta'];
  commands: Array<Pick<AtomicCommand, 'id' | 'command_name' | 'subsystem' | 'context'>>;
} {
  const idx = resolveIndex(opts.model, opts.version);
  return {
    meta: idx.meta,
    commands: idx.commands.map(c => ({
      id: c.id,
      command_name: c.command_name,
      subsystem: c.subsystem,
      context: c.context,
    })),
  };
}

/** validate 校验命令参数 */
export function validate(opts: {
  model: string;
  version: string;
  id: string;
  params: Record<string, unknown>;
}): ValidationResult {
  const idx = resolveIndex(opts.model, opts.version);
  const target = idx.commands.find(c => c.id === opts.id || c.command_name === opts.id);
  if (!target) {
    throw new Error(`Command not found: ${opts.id}`);
  }
  const results = (target.validation || []).map(rule => evaluateRule(rule, opts.params));
  const ok = results.every(r => r.ok);
  return {
    command_id: target.id,
    command_name: target.command_name,
    params: opts.params,
    ok,
    results,
  };
}

function evaluateRule(rule: ValidationRule, params: Record<string, unknown>) {
  const val = params[rule.param];
  if (val === undefined) {
    return { param: rule.param, rule: rule.type, ok: true, message: '' };
  }
  switch (rule.type) {
    case 'range_check': {
      const n = Number(val);
      const ok = !isNaN(n) && n >= rule.min && n <= rule.max;
      return {
        param: rule.param,
        rule: rule.type,
        ok,
        message: ok ? '' : (rule.message || `${rule.param} 取值范围 ${rule.min}～${rule.max}`),
      };
    }
    case 'reserved_check': {
      const ok = !rule.reserved.some(r => String(r) === String(val));
      return {
        param: rule.param,
        rule: rule.type,
        ok,
        message: ok ? '' : (rule.message || `${rule.param} 不能为保留值`),
      };
    }
    case 'regex_match': {
      const ok = new RegExp(rule.pattern).test(String(val));
      return {
        param: rule.param,
        rule: rule.type,
        ok,
        message: ok ? '' : (rule.message || `${rule.param} 格式不正确`),
      };
    }
    case 'dependency_check':
      return { param: rule.param, rule: rule.type, ok: true, message: rule.message || '' };
  }
}

/** 仅供测试：清缓存 */
export function _clearCache() {
  indexCache.clear();
}
