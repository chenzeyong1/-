// 命令模板渲染 + 脚本合成的纯函数工具

import type { AtomicCommand } from '../api/h3c';

export function renderCommand(
  template: string,
  placeholders: AtomicCommand['placeholders'],
  params: Record<string, unknown>,
): string {
  let result = template;

  result = result.replace(/\[\s*([^\[\]]+?)\s*\]/g, (_f, inner) => {
    let hasValue = false;
    for (const p of placeholders) {
      const re = new RegExp(`\\b${escapeReg(p.name.split(' ')[0])}\\b`);
      if (re.test(inner)) {
        const v = params[p.name];
        if (v === true) return inner;
        if (v !== undefined && v !== '' && v !== null && v !== false) hasValue = true;
      }
    }
    return hasValue ? inner : '';
  });

  result = result.replace(/\{\s*([^{}]+?)\s*\}/g, (_f, inner) => {
    const options = inner.split('|').map((s: string) => s.trim());
    for (const opt of options) {
      for (const p of placeholders) {
        const re = new RegExp(`\\b${escapeReg(p.name.split(' ')[0])}\\b`);
        if (re.test(opt)) {
          const v = params[p.name];
          if (v !== undefined && v !== '' && v !== null && v !== false) return opt;
        }
      }
    }
    return options[0];
  });

  for (const p of placeholders) {
    const v = params[p.name];
    const token = p.name.split(' ')[0];
    if (v !== undefined && v !== '' && v !== null && v !== false) {
      result = result.replace(
        new RegExp(`\\b${escapeReg(token)}\\b`, 'g'),
        v === true ? token : String(v),
      );
    }
  }
  return result.replace(/\s+/g, ' ').trim();
}

export interface ComposeItem {
  cmd: AtomicCommand;
  params: Record<string, unknown>;
  iface?: string;
}

/** 按 context 归组合成脚本（用于右栏 Monaco 实时预览） */
export function composeScript(items: ComposeItem[]): string {
  if (items.length === 0) return '';
  const sysCmds: string[] = [];
  const vlanMap = new Map<string, string[]>();
  const ifaceMap = new Map<string, string[]>();
  const otherCmds: string[] = [];

  for (const it of items) {
    const rendered = renderCommand(it.cmd.command_template, it.cmd.placeholders, it.params);
    const ctx = it.cmd.context;
    if (ctx === '系统视图') {
      sysCmds.push(rendered);
    } else if (ctx === 'VLAN视图') {
      const vid = String(it.params['vlan-id1'] ?? 'unknown');
      if (!vlanMap.has(vid)) vlanMap.set(vid, []);
      vlanMap.get(vid)!.push(rendered);
    } else if (ctx.includes('接口') || ctx.includes('Ethernet')) {
      const ifn = it.iface || '<interface-name>';
      if (!ifaceMap.has(ifn)) ifaceMap.set(ifn, []);
      ifaceMap.get(ifn)!.push(rendered);
    } else {
      otherCmds.push(rendered);
    }
  }

  const lines: string[] = [];
  lines.push('# === H3C Config Studio 生成 ===');
  lines.push(`# 共 ${items.length} 条命令\n`);
  lines.push('system-view');
  lines.push(...sysCmds);
  for (const [vid, cmds] of vlanMap) {
    lines.push(`# --- VLAN ${vid} ---`);
    lines.push(`vlan ${vid}`);
    lines.push(...cmds);
    lines.push('quit');
  }
  for (const [ifn, cmds] of ifaceMap) {
    lines.push(`# --- Interface ${ifn} ---`);
    lines.push(`interface ${ifn}`);
    lines.push(...cmds);
    lines.push('quit');
  }
  if (otherCmds.length > 0) {
    lines.push('# --- 其它 ---');
    lines.push(...otherCmds);
  }
  lines.push('return', 'save force');
  return lines.join('\n');
}

function escapeReg(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function downloadFile(name: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
