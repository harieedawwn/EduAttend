import type { GroupDone } from '../../types/attendance';

/** Tổ that have students but no "Xong tổ" yet (bugs-1.0 #13). */
export const unfinishedGroups = (groups: number[], done: ReadonlyMap<number, GroupDone>): number[] => groups.filter((g) => !done.has(g));
