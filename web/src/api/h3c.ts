// 前端 API 封装 —— 与后端 /api/h3c/* 完全对齐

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

export interface Target {
  vendor: string;
  model: string;
  version: string;
}

export interface CommandSummary {
  id: string;
  command_name: string;
  subsystem: string;
  context: string;
}

export interface ListResult {
  meta: {
    vendor: string;
    model_family: string;
    models: string[];
    version: string;
    total: number;
  };
  commands: CommandSummary[];
}

export interface QueryResult {
  vendor: string;
  model_family: string;
  models: string[];
  version: string;
  query: { intent: string; subsystem: string; keyword: string };
  match_count: number;
  commands: AtomicCommand[];
}

export interface ValidationResult {
  command_id: string;
  command_name: string;
  ok: boolean;
  results: Array<{ param: string; rule: string; ok: boolean; message: string }>;
}

interface ApiResponse<T> {
  code: number;
  data?: T;
  message?: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json: ApiResponse<T> = await r.json();
  if (json.code !== 0) throw new Error(json.message || 'API error');
  return json.data as T;
}

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const json: ApiResponse<T> = await r.json();
  if (json.code !== 0) throw new Error(json.message || 'API error');
  return json.data as T;
}

export const h3cApi = {
  targets: () => getJson<Target[]>('/api/h3c/targets'),
  cmd: (id: string, model: string, version: string) =>
    getJson<AtomicCommand>(
      `/api/h3c/cmd/${encodeURIComponent(id)}?model=${encodeURIComponent(model)}&version=${encodeURIComponent(version)}`,
    ),
  list: (body: { model: string; version: string }) =>
    postJson<ListResult>('/api/h3c/list', body),
  query: (body: {
    model: string;
    version: string;
    intent?: string;
    subsystem?: string;
    keyword?: string;
    limit?: number;
  }) => postJson<QueryResult>('/api/h3c/query', body),
  validate: (body: {
    model: string;
    version: string;
    id: string;
    params: Record<string, unknown>;
  }) => postJson<ValidationResult>('/api/h3c/validate', body),

  // ─── 配置指导（场景化）─────
  guideList: () => getJson<GuideSummary[]>('/api/h3c/guide/list'),
  guideDetail: (guideId: string) =>
    getJson<GuideDetail>(`/api/h3c/guide/${encodeURIComponent(guideId)}`),
  scenario: (guideId: string, sid: string) =>
    getJson<Scenario>(
      `/api/h3c/guide/${encodeURIComponent(guideId)}/scenario/${encodeURIComponent(sid)}`,
    ),

  // ─── AI 一句话生成 ──────────
  aiStatus: () => getJson<AiStatus>('/api/h3c/ai/status'),
  aiGenerate: (body: { query: string; model: string; version: string }) =>
    postJson<AiGenerateResult>('/api/h3c/ai/generate', body),

  // ─── 章节目录（V5）─────────
  catalog: (model: string, version: string) =>
    getJson<ChapterCatalog>(
      `/api/h3c/catalog?model=${encodeURIComponent(model)}&version=${encodeURIComponent(version)}`,
    ),

  // ─── Skill 同步（V6.5）────────
  skillStatus: () => getJson<SkillStatus>('/api/h3c/skill/status'),
  sync: (body: { model: string; version: string; force?: boolean }) =>
    postJson<SyncResult>('/api/h3c/sync', body),

  // ─── 配置意图知识库（V7）────────
  formSchema: (model: string, version: string) =>
    getJson<FormSchema>(
      `/api/h3c/form-schema?model=${encodeURIComponent(model)}&version=${encodeURIComponent(version)}`,
    ),

  // ─── 多分册目录（V8 方案B）────────
  books: (model: string, version: string) =>
    getJson<BooksCatalog>(
      `/api/h3c/books?model=${encodeURIComponent(model)}&version=${encodeURIComponent(version)}`,
    ),
};

export interface SkillStatus {
  ready: boolean;
  reason?: string;
  cached: Array<{ model: string; version: string }>;
}
export interface SyncResult {
  ok: boolean;
  durationMs: number;
  stderr?: string;
  summary?: {
    model: string;
    version: string;
    out_path: string;
    summary: { total: number; ready: number; partial: number; pending: number; failed: number };
  };
}

// ─── Guide / Scenario 类型 ────────────────────────
export interface ScenarioBrief {
  id: string;
  section_no: string;
  title: string;
  role_count: number;
  cmd_count: number;
  requirement_brief: string;
}
export interface GuideSummary {
  id: string;
  module: string;
  title: string;
  doc_title: string;
  source_url: string;
  total: number;
  scenarios: ScenarioBrief[];
}
export interface Step {
  role: string;
  commands: string[];
}
export interface Scenario {
  id: string;
  section_no: string;
  title: string;
  requirement: string;
  topology: string;
  approach: string;
  steps: Step[];
  verification: string;
  source_url: string;
}
export interface GuideDetail {
  meta: {
    vendor: string;
    model_family: string;
    models: string[];
    version: string;
    doc_type: string;
    doc_title: string;
    source_url: string;
    total_scenarios: number;
  };
  scenarios: Scenario[];
}

// ─── AI 一句话生成类型 ──────────────────────────
export interface AiStatus {
  available: boolean;
  model: string;
  base_url: string | null;
}
export interface RetrievedCmdBrief {
  id: string;
  command_name: string;
  command_template: string;
  context: string;
  description: string;
  subsystem: string;
  doc_anchor: { url: string; section_title: string; command_no: string };
}
export interface LineCheck {
  line: number;
  command: string;
  matched_cmd_id: string | null;
  ok: boolean;
  message: string;
}
export interface AiGenerateResult {
  query: string;
  script: string;
  retrieved: RetrievedCmdBrief[];
  checks: LineCheck[];
  summary: { total: number; ok: number; pass_rate: number; llm_mode: 'openai' | 'mock' };
  prompt_debug?: { system_preview: string; user: string };
}

// ─── FormSchema 类型（V7）────────────────────────────────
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

// ─── Books 多分册目录类型（V8）──────────────────────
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
  coverage: { total: number; ready: number; partial: number; pending: number };
  source?: 'curated' | 'skill_cache';
}
