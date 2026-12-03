import { addNames, cycleTag, emptyDraft, setGroups, toStudents } from './draft';

describe('draft', () => {
  it('adds 45 names across 4 tổ and exports students', () => {
    let d = emptyDraft();
    for (let g = 1; g <= 4; g++) d = addNames(d, g, Array.from({ length: g === 1 ? 12 : 11 }, (_, i) => `Học Sinh ${g}${i}`));
    expect(toStudents(d)).toHaveLength(45);
    expect(toStudents(d)[0]).toMatchObject({ group: 1 });
  });
  it('tags: one tổ trưởng per tổ, max 2 lớp trưởng', () => {
    let d = addNames(emptyDraft(), 1, ['A B', 'C D', 'E F', 'G H']);
    const k = d.lists[0]!.map((r) => r.key);
    d = cycleTag(d, 1, k[0]!); expect(d.to[1]).toBe(k[0]);
    d = cycleTag(d, 1, k[1]!); expect(d.to[1]).toBe(k[1]); // replaces
    d = cycleTag(d, 1, k[0]!); d = cycleTag(d, 1, k[0]!); expect(d.lop).toEqual([k[0]]);
    d = cycleTag(d, 1, k[2]!); d = cycleTag(d, 1, k[2]!); expect(d.lop).toEqual([k[0], k[2]]);
    d = cycleTag(d, 1, k[3]!); d = cycleTag(d, 1, k[3]!); expect(d.lop).toHaveLength(2); // third skips to none
    expect(d.to[1]).toBeUndefined();
  });
  it('reducing tổ merges the extras into the last', () => {
    let d = addNames(emptyDraft(), 4, ['X Y']);
    d = setGroups(d, 2);
    expect(d.lists).toHaveLength(2);
    expect(toStudents(d)).toEqual([{ name: 'X Y', group: 2 }]);
  });
});
