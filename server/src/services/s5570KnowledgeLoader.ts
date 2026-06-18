// s5570KnowledgeLoader — 加载 h3c-s5570-config skill 的 MD 章节知识
// 用于在 AI 生成配置时注入 S5570S-EI 的命令模板和配置模式
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SKILL_DIR = path.join(os.homedir(), '.codeflicker/skills/h3c-s5570-config');
const CHAPTERS_DIR = path.join(SKILL_DIR, 'chapters');
const CHEATSHEET_PATH = path.join(SKILL_DIR, 'cheatsheet.md');

/** 从 MD 内容中提取配置步骤模板代码块 */
function extractConfigBlocks(md: string): string[] {
  const blocks: string[] = [];
  const regex = /```\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(md)) !== null) {
    const block = m[1].trim();
    // 只保留包含 H3C 命令的块（含 system-view / interface / vlan 等）
    if (/system-view|interface|vlan|ssh|dot1x|dhcp|vrrp|snmp/i.test(block)) {
      blocks.push(block);
    }
  }
  return blocks;
}

/** 从 MD 中提取 Anti-patterns 章节 */
function extractAntiPatterns(md: string): string {
  const m = md.match(/## Anti-patterns([\s\S]*?)(?=\n## |\n# |$)/);
  return m ? m[1].trim() : '';
}

/** 从 MD 中提取 Key Takeaways */
function extractTakeaways(md: string): string {
  const m = md.match(/## Key Takeaways([\s\S]*?)(?=\n## |\n# |$)/);
  return m ? m[1].trim() : '';
}

export interface S5570KnowledgeChunk {
  title: string;
  config_blocks: string[];
  anti_patterns: string;
  takeaways: string;
}

export interface S5570Knowledge {
  available: boolean;
  chunks: S5570KnowledgeChunk[];
  cheatsheet_commands: string;  // 快速命令速查
}

let _cache: S5570Knowledge | null = null;

export function loadS5570Knowledge(): S5570Knowledge {
  if (_cache) return _cache;

  if (!fs.existsSync(CHAPTERS_DIR)) {
    _cache = { available: false, chunks: [], cheatsheet_commands: '' };
    return _cache;
  }

  const chunks: S5570KnowledgeChunk[] = [];

  try {
    const files = fs.readdirSync(CHAPTERS_DIR).filter(f => f.endsWith('.md')).sort();
    for (const file of files) {
      const content = fs.readFileSync(path.join(CHAPTERS_DIR, file), 'utf-8');
      const titleMatch = content.match(/^# (.+)/m);
      const title = titleMatch ? titleMatch[1] : file.replace('.md', '');
      chunks.push({
        title,
        config_blocks: extractConfigBlocks(content),
        anti_patterns: extractAntiPatterns(content),
        takeaways: extractTakeaways(content),
      });
    }
  } catch (e) {
    console.warn('[s5570Knowledge] Failed to load chapters:', e);
  }

  let cheatsheet_commands = '';
  try {
    if (fs.existsSync(CHEATSHEET_PATH)) {
      const raw = fs.readFileSync(CHEATSHEET_PATH, 'utf-8');
      // 只取常用命令速查部分（代码块内容）
      const allBlocks = extractConfigBlocks(raw);
      cheatsheet_commands = allBlocks.join('\n\n');
    }
  } catch (e) {
    console.warn('[s5570Knowledge] Failed to load cheatsheet:', e);
  }

  _cache = { available: chunks.length > 0, chunks, cheatsheet_commands };
  return _cache;
}

/** 根据查询关键词，找到最相关的知识块并返回上下文文本 */
export function retrieveS5570Context(query: string, topK: number = 2): string {
  const knowledge = loadS5570Knowledge();
  if (!knowledge.available) return '';

  const q = query.toLowerCase();

  // 关键词到章节的映射
  const keywordMap: Record<string, string[]> = {
    'vlan|trunk|access|hybrid|端口隔离|链路聚合|lacp|聚合': ['二层交换'],
    'ssh|telnet|login|登录|用户角色|rbac|local-user|管理': ['基础配置'],
    'aaa|radius|802.1x|dot1x|mac认证|portal|端口安全': ['安全配置'],
    'dhcp|ip地址|vlan.interface|svi|三层|网关|路由': ['IP业务', 'DHCP'],
    'vrrp|irf|双机|热备|高可用|堆叠': ['可靠性', 'VRRP', 'IRF'],
    'snmp|ntp|syslog|日志|监控|trap': ['网络管理', 'SNMP', 'NTP'],
  };

  const scored = knowledge.chunks.map(chunk => {
    let score = 0;
    const haystack = chunk.title.toLowerCase();

    // 直接标题命中
    if (haystack.split(/[\s\-\/]/).some(word => q.includes(word) && word.length >= 2)) {
      score += 10;
    }

    // 关键词映射命中
    for (const [pattern, titles] of Object.entries(keywordMap)) {
      if (new RegExp(pattern).test(q)) {
        if (titles.some(t => chunk.title.includes(t))) {
          score += 8;
        }
      }
    }

    // 配置块内容命中
    const blockContent = chunk.config_blocks.join(' ').toLowerCase();
    const queryWords = q.split(/\s+/).filter(w => w.length >= 2);
    for (const word of queryWords) {
      if (blockContent.includes(word)) score += 2;
    }

    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter(s => s.score > 0).slice(0, topK);

  if (top.length === 0) return '';

  const parts = top.map(({ chunk }) => {
    const blocks = chunk.config_blocks.slice(0, 3).join('\n\n');
    const takeaways = chunk.takeaways ? `\n关键要点：\n${chunk.takeaways}` : '';
    const antiPatterns = chunk.anti_patterns
      ? `\n常见错误（避免）：\n${chunk.anti_patterns.split('\n').slice(0, 6).join('\n')}`
      : '';
    return `### ${chunk.title}\n${blocks}${takeaways}${antiPatterns}`;
  });

  return parts.join('\n\n---\n\n');
}

/** 清除缓存（用于热更新） */
export function invalidateS5570Cache(): void {
  _cache = null;
}
