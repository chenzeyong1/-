import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Target } from '../api/h3c';

interface TargetState {
  target: Target | null;
  setTarget: (t: Target) => void;
}

export const useTargetStore = create<TargetState>()(
  persist(
    (set) => ({
      target: null,
      setTarget: (t) => set({ target: t }),
    }),
    { name: 'h3c-studio-target' },
  ),
);
