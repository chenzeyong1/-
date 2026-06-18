import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AtomicCommand } from '../api/h3c';

export interface CartItem {
  cmdId: string;
  cmd: AtomicCommand;
  params: Record<string, unknown>;
  iface?: string;
  addedAt: number;
}

interface CartState {
  items: CartItem[];
  add: (item: CartItem) => void;
  remove: (cmdId: string) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (item) =>
        set((s) => {
          const filtered = s.items.filter((x) => x.cmdId !== item.cmdId);
          return { items: [...filtered, item] };
        }),
      remove: (cmdId) => set((s) => ({ items: s.items.filter((x) => x.cmdId !== cmdId) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'h3c-studio-cart' },
  ),
);
