// The only place that writes data (CLAUDE.md). Each action writes the row with a fresh HLC AND appends an Op
// to the outbox in one transaction. Skeleton: later phases add the rest (closeSession, upsertStudent, …).
import { db, getMeta, setMeta } from './schema';
import { newId, sessionId as makeSessionId } from './ids';
import { Hlc, type HlcState } from '../sync/hlc';
import type { ClassSettings, GroupDone, HHmm, LocalClass, Mark, MarkSource, MarkStatus, Mode, Reason, Seat, Session, Slot, Student } from '../types/attendance';

let clock: Hlc | null = null;

async function getClock(): Promise<Hlc> {
  if (clock) return clock;
  let deviceId = await getMeta<string>('deviceId', '');
  if (!deviceId) { deviceId = newId(); await setMeta('deviceId', deviceId); }
  clock = new Hlc(deviceId, await getMeta<HlcState>('hlc', { ms: 0, counter: 0 }));
  return clock;
}

/** test helper */
export function resetClock() { clock = null; }

export interface SetMarkInput {
  sessionId: string; studentId: string; classId: string; date: string;
  status: MarkStatus; time?: HHmm; reason?: Reason; by?: string; source?: MarkSource;
}

export async function setMark(i: SetMarkInput): Promise<Mark> {
  const c = await getClock();
  return db.transaction('rw', db.marks, db.outbox, db.meta, async () => {
    const mark: Mark = {
      sessionId: i.sessionId, studentId: i.studentId, classId: i.classId, date: i.date,
      status: i.status, by: i.by ?? 'local', source: i.source ?? 'tap', hlc: c.tick(),
      ...(i.time ? { time: i.time } : {}), ...(i.reason ? { reason: i.reason } : {}),
    };
    await db.marks.put(mark);
    await db.outbox.add({ opId: crypto.randomUUID(), classId: i.classId, createdAt: Date.now(), kind: 'mark', mark });
    await setMeta('hlc', c.state);
    return mark;
  });
}

// ---------- roster actions (P04) ----------
export interface NewStudent { name: string; group: number; roleTag?: Student['roleTag'] }
export const DEFAULT_SETTINGS: ClassSettings = {
  mode: 'tap', view: 'map', groups: 4, level: 'thcs_thpt', mainSlot: 'S', seatsPerDesk: 2, desksPerColumn: 5, schoolYearStart: '09-01',
};

const clean = (n: string) => n.replace(/\s+/g, ' ').trim();

/** Default layout: tổ N = dãy N, students fill desks in roster order. */
export function defaultSeat(indexInGroup: number, group: number, seatsPerDesk: number) {
  return { col: group - 1, row: Math.floor(indexInGroup / seatsPerDesk), pos: indexInGroup % seatsPerDesk };
}

/** Create a local class (owner) with its students in one transaction. */
export async function createClass(name: string, settings: Partial<ClassSettings>, students: NewStudent[], sample = false): Promise<LocalClass> {
  const c = await getClock();
  return db.transaction('rw', db.classes, db.students, db.outbox, db.meta, async () => {
    const st = { ...DEFAULT_SETTINGS, ...settings };
    const perGroup = new Map<number, number>();
    const rows: Student[] = students.filter((s) => clean(s.name)).map((s, order) => {
      const i = perGroup.get(s.group) ?? 0;
      perGroup.set(s.group, i + 1);
      return { id: newId(), classId: '', name: clean(s.name), group: s.group, order, seat: defaultSeat(i, s.group, st.seatsPerDesk), archived: false, hlc: c.tick(), ...(s.roleTag ? { roleTag: s.roleTag } : {}) };
    });
    st.desksPerColumn = Math.max(1, Math.ceil(Math.max(0, ...perGroup.values()) / st.seatsPerDesk));
    const cls: LocalClass = { id: newId(), name: clean(name), settings: st, createdAt: Date.now(), hlc: c.tick(), myRole: 'owner', cursor: 0, ...(sample ? { sample: true } : {}) };
    await db.classes.put(cls);
    await db.outbox.add({ opId: crypto.randomUUID(), classId: cls.id, createdAt: Date.now(), kind: 'class', cls: { id: cls.id, name: cls.name, settings: cls.settings, hlc: cls.hlc } });
    for (const r of rows) {
      r.classId = cls.id;
      await db.students.put(r);
      await db.outbox.add({ opId: crypto.randomUUID(), classId: cls.id, createdAt: Date.now(), kind: 'student', student: r });
    }
    await setMeta('hlc', c.state);
    return cls;
  });
}

async function putStudent(s: Student) {
  const c = await getClock();
  s.hlc = c.tick();
  await db.students.put(s);
  await db.outbox.add({ opId: crypto.randomUUID(), classId: s.classId, createdAt: Date.now(), kind: 'student', student: s });
  await setMeta('hlc', c.state);
}

