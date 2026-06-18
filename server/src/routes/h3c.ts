import { Router, Request, Response } from 'express';
import {
  query as skillQuery,
  list as skillList,
  validate as skillValidate,
  listAvailableTargets,
} from '../services/skillClient.js';
import { listGuides, getGuide, getScenario } from '../services/guideClient.js';
import { generateConfig, llmStatus } from '../services/aiClient.js';
import { getCatalog, getCoverageStats, invalidateCatalogCache } from '../services/chaptersClient.js';
import { syncFromSkill, listSkillCachedTargets, checkSkillReady, loadFormSchema, loadBooksCatalog } from '../services/skillCacheClient.js';
import { loadS5570Knowledge, invalidateS5570Cache } from '../services/s5570KnowledgeLoader.js';
import { listRegistryTargets, invalidateRegistry, loadKnowledgePack, queryFromRegistry } from '../services/knowledgeRegistry.js';

const router = Router();

/** GET /api/h3c/targets — 列出所有 (vendor,model,version) */
router.get('/targets', (_req: Request, res: Response) => {
  try {
    // 优先从 registry 扫描，fallback 到旧的 skillClient
    const registryTargets = listRegistryTargets();
    const legacyTargets = listAvailableTargets();

    // 合并，registry 优先（按 model+version 去重）
    const seen = new Set<string>();
    const merged: any[] = [];
    for (const t of [...registryTargets, ...legacyTargets]) {
      const key = `${t.model}|${t.version}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(t);
      }
    }
    res.json({ code: 0, data: merged });
  } catch (e: any) {
    res.json({ code: 1002, message: e.message });
  }
});

/** GET /api/h3c/cmd/:id?model=&version= — 取单条命令完整详情 */
router.get('/cmd/:id', (req: Request, res: Response) => {
  const id = decodeURIComponent(req.params.id);
  const model = String(req.query.model || '');
  const version = String(req.query.version || '');
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version are required' });
  }
  try {
    // 用 query 拉全部，前端命中 id；这里直接全量过滤
    const all = skillQuery({ model, version, limit: 9999 });
    const cmd = all.commands.find((c) => c.id === id);
    if (!cmd) return res.json({ code: 1003, message: `cmd ${id} not found` });
    res.json({ code: 0, data: cmd });
  } catch (e: any) {
    res.json({ code: 1002, message: e.message });
  }
});

/** POST /api/h3c/list — 全部命令简览 */
router.post('/list', (req: Request, res: Response) => {
  const { model, version } = req.body || {};
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version are required' });
  }
  try {
    res.json({ code: 0, data: skillList({ model, version }) });
  } catch (e: any) {
    res.json({ code: 1002, message: e.message });
  }
});

/** POST /api/h3c/query — 检索 */
router.post('/query', (req: Request, res: Response) => {
  const { model, version, intent, subsystem, keyword, limit } = req.body || {};
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version are required' });
  }
  try {
    res.json({
      code: 0,
      data: skillQuery({ model, version, intent, subsystem, keyword, limit }),
    });
  } catch (e: any) {
    res.json({ code: 1002, message: e.message });
  }
});

/** POST /api/h3c/validate — 校验参数 */
router.post('/validate', (req: Request, res: Response) => {
  const { model, version, id, params } = req.body || {};
  if (!model || !version || !id) {
    return res.json({ code: 1001, message: 'model, version, id are required' });
  }
  try {
    res.json({ code: 0, data: skillValidate({ model, version, id, params: params || {} }) });
  } catch (e: any) {
    res.json({ code: 1002, message: e.message });
  }
});

/* ─────────────── 配置指导（场景化 V3）─────────────── */

/** GET /api/h3c/guide/list — 列出所有分册及场景概要 */
router.get('/guide/list', (_req: Request, res: Response) => {
  try {
    res.json({ code: 0, data: listGuides() });
  } catch (e: any) {
    res.json({ code: 1002, message: e.message });
  }
});

/** GET /api/h3c/guide/:guideId — 取整个分册全部场景 */
router.get('/guide/:guideId', (req: Request, res: Response) => {
  try {
    res.json({ code: 0, data: getGuide(req.params.guideId) });
  } catch (e: any) {
    res.json({ code: 1003, message: e.message });
  }
});

/** GET /api/h3c/guide/:guideId/scenario/:sid — 取单个场景详情 */
router.get('/guide/:guideId/scenario/:sid', (req: Request, res: Response) => {
  try {
    res.json({
      code: 0,
      data: getScenario(req.params.guideId, req.params.sid),
    });
  } catch (e: any) {
    res.json({ code: 1003, message: e.message });
  }
});

/* ─────────────── AI 一句话生成（V4 核心）─────────────── */

/** GET /api/h3c/ai/status — 返回 LLM 是否可用 */
router.get('/ai/status', (_req: Request, res: Response) => {
  res.json({ code: 0, data: llmStatus() });
});

/** POST /api/h3c/ai/generate — 自然语言 → 配置脚本 */
router.post('/ai/generate', async (req: Request, res: Response) => {
  const { query, model, version } = req.body || {};
  if (!query || !model || !version) {
    return res.json({ code: 1001, message: 'query, model, version are required' });
  }
  try {
    const data = await generateConfig({ query, model, version });
    res.json({ code: 0, data });
  } catch (e: any) {
    console.error('[ai/generate]', e);
    res.json({ code: 1002, message: e.message || String(e) });
  }
});

/* ─────────────── 章节目录（V5）─────────────── */

/** GET /api/h3c/catalog?model=&version= — 返回章节列表 + 完备度 */
router.get('/catalog', (req: Request, res: Response) => {
  const model = String(req.query.model || '');
  const version = String(req.query.version || '');
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version are required' });
  }
  try {
    const catalog = getCatalog(model, version);
    const coverage = getCoverageStats(model, version);
    res.json({ code: 0, data: { ...catalog, coverage } });
  } catch (e: any) {
    res.json({ code: 1003, message: e.message });
  }
});

/* ─────────────── Skill 同步 / 缓存（V6.5）─────────────── */

/** GET /api/h3c/skill/status — skill 依赖检查 + 已缓存型号列表 */
router.get('/skill/status', (_req: Request, res: Response) => {
  const ready = checkSkillReady();
  const cached = listSkillCachedTargets();
  res.json({ code: 0, data: { ready: ready.ok, reason: ready.reason, cached } });
});

/** POST /api/h3c/sync { model, version, force? } — 触发完整同步（阻塞 ~2 min） */
router.post('/sync', async (req: Request, res: Response) => {
  const { model, version, force } = req.body || {};
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version are required' });
  }
  const ready = checkSkillReady();
  if (!ready.ok) {
    return res.json({ code: 1004, message: ready.reason });
  }
  console.log(`[sync] ${model} ${version} start (force=${!!force})`);
  const result = await syncFromSkill(model, version, { force: !!force });
  if (!result.ok) {
    console.error(`[sync] ${model} ${version} FAILED in ${result.durationMs}ms`);
    return res.json({ code: 1005, message: '同步失败', data: result });
  }
  // 同步成功 → 清缓存让下次 catalog 读到新数据
  invalidateCatalogCache(model, version);
  console.log(`[sync] ${model} ${version} OK in ${result.durationMs}ms`);
  res.json({ code: 0, data: result });
});

/** GET /api/h3c/form-schema?model=&version= — 读取配置意图知识库 */
router.get('/form-schema', (req: Request, res: Response) => {
  const model = String(req.query.model || '');
  const version = String(req.query.version || '');
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version are required' });
  }
  const schema = loadFormSchema(model, version);
  if (!schema) {
    return res.json({ code: 1006, message: `暂无 ${model} ${version} 的配置意图知识库` });
  }
  res.json({ code: 0, data: schema });
});

/** GET /api/h3c/books?model=&version= — 多分册目录（方案B 折叠分组） */
router.get('/books', (req: Request, res: Response) => {
  const model = String(req.query.model || '');
  const version = String(req.query.version || '');
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version are required' });
  }
  const books = loadBooksCatalog(model, version);
  if (!books) {
    return res.json({ code: 1007, message: `暂无 ${model} ${version} 的多分册目录` });
  }
  res.json({ code: 0, data: books });
});

/** GET /api/h3c/s5570/status — 检查 s5570 skill 知识库状态 */
router.get('/s5570/status', (_req: Request, res: Response) => {
  const knowledge = loadS5570Knowledge();
  res.json({
    code: 0,
    data: {
      available: knowledge.available,
      chapter_count: knowledge.chunks.length,
      chapters: knowledge.chunks.map(c => ({
        title: c.title,
        config_blocks: c.config_blocks.length,
      })),
    },
  });
});

/** POST /api/h3c/s5570/reload — 重新加载 s5570 skill 缓存 */
router.post('/s5570/reload', (_req: Request, res: Response) => {
  invalidateS5570Cache();
  const knowledge = loadS5570Knowledge();
  res.json({
    code: 0,
    data: { available: knowledge.available, chapter_count: knowledge.chunks.length },
  });
});

/** GET /api/h3c/registry — 列出所有知识包（含覆盖率、状态） */
router.get('/registry', (_req: Request, res: Response) => {
  try {
    const targets = listRegistryTargets();
    res.json({ code: 0, data: { total: targets.length, targets } });
  } catch (e: any) {
    res.json({ code: 1002, message: e.message });
  }
});

/** POST /api/h3c/registry/reload — 重新扫描知识包目录 */
router.post('/registry/reload', (_req: Request, res: Response) => {
  invalidateRegistry();
  const targets = listRegistryTargets();
  res.json({ code: 0, data: { total: targets.length, reloaded: true } });
});

/** GET /api/h3c/registry/pack?model=&version= — 查看某个知识包详情 */
router.get('/registry/pack', (req: Request, res: Response) => {
  const model = String(req.query.model || '');
  const version = String(req.query.version || '');
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version required' });
  }
  try {
    const pack = loadKnowledgePack(model, version);
    res.json({
      code: 0,
      data: {
        meta: pack.meta,
        pack_dir: pack.pack_dir,
        has_commands: !!pack.commands,
        command_count: pack.commands?.commands?.length ?? 0,
        has_chapters: !!pack.chapters,
        chapter_count: pack.chapters?.chapters?.length ?? 0,
        guide_ids: Object.keys(pack.guides),
      },
    });
  } catch (e: any) {
    res.json({ code: 1003, message: e.message });
  }
});

/** GET /api/h3c/registry/chapters?model=&version= — 返回知识包章节树（配置指导目录） */
router.get('/registry/chapters', (req: Request, res: Response) => {
  const model = String(req.query.model || '');
  const version = String(req.query.version || '');
  if (!model || !version) {
    return res.json({ code: 1001, message: 'model and version required' });
  }
  try {
    const pack = loadKnowledgePack(model, version);
    if (!pack.chapters) {
      return res.json({ code: 0, data: { groups: [], total: 0, has_knowledge: false } });
    }
    const groups = pack.chapters.groups ?? [];
    const total = groups.reduce((sum: number, g: any) => sum + (g.chapters?.length ?? 0), 0);
    res.json({ code: 0, data: { groups, total, has_knowledge: true, meta: pack.chapters.meta } });
  } catch (e: any) {
    res.json({ code: 1003, message: e.message });
  }
});

/** GET /api/h3c/registry/chapter-detail?model=&version=&groupId=&chapterNo= — 返回单章节配置举例 */
router.get('/registry/chapter-detail', (req: Request, res: Response) => {
  const model = String(req.query.model || '');
  const version = String(req.query.version || '');
  const groupId = String(req.query.groupId || '');
  const chapterNo = String(req.query.chapterNo || '');
  try {
    const pack = loadKnowledgePack(model, version);
    const groups = pack.chapters?.groups ?? [];
    const group = groups.find((g: any) => g.id === groupId);
    const chapter = group?.chapters?.find((c: any) => c.no === chapterNo);
    if (!chapter) {
      return res.json({ code: 1004, message: 'Chapter not found' });
    }
    res.json({ code: 0, data: chapter });
  } catch (e: any) {
    res.json({ code: 1003, message: e.message });
  }
});

export default router;
