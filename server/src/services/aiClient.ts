// AI 一句话生成配置 —— 后端服务
// 流程：
//   1. 用户输入自然语言 → retrieve() 在命令字典里关键词检索 → top-K AtomicCommand
//   2. 拼 prompt：systemRules + retrievedCommands + fewShotExamples + userQuery
//   3. callLLM() → OpenAI API（无 key 时走 mockGenerate() 兜底）
//   4. 解析 LLM 输出（一段命令脚本）
//   5. 调用 validateScript() 逐条校验，标注哪些 cmd 通过、哪些有问题
import OpenAI from 'openai';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import {
  query as skillQuery,
  validate as skillValidate,
  type AtomicCommand,
} from './skillClient.js';
import { getGuide } from './guideClient.js';
import { loadFormSchema, type ConfigIntent, type ChapterFormSchema } from './skillCacheClient.js';
import { retrieveS5570Context, loadS5570Knowledge } from './s5570KnowledgeLoader.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

// ─── OpenAI client (可选) ─────────────────────────
const OPENAI_KEY = process.env.OPENAI_API_KEY?.trim();
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1';
const OPENAI_MODEL = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
let openai: OpenAI | null = null;
if (OPENAI_KEY) {
  openai = new OpenAI({ apiKey: OPENAI_KEY, baseURL: OPENAI_BASE_URL });
}

export const llmStatus = () => ({
  available: !!openai,
  model: openai ? OPENAI_MODEL : 'mock',
  base_url: openai ? OPENAI_BASE_URL : null,
});

// ─── Retrieval ───────────────────────────────────
// 用关键词 + intent_tags 简单检索，复用 skillQuery
export interface RetrievedCmd {
  id: string;
  command_name: string;
  command_template: string;
  context: string;
  description: string;
  placeholders: Array<{ name: string; description: string; range?: [number, number] }>;
  examples: string[];
  example_comments: string[];
  subsystem: string;
  validation: AtomicCommand['validation'];
  doc_anchor: AtomicCommand['doc_anchor'];
}

const CN_STOP_WORDS = ['配置', '设置', '需要', '我要', '帮我', '一下', '一个', '把', '为', '配', '的', '让', '在', '上'];

function tokenize(q: string): string[] {
  let s = q.toLowerCase();
  CN_STOP_WORDS.forEach((w) => (s = s.replaceAll(w, ' ')));
  // 英文 + 数字 + 接口 + 单字 token
  const tokens = new Set<string>();
  s.split(/[\s,，。\.;:!?\(\)（）]+/).forEach((t) => {
    t = t.trim();
    if (t.length >= 2 || /\d/.test(t)) tokens.add(t);
  });
  // V7.3: 额外拆分 CJK / ASCII 混合词（如"开启arp动态检测" → "开启","arp","动态检测"）
  const mixedParts = s.match(/[a-z0-9]+|[\u4e00-\u9fa5]+/g) || [];
  mixedParts.forEach((t) => {
    if (t.length >= 2 || /\d/.test(t)) tokens.add(t);
  });
  // 接口模式：gi1/0/1、ten-gigabit、ge1/0/1
  const ifaceMatches = q.match(/[A-Za-z]+\d+\/\d+\/\d+/g);
  ifaceMatches?.forEach((m) => tokens.add(m.toLowerCase()));
  return [...tokens].filter(Boolean);
}

