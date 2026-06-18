// 配置指导（典型配置举例）服务
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

export interface GuideFile {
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

// 当前支持的指导（写死，后续可扩展为目录扫描）
const GUIDES: Array<{
  id: string;
  module: string;          // 模块名（用于左栏分组）
  title: string;           // 显示名
  file: string;            // 数据文件
}> = [
  {
    id: 'vlan',
    module: '二层技术-以太网交换',
    title: '08-VLAN 配置',
    file: 'guide-vlan-R6636.json',
  },
  // TODO: 后续抓更多分册
];

const cache = new Map<string, GuideFile>();

function loadGuide(file: string): GuideFile {
  if (cache.has(file)) return cache.get(file)!;
  const fullPath = path.join(__dirname, '../../data', file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Guide file not found: ${fullPath}`);
  }
  const data: GuideFile = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
  cache.set(file, data);
  return data;
}

/** 列出所有分册及其场景概要（用于 /guide 主页） */
export function listGuides() {
  return GUIDES.map((g) => {
    const data = loadGuide(g.file);
    return {
      id: g.id,
      module: g.module,
      title: g.title,
      doc_title: data.meta.doc_title,
      source_url: data.meta.source_url,
      total: data.meta.total_scenarios,
      scenarios: data.scenarios.map((s) => ({
        id: s.id,
        section_no: s.section_no,
        title: s.title,
        role_count: s.steps.length,
        cmd_count: s.steps.reduce((a, x) => a + x.commands.length, 0),
        requirement_brief: s.requirement.slice(0, 100),
      })),
    };
  });
}

/** 取单个分册的全部数据（含完整 scenarios） */
export function getGuide(guideId: string): GuideFile {
  const g = GUIDES.find((x) => x.id === guideId);
  if (!g) throw new Error(`Guide ${guideId} not found`);
  return loadGuide(g.file);
}

/** 取单个场景详情 */
export function getScenario(guideId: string, scenarioId: string): Scenario {
  const guide = getGuide(guideId);
  const sc = guide.scenarios.find((s) => s.id === scenarioId);
  if (!sc) throw new Error(`Scenario ${scenarioId} not found in guide ${guideId}`);
  return sc;
}
