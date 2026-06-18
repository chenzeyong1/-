import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// V6 重构：两级导航
// - activeChapter：当前点入的章节号（"03"），null 表示在 Level1 网格
// - activeSubtopic：当前 Tab 选中的子主题号（"08"），仅在 Level2 有效
// - cmdStates：每条命令的启用状态 + 参数（跨章节累积，便于一次复制多模块的脚本）

export interface CmdState {
  params: Record<string, unknown>;
  iface?: string;
  enabled: boolean;
}

interface ComposerState {
  activeChapter: string | null;
  activeSubtopic: string | null;
  cmdStates: Record<string, CmdState>;

  enterChapter: (chapterNo: string, defaultSubtopic?: string) => void;
  exitChapter: () => void;
  setSubtopic: (no: string) => void;

  toggleCmd: (cmdId: string, enabled: boolean) => void;
  setParam: (cmdId: string, key: string, value: unknown) => void;
  setIface: (cmdId: string, iface: string) => void;
  clearAll: () => void;
}

export const useComposerStore = create<ComposerState>()(
  persist(
    (set) => ({
      activeChapter: null,
      activeSubtopic: null,
      cmdStates: {},

      enterChapter: (chapterNo, defaultSubtopic) =>
        set({ activeChapter: chapterNo, activeSubtopic: defaultSubtopic ?? null }),
      exitChapter: () => set({ activeChapter: null, activeSubtopic: null }),
      setSubtopic: (no) => set({ activeSubtopic: no }),

      toggleCmd: (cmdId, enabled) =>
        set((s) => ({
          cmdStates: {
            ...s.cmdStates,
            [cmdId]: { ...(s.cmdStates[cmdId] ?? { params: {} }), enabled },
          },
        })),
      setParam: (cmdId, key, value) =>
        set((s) => ({
          cmdStates: {
            ...s.cmdStates,
            [cmdId]: {
              ...(s.cmdStates[cmdId] ?? { params: {}, enabled: false }),
              params: { ...(s.cmdStates[cmdId]?.params ?? {}), [key]: value },
            },
          },
        })),
      setIface: (cmdId, iface) =>
        set((s) => ({
          cmdStates: {
            ...s.cmdStates,
            [cmdId]: {
              ...(s.cmdStates[cmdId] ?? { params: {}, enabled: false }),
              iface,
            },
          },
        })),
      clearAll: () =>
        set({ activeChapter: null, activeSubtopic: null, cmdStates: {} }),
    }),
    { name: 'h3c-studio-composer-v6' }, // v6: 两级导航
  ),
);
