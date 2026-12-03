// Open/close state of the guide. Tiny and eager: the Guide itself is a lazy chunk.
import { create } from 'zustand';
import { getMeta, setMeta } from '../../db/schema';
import type { Role } from '../../types/attendance';

/** 'first' = right after onboarding (last button "Bắt đầu điểm danh"); 'settings' = reopened ("Xong"). */
export type GuideFrom = 'first' | 'settings';
interface State { open?: { role: Role; from: GuideFrom } }

export const useGuide = create<State>(() => ({}));
const seenKey = (role: Role) => `guideSeen:${role}`;

export const openGuide = (role: Role, from: GuideFrom) => useGuide.setState({ open: { role, from } });

export function closeGuide() {
  const o = useGuide.getState().open;
  if (!o) return;
  useGuide.setState({ open: undefined });
  void setMeta(seenKey(o.role), true);
}

/** Show the guide once per role, the first time a class with that role opens. */
export async function maybeFirstGuide(role: Role) {
  if (useGuide.getState().open) return;
  if (await getMeta(seenKey(role), false)) return;
  openGuide(role, 'first');
}