function retrieve(
  query: string,
  model: string,
  version: string,
  topK: number = 12,
): RetrievedCmd[] {
  // 简单策略：用 skillQuery 跑 keyword，再额外按 tokens 加权
  const all = skillQuery({ model, version, limit: 9999 }).commands;
  const tokens = tokenize(query);

  // 启发式：常见意图关键词 → subsystem
  const subsystemHints: Record<string, string[]> = {
    VLAN: ['vlan', 'trunk', 'access', 'hybrid', 'tag', 'untag', 'pvid'],
    Interface: ['接口', 'interface', 'gigabit', 'shutdown', 'speed', 'duplex', '描述', 'description', 'mtu'],
    FTP: ['ftp', 'tftp', '文件传输', '下载', '上传'],
    ARP: ['arp', '地址解析', '静态arp', 'arp绑定'],
  };
  const matchedSubsystems = new Set<string>();
  for (const [sub, kws] of Object.entries(subsystemHints)) {
    if (kws.some((k) => query.toLowerCase().includes(k))) matchedSubsystems.add(sub);
  }

  const scored = all.map((cmd) => {
    let score = 0;
    const haystack = (
      cmd.command_name +
      ' ' +
      cmd.command_template +
      ' ' +
      cmd.description +
      ' ' +
      (cmd.intent_tags || []).join(' ') +
      ' ' +
      (cmd.examples || []).join(' ')
    ).toLowerCase();

    for (const tk of tokens) {
      if (!tk) continue;
      if (haystack.includes(tk)) score += 3;
      if (cmd.command_name.toLowerCase().includes(tk)) score += 5;
      if ((cmd.intent_tags || []).some((t) => t.toLowerCase().includes(tk))) score += 4;
    }
    if (matchedSubsystems.has(cmd.subsystem)) score += 2;
    return { cmd, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((s) => s.score > 0).slice(0, topK).map((s) => s.cmd);

  return top.map((c) => ({
    id: c.id,
    command_name: c.command_name,
    command_template: c.command_template,
    context: c.context,
    description: c.description,
    placeholders: c.placeholders,
    examples: (c.examples || []).slice(0, 2),
    example_comments: (c.example_comments || []).slice(0, 2),
    subsystem: c.subsystem,
    validation: c.validation,
    doc_anchor: c.doc_anchor,
  }));
}

// ─── V7.3: form_schema Intent 匹配 ───────────────────
/**
 * 在 form_schema 里用 keywords + label 匹配最相关的 intent
 * 返回得分最高的若干个 {intent, chapterTitle}
 */
export interface MatchedIntent {
  intent: ConfigIntent;
  chapter_no: string;
  chapter_title: string;
  score: number;
}

function matchIntents(
  query: string,
  model: string,
  version: string,
  topK: number = 3,
): MatchedIntent[] {
  const schema = loadFormSchema(model, version);
  if (!schema) return [];

  const q = query.toLowerCase();
  const tokens = tokenize(query);

  const results: MatchedIntent[] = [];
  for (const ch of schema.chapters) {
    for (const intent of ch.intents) {
      let score = 0;
      const haystack = (
        intent.label + ' ' + intent.description + ' ' + intent.keywords.join(' ')
      ).toLowerCase();

      // 关键词命中
      for (const tk of tokens) {
        if (haystack.includes(tk)) score += 4;
      }
      // keyword 精确匹配加分（兼容子串）
      for (const kw of intent.keywords) {
        const kwl = kw.toLowerCase();
        if (q.includes(kwl)) score += 6;
        // 拆分 keyword（如"ftp服务器" → 也匹配"ftp"+"服务器"分别出现）
        if (kwl.length >= 4) {
          const parts = kwl.match(/[a-z0-9]+|[\u4e00-\u9fa5]{2,}/g) || [];
          let partHits = 0;
          for (const part of parts) {
            if (part.length >= 2 && q.includes(part)) partHits++;
          }
          if (parts.length > 0 && partHits >= Math.ceil(parts.length * 0.6)) score += 4;
        }
      }
      // label 命中（含子串命中）
      const labelL = intent.label.toLowerCase();
      if (q.includes(labelL)) score += 10;
      else {
        // label 拆词命中
        const labelParts = labelL.match(/[a-z0-9]+|[\u4e00-\u9fa5]{2,}/g) || [];
        let labelHits = 0;
        for (const lp of labelParts) {
          if (lp.length >= 2 && q.includes(lp)) labelHits++;
        }
        if (labelParts.length > 0 && labelHits >= Math.ceil(labelParts.length * 0.7)) score += 6;
      }

      if (score > 0) {
        results.push({ intent, chapter_no: ch.chapter_no, chapter_title: ch.chapter_title, score });
      }
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, topK);
}

/**
 * 用 intent 的 commands 模板 + params 的默认值渲染出配置脚本
 */
function renderIntentScript(
  intent: ConfigIntent,
  userQuery: string,
): string {
  // 从用户查询里尝试提取简单值
  const paramValues: Record<string, string> = {};

  // 接口名提取
  const ifaceM = userQuery.match(/([A-Za-z]+-?\w*)\s*(\d+\/\d+\/\d+)/i);
  if (ifaceM) paramValues['iface'] = `${ifaceM[1]}${ifaceM[2]}`;

  // 数字提取（优先 vlan, port 之后的数字）
  const nums = (userQuery.match(/\d+/g) || []).map(Number).filter((n) => n >= 1);

  // 为每个 param 尝试赋值
  for (const p of intent.params) {
    if (paramValues[p.name]) continue;
    if (p.placeholder) {
      // 从 placeholder 提示中提取类型推断
      const ph = p.placeholder.toLowerCase();
      if ((ph.includes('vlan') || p.name.includes('vlan')) && nums.length) {
        paramValues[p.name] = String(nums.find((n) => n <= 4094) || nums[0]);
      } else if (p.type === 'select' && p.options?.length) {
        paramValues[p.name] = p.options[0]; // 默认第一选项
      } else if (p.type === 'number' && nums.length) {
        paramValues[p.name] = String(nums[0]);
      } else {
        paramValues[p.name] = p.placeholder?.replace(/^例[：:]\s*/, '').split(' ')[0] || `<${p.name}>`;
      }
    } else if (p.type === 'select' && p.options?.length) {
      paramValues[p.name] = p.options[0];
    } else {
      paramValues[p.name] = `<${p.name}>`;
    }
  }

  // 渲染命令模板
  return intent.commands
    .map((cmd) =>
      cmd.replace(/\{(\w+)\}/g, (_, key) => {
        return paramValues[key] !== undefined ? paramValues[key] : `<${key}>`;
      }),
    )
    .join('\n');
}


function getFewShotExamples(): Array<{ desc: string; commands: string[] }> {
  try {
    const guide = getGuide('vlan');
    // 选 2 个高质量样本：1.10.1 端口VLAN + 4.8.2 手动Voice VLAN
    const picked = guide.scenarios.filter((s) =>
      ['1.10.1', '4.8.2'].includes(s.id),
    );
    return picked.map((s) => ({
      desc: `${s.title} - ${s.requirement.slice(0, 100)}`,
      commands: s.steps[0]?.commands.slice(0, 12) || [],
    }));
  } catch {
    return [];
  }
}

// ─── Prompt 构造 ───────────────────────────────────
function buildPrompt(args: {
  userQuery: string;
  retrievedCmds: RetrievedCmd[];
  fewShot: Array<{ desc: string; commands: string[] }>;
  model: string;
  version: string;
  s5570Context?: string;
}): { system: string; user: string } {
  const { userQuery, retrievedCmds, fewShot, model, version, s5570Context } = args;

  const cmdDictBlock = retrievedCmds
    .map(
      (c, i) =>
        `[${i + 1}] ${c.command_name}
   作用: ${c.description}
   模板: ${c.command_template}
   上下文(view): ${c.context}
   ${c.placeholders.length ? '占位符: ' + c.placeholders.map((p) => `${p.name}(${p.description})`).join(', ') : ''}
   ${c.examples[0] ? '示例: ' + c.examples[0] : ''}`,
    )
    .join('\n\n');

  const fewShotBlock = fewShot
    .map(
      (f, i) =>
        `示例${i + 1}（${f.desc.slice(0, 60)}）:\n${f.commands.map((c) => '  ' + c).join('\n')}`,
    )
    .join('\n\n');

  const system = `你是 H3C 网络设备配置专家，必须基于 H3C Comware V7 标准生成准确的命令行配置。

# 设备信息
- 型号: ${model}
- 软件版本: ${version}
- 命令规范: 严格遵循 H3C Comware V7

# 严格规则（违反则输出无效）
1. **只能使用下面"可用命令字典"里列出的命令**，禁止编造文档外的命令
2. **必须按正确的 view 顺序进入**：system-view → interface XXX / vlan N → 配置 → quit
3. 每行只写一条命令，不要加注释（#开头的解释行允许，但不要写英文 inline 注释）
4. 占位符必须替换为用户输入或合理默认值，不要保留 \${var}
5. 最后必须以 quit 退出到 system-view，但不要 save（用户自己决定）

# 输出格式（严格）
直接输出命令行脚本，不要 markdown 代码块、不要解释、不要前后缀。第一行必须是 system-view。

# 可用命令字典（仅这些命令可用，根据用户需求挑选）
${cmdDictBlock || '(暂无匹配命令，请告知用户该意图当前不支持)'}

# 真实文档中的配置范例（参考其命令顺序与风格）
${fewShotBlock || '(无)'}
${s5570Context ? `
# S5570S-EI 专项知识库（该型号真实配置模板与要点）
${s5570Context}
` : ''}`;

  const user = `请为以下需求生成 H3C 配置：

${userQuery}`;

  return { system, user };
}

// ─── LLM 调用 ─────────────────────────────────────
async function callLLM(system: string, user: string, userQuery: string): Promise<string> {
  if (!openai) {
    // Mock 模式：用原始 userQuery 而不是包了 prompt 模板的 user 字符串
    return mockGenerate(userQuery);
  }
  const resp = await openai.chat.completions.create({
    model: OPENAI_MODEL,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature: 0.2,
  });
  return resp.choices[0]?.message?.content?.trim() || '';
}

// ─── Mock 兜底（无 API key 时演示用）────────────────
function mockGenerate(userQuery: string): string {
  // 先把接口标识从查询里抠出来，避免它的数字干扰 VLAN ID 提取
  const ifaceMatch = userQuery.match(/[A-Za-z]+\s*\d+\/\d+\/\d+/);
  const iface = ifaceMatch ? ifaceMatch[0].replace(/\s+/, '') : 'GigabitEthernet1/0/1';
  const stripped = userQuery.replace(/[A-Za-z]+\s*\d+\/\d+\/\d+/g, ' ');
  const allNums = (stripped.match(/\d+/g) || []).map((n) => +n).filter((n) => n >= 1 && n <= 4094);
  const q = userQuery.toLowerCase();

  // ── VLAN 相关 ──
  if (/trunk/.test(q) && /vlan/.test(q)) {
    const vlans = allNums.length ? allNums.slice(0, 8).join(' ') : '10 20';
    return `system-view\ninterface ${iface}\nport link-type trunk\nport trunk permit vlan ${vlans}\nquit`;
  }
  if (/access/.test(q) && /vlan/.test(q)) {
    const vlanId = allNums[0] || 100;
    return `system-view\nvlan ${vlanId}\nquit\ninterface ${iface}\nport link-type access\nport access vlan ${vlanId}\nquit`;
  }
  if (/创建|新建|添加|新增/.test(userQuery) && /vlan/.test(q)) {
    const ids = (allNums.length ? allNums : [100]).slice(0, 8);
    return ['system-view', ...ids.map((id) => `vlan ${id}`), 'quit'].join('\n');
  }

  // ── SSH / 登录安全 ──
  if (/ssh/.test(q)) {
    const userM = userQuery.match(/用户[名]?\s*[：:]\s*(\S+)|local-user\s+(\S+)|admin/i);
    const pwdM = userQuery.match(/密码[：:]\s*(\S+)|password\s+(\S+)/i);
    const username = userM ? (userM[1] || userM[2] || 'admin') : 'admin';
    const password = pwdM ? (pwdM[1] || pwdM[2] || 'Admin@123') : 'Admin@123';
    const lines = ['system-view'];
    // 禁用 telnet
    if (/禁用.*telnet|telnet.*禁|undo.*telnet/.test(q) || userQuery.includes('禁用telnet')) {
      lines.push('undo telnet server enable');
    }
    // 启用 SSH
    lines.push('ssh server enable');
    lines.push(`local-user ${username} class manage`);
    lines.push(` password simple ${password}`);
    lines.push(' service-type ssh');
    lines.push(' authorization-attribute user-role network-admin');
    lines.push('quit');
    lines.push('line vty 0 63');
    lines.push(' authentication-mode scheme');
    lines.push(' protocol inbound ssh');
    lines.push('quit');
    return lines.join('\n');
  }

  // ── DHCP ──
  if (/dhcp/.test(q)) {
    const vlanId = allNums.find(n => n <= 4094) || 10;
    const poolName = `VLAN${vlanId}-POOL`;
    return `system-view\ndhcp enable\ndhcp server ip-pool ${poolName}\n network ${vlanId >= 10 ? `192.168.${vlanId}.0` : '192.168.10.0'} mask 255.255.255.0\n gateway-list ${vlanId >= 10 ? `192.168.${vlanId}.1` : '192.168.10.1'}\n dns-list 114.114.114.114\nquit`;
  }

  // ── VRRP ──
  if (/vrrp/.test(q)) {
    const vrrpId = allNums.find(n => n <= 255) || 1;
    const vlanId = allNums.find(n => n <= 4094 && n !== vrrpId) || 10;
    return `system-view\ninterface vlan-interface ${vlanId}\nvrrp vrid ${vrrpId} virtual-ip 192.168.${vlanId}.254\nvrrp vrid ${vrrpId} priority 120\nquit`;
  }

  // ── SNMP ──
  if (/snmp/.test(q)) {
    return `system-view\nsnmp-agent\nsnmp-agent community read public\nsnmp-agent community write private\nsnmp-agent sys-info version v2c\nquit`;
  }

  // ── NTP ──
  if (/ntp/.test(q)) {
    const serverMatch = userQuery.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/);
    const server = serverMatch ? serverMatch[1] : '10.0.0.1';
    return `system-view\nntp-service unicast-server ${server}\nntp-service enable\nquit`;
  }

  // ── shutdown / 关闭接口 ──
  if (/shutdown|关闭接口|禁用接口/.test(q) && /接口|interface/i.test(q)) {
    return `system-view\ninterface ${iface}\nshutdown\nquit`;
  }

  // ── description ──
  if (/描述|description/.test(q)) {
    const m = userQuery.match(/[""'']([^""'']+)[""'']/);
    const desc = m ? m[1] : 'Link to peer';
    return `system-view\ninterface ${iface}\ndescription ${desc}\nquit`;
  }

  // ── IRF 堆叠 ──
  if (/irf|堆叠/.test(q)) {
    return `system-view\nirf member 1 priority 32\nirf member 1 description Master\nirf-port 1/1\n port group interface Ten-GigabitEthernet1/0/25\nquit\nirf-port-configuration active`;
  }

  return `system-view\n# [Mock 模式] 未识别到具体意图，请配置 OPENAI_API_KEY 启用真实 LLM\n# 你的请求: ${userQuery}\nquit`;
}

// ─── Validation (per-line) ────────────────────────
export interface LineCheck {
  line: number;
  command: string;
  matched_cmd_id: string | null;
  ok: boolean;
  message: string;
}

function checkScript(
  script: string,
  retrievedCmds: RetrievedCmd[],
  model: string,
  version: string,
): LineCheck[] {
  const lines = script.split('\n').map((l) => l.trim());
  const results: LineCheck[] = [];

  // 给检索到的命令建一个快速匹配表：取 command_template 第一段作为前缀
  const cmdPrefixes = retrievedCmds.map((c) => {
    const template = c.command_template.replace(/\[.*?\]/g, '').trim();
    const firstWord = template.split(/\s+/)[0];
    return { id: c.id, firstWord, template, cmd: c };
  });

  // 内置基础关键字（system-view / quit / vlan / interface）即使不在字典也允许
  const KEYWORDS_ALLOWED = ['system-view', 'quit', 'return', 'save', '#'];

  lines.forEach((line, i) => {
    if (!line) return;
    if (line.startsWith('#')) {
      results.push({ line: i + 1, command: line, matched_cmd_id: null, ok: true, message: '注释' });
      return;
    }
    if (KEYWORDS_ALLOWED.some((kw) => line.startsWith(kw))) {
      results.push({ line: i + 1, command: line, matched_cmd_id: null, ok: true, message: '系统视图命令' });
      return;
    }
    const tokens = line.split(/\s+/);
    const first = tokens[0];
    // 找最长前缀匹配
    const matched = cmdPrefixes.find((cp) => line.startsWith(cp.firstWord + ' ') || line === cp.firstWord);

    if (!matched) {
      // interface / vlan 等进入子视图的命令也算合法
      if (/^(interface|vlan|acl|route-policy)\s+/.test(line)) {
        results.push({ line: i + 1, command: line, matched_cmd_id: null, ok: true, message: '视图切换' });
      } else {
        results.push({
          line: i + 1,
          command: line,
          matched_cmd_id: null,
          ok: false,
          message: `未在命令字典中匹配到 "${first}"，可能是 LLM 编造`,
        });
      }
      return;
    }

    // 尝试调 validate（但 validate 需要 params 解析，简化版只做"匹配上"判定）
    results.push({
      line: i + 1,
      command: line,
      matched_cmd_id: matched.id,
      ok: true,
      message: `匹配字典命令 ${matched.cmd.command_name}`,
    });
  });

  return results;
}

// ─── 对外主接口 ───────────────────────────────────
export interface GenerateInput {
  query: string;
  model: string;
  version: string;
}

export interface GenerateOutput {
  query: string;
  script: string;
  retrieved: RetrievedCmd[];
  checks: LineCheck[];
  summary: {
    total: number;
    ok: number;
    pass_rate: number;
    llm_mode: 'openai' | 'mock';
  };
  matched_intent?: {
    id: string;
    label: string;
    chapter: string;
    score: number;
  };
  s5570_knowledge_used?: boolean;
  prompt_debug?: { system_preview: string; user: string };
}

export async function generateConfig(input: GenerateInput): Promise<GenerateOutput> {
  const { query, model, version } = input;

  // V7.3: 先在 form_schema 里做 intent 匹配
  const matchedIntents = matchIntents(query, model, version, 3);

  // 如果命中了高置信度的 intent（score >= 10），用模板渲染直接返回
  if (matchedIntents.length > 0 && matchedIntents[0].score >= 10) {
    const best = matchedIntents[0];
    const script = renderIntentScript(best.intent, query);
    const checks = checkScript(script, [], model, version);
    const okCount = checks.filter((c) => c.ok).length;
    return {
      query,
      script,
      retrieved: [],
      checks,
      summary: {
        total: checks.length,
        ok: okCount,
        pass_rate: checks.length ? Math.round((okCount / checks.length) * 100) : 100,
        llm_mode: 'mock',
      },
      matched_intent: {
        id: best.intent.id,
        label: best.intent.label,
        chapter: `${best.chapter_no} ${best.chapter_title}`,
        score: best.score,
      },
    };
  }

  // 无匹配或低分 → 走原有 retrieve + LLM 流程
  const retrieved = retrieve(query, model, version, 12);
  const fewShot = getFewShotExamples();

  // 注入 S5570S-EI 专项知识（如果 skill 存在）
  const s5570Context = retrieveS5570Context(query, 2);

  const { system, user } = buildPrompt({ userQuery: query, retrievedCmds: retrieved, fewShot, model, version, s5570Context: s5570Context || undefined });

  const script = await callLLM(system, user, query);
  const checks = checkScript(script, retrieved, model, version);
  const okCount = checks.filter((c) => c.ok).length;

  return {
    query,
    script,
    retrieved,
    checks,
    summary: {
      total: checks.length,
      ok: okCount,
      pass_rate: checks.length ? Math.round((okCount / checks.length) * 100) : 0,
      llm_mode: openai ? 'openai' : 'mock',
    },
    s5570_knowledge_used: !!s5570Context,
    prompt_debug: {
      system_preview: system.slice(0, 800) + (system.length > 800 ? '\n...[truncated]' : ''),
      user,
    },
  };
}