/** Add one student to the end of a tổ (next free seat in that dãy). */
export async function addStudent(classId: string, name: string, group: number): Promise<Student> {
  return db.transaction('rw', db.classes, db.students, db.outbox, db.meta, async () => {
    const cls = await db.classes.get(classId);
    const all = await db.students.where('classId').equals(classId).toArray();
    const inGroup = all.filter((s) => s.group === group && !s.archived).length;
    const s: Student = {
      id: newId(), classId, name: clean(name), group, order: Math.max(-1, ...all.map((x) => x.order)) + 1, archived: false, hlc: '',
      seat: defaultSeat(inGroup, group, cls?.settings.seatsPerDesk ?? 2),
    };
    await putStudent(s);
    return s;
  });
}

export async function updateStudent(id: string, patch: Partial<Pick<Student, 'name' | 'group' | 'roleTag'>>): Promise<void> {
  await db.transaction('rw', db.classes, db.students, db.outbox, db.meta, async () => {
    const cur = await db.students.get(id);
    if (!cur) return;
    const next: Student = { ...cur, ...patch };
    if (patch.name !== undefined) next.name = clean(patch.name) || cur.name;
    if (patch.group !== undefined && patch.group !== cur.group) {
      const cls = await db.classes.get(cur.classId);
      const inGroup = (await db.students.where('classId').equals(cur.classId).toArray()).filter((s) => s.group === patch.group && !s.archived).length;
      next.seat = defaultSeat(inGroup, patch.group, cls?.settings.seatsPerDesk ?? 2);
    }
    if (patch.roleTag === undefined && 'roleTag' in patch) delete next.roleTag;
    await putStudent(next);
  });
}

export const archiveStudent = (id: string, archived = true) =>
  db.transaction('rw', db.students, db.outbox, db.meta, async () => {
    const cur = await db.students.get(id);
    if (cur) await putStudent({ ...cur, archived, seat: archived ? null : cur.seat });
  });

// ---------- session / mark actions (P05) ----------

async function putSession(s: Session) {
  const c = await getClock();
  s.hlc = c.tick();
  await db.sessions.put(s);
  await db.outbox.add({ opId: crypto.randomUUID(), classId: s.classId, createdAt: Date.now(), kind: 'session', session: s });
  await setMeta('hlc', c.state);
}

/** The session row for class+date+slot, created (open) if missing. */
export async function ensureSession(classId: string, date: string, slot: Slot, mode: Mode): Promise<Session> {
  return db.transaction('rw', db.sessions, db.outbox, db.meta, async () => {
    const id = makeSessionId(classId, date, slot);
    const cur = await db.sessions.get(id);
    if (cur) return cur;
    const s: Session = { id, classId, date, slot, mode, status: 'open', hlc: '' };
    await putSession(s);
    return s;
  });
}

/** Mark one student; creates the session first when needed. Same transaction, so a reload never sees half. */
export async function markStudent(i: SetMarkInput & { slot: Slot; mode: Mode }): Promise<Mark> {
  return db.transaction('rw', db.sessions, db.marks, db.outbox, db.meta, async () => {
    await ensureSession(i.classId, i.date, i.slot, i.mode);
    return setMark(i);
  });
}

export async function closeSession(classId: string, date: string, slot: Slot, mode: Mode, by = 'local'): Promise<Session> {
  return db.transaction('rw', db.sessions, db.outbox, db.meta, async () => {
    const s = await ensureSession(classId, date, slot, mode);
    const next: Session = { ...s, status: 'closed', closedAt: Date.now(), closedBy: by };
    await putSession(next);
    return next;
  });
}

export async function reopenSession(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, db.outbox, db.meta, async () => {
    const s = await db.sessions.get(id);
    if (!s || s.status === 'open') return;
    const next: Session = { ...s, status: 'open' };
    delete next.closedAt; delete next.closedBy;
    await putSession(next);
  });
}

/** Tổ trưởng: "Xong tổ N" (done=false undoes it). */
export async function setGroupDone(classId: string, date: string, slot: Slot, mode: Mode, group: number, done: boolean, by = 'local'): Promise<GroupDone> {
  return db.transaction('rw', db.sessions, db.groupsDone, db.outbox, db.meta, async () => {
    const s = await ensureSession(classId, date, slot, mode);
    const c = await getClock();
    const g: GroupDone = { sessionId: s.id, group, classId, done, by, at: Date.now(), hlc: c.tick() };
    await db.groupsDone.put(g);
    await db.outbox.add({ opId: crypto.randomUUID(), classId, createdAt: Date.now(), kind: 'groupDone', groupDone: g });
    await setMeta('hlc', c.state);
    return g;
  });
}

const sameSeat = (a: Seat | null, b: Seat | null) => !!a && !!b && a.col === b.col && a.row === b.row && a.pos === b.pos;

/** "Sắp chỗ": move a student to `to`; whoever sits there takes the student's old seat. */
export async function moveSeat(studentId: string, to: Seat): Promise<void> {
  await db.transaction('rw', db.students, db.outbox, db.meta, async () => {
    const a = await db.students.get(studentId);
    if (!a || sameSeat(a.seat, to)) return;
    const b = (await db.students.where('classId').equals(a.classId).toArray()).find((s) => !s.archived && s.id !== a.id && sameSeat(s.seat, to));
    const from = a.seat;
    await putStudent({ ...a, seat: { ...to } });
    if (b) await putStudent({ ...b, seat: from ? { ...from } : null });
  });
}
