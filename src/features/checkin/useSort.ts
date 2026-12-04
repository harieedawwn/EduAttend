// Sort choice of the Danh sách view, remembered per class on this device.
import { useState } from 'react';

export type Sort = 'order' | 'name' | 'group';
const key = (classId: string) => `ea:sort:${classId}`;

export function useSort(classId: string): [Sort, (s: Sort) => void] {
  const [sort, set] = useState<Sort>(() => {
    try { const v = localStorage.getItem(key(classId)); return v === 'name' || v === 'group' ? v : 'order'; } catch { return 'order'; }
  });
  return [sort, (s) => { set(s); try { localStorage.setItem(key(classId), s); } catch { /* private mode: not remembered */ } }];
}
