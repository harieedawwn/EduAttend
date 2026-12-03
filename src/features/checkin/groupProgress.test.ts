import { describe, expect, it } from 'vitest';
import { unfinishedGroups } from './groupProgress';
import type { GroupDone } from '../../types/attendance';

const done = (g: number): [number, GroupDone] => [g, { sessionId: 's', group: g, classId: 'C', done: true, by: 'm', at: 1, hlc: '' }];

describe('unfinishedGroups (bugs-1.0 #13)', () => {
  it('lists the tổ that are not done, in order', () => expect(unfinishedGroups([1, 2, 3, 4], new Map([done(2), done(4)]))).toEqual([1, 3]));
  it('empty when every tổ is done', () => expect(unfinishedGroups([1, 2], new Map([done(1), done(2)]))).toEqual([]));
});
