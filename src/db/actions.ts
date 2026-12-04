// The only place that writes data (CLAUDE.md). Each action writes the row with a fresh HLC AND appends an Op
// to the outbox in one transaction. Skeleton: later phases add the rest (closeSession, upsertStudent, …).
import type { Table } from 'dexie';
import { db, getMeta, setMeta } from './schema';
import { localDate, newId, sessionId as makeSessionId } from './ids';
import { isAbsent, isLate, NOTE_MAX, type ReasonCode } from '../types/attendance';
import { reasonFields, reasonsOf } from '../lib/reasons';
import { DEFAULT_SEM2_START, DEFAULT_YEAR_END, DEFAULT_YEAR_START, normalizeSettings } from '../lib/settings';
import { newCardToken } from '../lib/qr-crypto';
import { CLASS_NAME_MAX, NAME_MAX } from '../lib/text';
import { Hlc, type HlcState } from '../sync/hlc';
import { sortByName } from '../lib/sortVi';
import { isSunday as isSundayDate, schoolDays } from '../lib/schoolDays';
import type { ClassSettings, FailedOp, GroupDone, HHmm, LocalClass, LocalDate, Mark, MarkSource, MarkStatus, Member, Mode, Op, Reason, Role, Session, Slot, Student, SyncResponse } from '../types/attendance';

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
  status: MarkStatus; time?: HHmm; by?: string; source?: MarkSource;
  /** 2.0 chips; stored together with the legacy mirror `reason` */
  reasons?: readonly ReasonCode[]; note?: string;
  /** 1.1-style single reason (older callers); becomes reasons too */
  reason?: Reason;
}

/** reasons + legacy mirror + note; a lone 1.1 `reason` is lifted to `reasons` so every 2.0 mark carries both. */
function markReason(i: Pick<SetMarkInput, 'reason' | 'reasons' | 'note'>): Pick<Mark, 'reason' | 'reasons' | 'note'> {
  const codes: ReasonCode[] = i.reasons ? [...i.reasons] : i.reason ? [({ om: 'suc_khoe', gia_dinh: 'gia_dinh', khac: 'khac' } as const)[i.reason]] : [];
  const note = i.note?.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
  return { ...reasonFields(codes), ...(note ? { note } : {}) };
}

export async function setMark(i: SetMarkInput): Promise<Mark> {
  const c = await getClock();
  return db.transaction('rw', db.marks, db.outbox, db.meta, async () => {
    const mark: Mark = {
      sessionId: i.sessionId, studentId: i.studentId, classId: i.classId, date: i.date,
      status: i.status, by: i.by ?? 'local', source: i.source ?? 'tap', hlc: c.tick(),
      ...(i.time ? { time: i.time } : {}), ...markReason(i),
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
  mode: 'tap', view: 'list', groups: 4, level: 'thcs_thpt', mainSlot: 'S', seatsPerDesk: 2, desksPerColumn: 5,
  schoolYearStart: DEFAULT_YEAR_START, sem2Start: DEFAULT_SEM2_START, yearEnd: DEFAULT_YEAR_END,
};

const clean = (n: string) => n.replace(/\s+/g, ' ').trim();
const cleanName = (n: string) => clean(n).slice(0, NAME_MAX).trim();

/** Default layout: tổ N = dãy N, students fill desks in roster order. */
export function defaultSeat(indexInGroup: number, group: number, seatsPerDesk: number) {
  return { col: group - 1, row: Math.floor(indexInGroup / seatsPerDesk), pos: indexInGroup % seatsPerDesk };
}

/** Create a local class (owner) with its students in one transaction. */
export async function createClass(name: string, settings: Partial<ClassSettings>, students: NewStudent[], sample = false): Promise<LocalClass> {
  const c = await getClock();
  return db.transaction('rw', db.classes, db.students, db.outbox, db.meta, async () => {
    const st = normalizeSettings({ ...DEFAULT_SETTINGS, ...settings });
    const today = localDate();
    const perGroup = new Map<number, number>();
    const rows: Student[] = students.filter((s) => cleanName(s.name)).map((s, order) => {
      const i = perGroup.get(s.group) ?? 0;
      perGroup.set(s.group, i + 1);
      return { id: newId(), classId: '', name: cleanName(s.name), group: s.group, order, seat: defaultSeat(i, s.group, st.seatsPerDesk), archived: false, enrolledAt: today, hlc: c.tick(), ...(s.roleTag ? { roleTag: s.roleTag } : {}) };
    });
    st.desksPerColumn = Math.max(1, Math.ceil(Math.max(0, ...perGroup.values()) / st.seatsPerDesk));
    const cls: LocalClass = { id: newId(), name: clean(name).slice(0, CLASS_NAME_MAX).trim(), settings: st, createdAt: Date.now(), hlc: c.tick(), myRole: 'owner', cursor: 0, ...(sample ? { sample: true } : {}) };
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
      id: newId(), classId, name: cleanName(name), group, order: Math.max(-1, ...all.map((x) => x.order)) + 1, archived: false, enrolledAt: localDate(), hlc: '',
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
    if (patch.name !== undefined) next.name = cleanName(patch.name) || cur.name;
    if (patch.group !== undefined && patch.group !== cur.group) {
      const cls = await db.classes.get(cur.classId);
      const inGroup = (await db.students.where('classId').equals(cur.classId).toArray()).filter((s) => s.group === patch.group && !s.archived).length;
      next.seat = defaultSeat(inGroup, patch.group, cls?.settings.seatsPerDesk ?? 2);
    }
    if (patch.roleTag === undefined && 'roleTag' in patch) delete next.roleTag;
    await putStudent(next);
  });
}

/** "Chuyển khỏi lớp" (archived = true) from `date` on, default today; false brings the student back. */
export const archiveStudent = (id: string, archived = true, date: LocalDate = localDate()) =>
  db.transaction('rw', db.students, db.outbox, db.meta, async () => {
    const cur = await db.students.get(id);
    if (!cur) return;
    const next: Student = { ...cur, archived, seat: archived ? null : cur.seat };
    if (archived) next.archivedAt = date; else delete next.archivedAt;
    await putStudent(next);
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
export async function markStudent(i: SetMarkInput & { slot: Slot; mode: Mode }): Promise<Mark | null> {
  return db.transaction('rw', db.classes, db.sessions, db.marks, db.outbox, db.meta, async () => {
    if ((await db.classes.get(i.classId))?.yearClosed) return null; // P24: last year's class is read-only
    // a closed session is locked for every role until "Mở lại" (bugs-1.0 #2)
    const cur = await db.sessions.get(makeSessionId(i.classId, i.date, i.slot));
    if (cur && cur.status !== 'open') return null; // closed or holiday: locked until reopened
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

export interface RangeInput {
  classId: string; studentId: string; from: LocalDate; to: LocalDate; status: 'abs_ex' | 'abs_unex';
  reasons?: readonly ReasonCode[]; note?: string; by?: string;
}
/** What a range wrote, to undo it in one go: per date the mark that was there before (none = it was default-present). */
export interface RangeResult { marks: Mark[]; before: (Mark | undefined)[]; skipped: number }

/** "Nghỉ nhiều ngày": abs_ex/abs_unex on the main buổi of every school day in from..to (no Sundays, no holiday days).
 *  Days whose buổi is already closed are left alone (counted in `skipped`). One transaction, so one undo. */
export async function markRange(i: RangeInput): Promise<RangeResult> {
  return db.transaction('rw', db.classes, db.sessions, db.marks, db.outbox, db.meta, async () => {
    const out: RangeResult = { marks: [], before: [], skipped: 0 };
    const cls = await db.classes.get(i.classId);
    if (!cls || cls.yearClosed) return out;
    const { mainSlot, mode } = cls.settings;
    const sessions = await db.sessions.where('classId').equals(i.classId).filter((s) => s.date >= i.from && s.date <= i.to).toArray();
    const holidays = new Set(sessions.filter((s) => s.status === 'holiday').map((s) => s.date));
    for (const date of schoolDays(i.from, i.to, holidays)) {
      const sid = makeSessionId(i.classId, date, mainSlot);
      if (sessions.find((s) => s.id === sid)?.status === 'closed') { out.skipped++; continue; }
      await ensureSession(i.classId, date, mainSlot, mode);
      out.before.push(await db.marks.get([sid, i.studentId]));
      out.marks.push(await setMark({ sessionId: sid, studentId: i.studentId, classId: i.classId, date, status: i.status, by: i.by, reasons: i.reasons, note: i.note }));
    }
    return out;
  });
}

/** Undo `markRange`: each day goes back to what it was (an explicit `present` when there was no mark, as a single-mark undo does). */
export async function undoRange(r: RangeResult): Promise<void> {
  await db.transaction('rw', db.marks, db.outbox, db.meta, async () => {
    for (const [k, m] of r.marks.entries()) {
      const p = r.before[k];
      await setMark({ sessionId: m.sessionId, studentId: m.studentId, classId: m.classId, date: m.date, by: m.by, status: p?.status ?? 'present', time: p?.time, reasons: p ? reasonsOf(p) : undefined, note: p?.note });
    }
  });
}

export interface CellEdit { studentId: string; date: LocalDate; status: MarkStatus }

/** Sổ chuyên cần edit mode (spec v2 §5): write a block of cells in one transaction (one undo = `undoRange`).
 *  Each date goes to the buổi that counts (closed S/C, main slot first), else the main-slot session; closed ones
 *  are edited in place. A past school day with no session gets a closed main session (the teacher is filling the
 *  register after the fact); today gets an open one. Sundays, holidays and future days are skipped. Reasons stay
 *  when the kind (nghỉ / trễ) is unchanged. */
export async function editCells(classId: string, edits: readonly CellEdit[], by = 'local', today: LocalDate = localDate()): Promise<RangeResult> {
  return db.transaction('rw', db.classes, db.sessions, db.marks, db.outbox, db.meta, async () => {
    const out: RangeResult = { marks: [], before: [], skipped: 0 };
    const cls = await db.classes.get(classId);
    if (!cls || cls.yearClosed) return out;
    const { mainSlot, mode } = cls.settings;
    const dates = [...new Set(edits.map((e) => e.date))];
    const target = new Map<LocalDate, string>();
    for (const date of dates) {
      const day = await db.sessions.where('classId').equals(classId).filter((s) => s.date === date).toArray();
      if (date > today || isSundayDate(date) || day.some((s) => s.status === 'holiday')) continue;
      const half = day.filter((s) => s.slot === 'S' || s.slot === 'C');
      const counted = half.filter((s) => s.status === 'closed').sort((a, b) => (a.slot === mainSlot ? -1 : b.slot === mainSlot ? 1 : 0))[0];
      let sid = counted?.id ?? half.find((s) => s.slot === mainSlot)?.id;
      if (!sid) {
        const s = await ensureSession(classId, date, mainSlot, mode);
        if (date < today) await putSession({ ...s, status: 'closed', closedAt: Date.now(), closedBy: by });
        sid = s.id;
      }
      target.set(date, sid);
    }
    for (const e of edits) {
      const sid = target.get(e.date);
      if (!sid) { out.skipped++; continue; }
      const prev = await db.marks.get([sid, e.studentId]);
      if ((prev?.status ?? 'present') === e.status) continue;
      const sameKind = prev && ((isAbsent(prev.status) && isAbsent(e.status)) || (isLate(prev.status) && isLate(e.status)));
      out.before.push(prev);
      out.marks.push(await setMark({
        sessionId: sid, studentId: e.studentId, classId, date: e.date, status: e.status, by, source: 'bulk',
        ...(sameKind ? { reasons: reasonsOf(prev), note: prev.note, time: prev.time } : {}),
      }));
    }
    return out;
  });
}

/** "Ngày nghỉ toàn lớp": one holiday session on the main slot; counts as no buổi. Marks already taken that day stay but are ignored. */
export async function setHoliday(classId: string, date: LocalDate): Promise<Session | null> {
  return db.transaction('rw', db.classes, db.sessions, db.outbox, db.meta, async () => {
    const cls = await db.classes.get(classId);
    if (!cls || cls.yearClosed) return null;
    const s = await ensureSession(classId, date, cls.settings.mainSlot, cls.settings.mode);
    const next: Session = { ...s, status: 'holiday' };
    delete next.closedAt; delete next.closedBy;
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

/** "Đánh lại STT theo ABC": roll numbers (`order`) follow the Vietnamese name order. Leavers keep their place at the end. */
export async function renumberByName(classId: string): Promise<void> {
  await db.transaction('rw', db.students, db.outbox, db.meta, async () => {
    const all = await db.students.where('classId').equals(classId).toArray();
    const active = sortByName(all.filter((s) => !s.archived), (s) => s.name);
    const rest = all.filter((s) => s.archived).sort((a, b) => a.order - b.order);
    for (const [i, s] of [...active, ...rest].entries()) if (s.order !== i) await putStudent({ ...s, order: i });
  });
}

// ---------- sync / remote actions (P06) ----------

/** Biggest HLC among the pulled rows; lexicographic order = HLC order, so one receive() is enough. */
function maxHlc(r: SyncResponse): string {
  let m = r.cls?.hlc ?? '';
  for (const l of [r.students, r.sessions, r.marks, r.groupsDone]) for (const x of l) if (x.hlc > m) m = x.hlc;
  return m;
}

/** Keep the row with the larger hlc (LWW). */
async function lww<T extends { hlc: string }>(t: { get(k: never): Promise<T | undefined>; put(v: T): Promise<unknown> }, key: unknown, row: T) {
  const cur = await t.get(key as never);
  if (!cur || row.hlc > cur.hlc) await t.put(row);
}

/** Apply one sync response to IndexedDB in one transaction: LWW merge, hlc.receive, drop acknowledged ops, move the cursor. */
export async function applyRemote(classId: string, r: SyncResponse, ackedOpIds: string[] = []): Promise<void> {
  const c = await getClock();
  await db.transaction('rw', [db.classes, db.students, db.members, db.sessions, db.marks, db.groupsDone, db.outbox, db.failedOps, db.meta], async () => {
    const local = await db.classes.get(classId);
    if (!local) return;
    const top = maxHlc(r);
    if (top) c.receive(top);
    const next: LocalClass = { ...local, cursor: Math.max(local.cursor, r.cursor) };
    if (r.cls && r.cls.hlc > local.hlc) Object.assign(next, { name: r.cls.name, settings: normalizeSettings({ ...DEFAULT_SETTINGS, ...r.cls.settings }), createdAt: r.cls.createdAt, hlc: r.cls.hlc });
    await db.classes.put(next);
    for (const s of r.students) await lww(db.students, s.id, s);
    for (const s of r.sessions) await lww(db.sessions, s.id, s);
    for (const m of r.marks) await lww(db.marks, [m.sessionId, m.studentId], m);
    for (const g of r.groupsDone) await lww(db.groupsDone, [g.sessionId, g.group], g);
    if (r.members.length) await db.members.bulkPut(r.members); // server is the only writer: plain replace
    if (ackedOpIds.length) {
      // refused ops are kept for the user (retry / drop), not silently deleted
      const why = new Map((r.rejected ?? []).map((x) => [x.opId, x.reason]));
      for (const op of await db.outbox.bulkGet(ackedOpIds)) if (op && why.has(op.opId)) await db.failedOps.put({ ...op, reason: why.get(op.opId)! });
      await db.outbox.bulkDelete(ackedOpIds);
    }
    await setMeta('hlc', c.state);
  });
}

/** Replace the member list with a fresh GET /members answer. */
export const replaceMembers = (classId: string, list: Member[]) =>
  db.transaction('rw', db.members, async () => { await db.members.where('classId').equals(classId).delete(); await db.members.bulkPut(list); });

export interface RemoteAccess { classId: string; token: string; memberId: string; role: Role; group?: number }

/** This device joins (or recovers) a class made elsewhere: empty shell, then the first snapshot. */
export async function addRemoteClass(a: RemoteAccess, first: SyncResponse): Promise<void> {
  await db.classes.put({
    id: a.classId, name: first.cls?.name ?? '', settings: DEFAULT_SETTINGS, createdAt: first.cls?.createdAt ?? Date.now(), hlc: '',
    myRole: a.role, myMemberId: a.memberId, token: a.token, cursor: 0, ...(a.group ? { myGroup: a.group } : {}),
  });
  await applyRemote(a.classId, first);
}

/** After POST /classes succeeded: this local class now syncs. */
export const markShared = (classId: string, token: string, memberId: string) =>
  db.classes.update(classId, { token, myMemberId: memberId, cursor: 0, lostAccess: false });

export const setLostAccess = (classId: string, lostAccess: boolean) => db.classes.update(classId, { lostAccess });

/** An op the server refuses with 400 even on its own can never go through; park it in failedOps so the rest can. */
export const dropOp = (opId: string, reason = 'bad_op') =>
  db.transaction('rw', db.outbox, db.failedOps, async () => {
    const op = await db.outbox.get(opId);
    if (op) await db.failedOps.put({ ...op, reason });
    await db.outbox.delete(opId);
  });

/** "Thử lại": back into the outbox (fresh createdAt so it goes last). */
export const retryFailedOps = (classId: string) =>
  db.transaction('rw', db.outbox, db.failedOps, async () => {
    const list: FailedOp[] = await db.failedOps.where('classId').equals(classId).toArray();
    for (const { reason: _reason, ...op } of list) await db.outbox.put({ ...op, createdAt: Date.now() } as Op);
    await db.failedOps.where('classId').equals(classId).delete();
  });
/** "Bỏ": forget the refused ops of a class. */
export const discardFailedOps = (classId: string) => db.failedOps.where('classId').equals(classId).delete();

// ---------- class settings / local removal (bugs-1.0 #3, #10) ----------
export async function updateClassSettings(classId: string, patch: Partial<ClassSettings>): Promise<void> {
  const c = await getClock();
  await db.transaction('rw', db.classes, db.outbox, db.meta, async () => {
    const cur = await db.classes.get(classId);
    if (!cur) return;
    const next: LocalClass = { ...cur, settings: { ...cur.settings, ...patch }, hlc: c.tick() };
    await db.classes.put(next);
    await db.outbox.add({ opId: crypto.randomUUID(), classId, createdAt: Date.now(), kind: 'class', cls: { id: classId, name: next.name, settings: next.settings, hlc: next.hlc } });
    await setMeta('hlc', c.state);
  });
}

/** "Xoá lớp khỏi máy này": local rows only; the server copy (and other members) are untouched. */
export const removeClassFromDevice = (classId: string) =>
  db.transaction('rw', [db.classes, db.students, db.members, db.sessions, db.marks, db.groupsDone, db.outbox, db.failedOps, db.meta], async () => {
    const sids = (await db.sessions.where('classId').equals(classId).primaryKeys()) as string[];
    await db.marks.where('[classId+date]').between([classId, ''], [classId, '\uffff']).delete();
    await db.groupsDone.where('sessionId').anyOf(sids).delete();
    await db.sessions.where('classId').equals(classId).delete();
    await db.students.where('classId').equals(classId).delete();
    await db.members.where('classId').equals(classId).delete();
    await db.outbox.where('classId').equals(classId).delete();
    await db.failedOps.where('classId').equals(classId).delete();
    await db.meta.bulkDelete([`studentKey:${classId}`, `classKey:${classId}`, `keyReq:${classId}`, `ownName:${classId}`]);
    await db.classes.delete(classId);
  });

// ---------- printed cards (P07) ----------
/** Printing (or reprinting) a card gives each student a fresh token; the old printed card stops working (qr.md §3).
 *  `tokens` = the ones already printed on the pages (bugs-1.0 #9: rotate only after the save/share went through). */
export async function rotateCardTokens(studentIds: string[], tokens?: ReadonlyMap<string, string>): Promise<Student[]> {
  return db.transaction('rw', db.students, db.outbox, db.meta, async () => {
    const out: Student[] = [];
    for (const id of studentIds) {
      const cur = await db.students.get(id);
      if (!cur || cur.archived) continue;
      const next: Student = { ...cur, cardToken: tokens?.get(id) ?? newCardToken() };
      await putStudent(next);
      out.push(next);
    }
    return out;
  });
}

// ---------- backup / restore, new school year (P24, spec v2 §7) ----------
export interface BackupClass { cls: Omit<LocalClass, 'token' | 'cursor'>; students: Student[]; members: Member[]; sessions: Session[]; marks: Mark[]; groupsDone: GroupDone[] }
export interface RestoreResult { classes: number; added: number; kept: number }

/** Restore merges row by row, larger hlc wins (never overwrites newer). Classes new to this device come back as local
 *  notebooks (no token: a backup never carries access). Rows that win in a class that syncs are queued like any edit. */
export async function mergeBackup(list: readonly BackupClass[]): Promise<RestoreResult> {
  const c = await getClock();
  const res: RestoreResult = { classes: 0, added: 0, kept: 0 };
  await db.transaction('rw', [db.classes, db.students, db.members, db.sessions, db.marks, db.groupsDone, db.outbox, db.meta], async () => {
    for (const b of list) {
      let local = await db.classes.get(b.cls.id);
      if (!local) { local = { ...b.cls, cursor: 0, myRole: 'owner' } as LocalClass; delete local.myMemberId; await db.classes.put(local); }
      else if (b.cls.hlc > local.hlc) await db.classes.put({ ...local, name: b.cls.name, settings: b.cls.settings, createdAt: b.cls.createdAt, hlc: b.cls.hlc });
      res.classes++;
      const sync = !!local.token;
      const take = async <T extends { hlc: string }, K>(t: Table<T, K>, key: K, row: T, op: (r: T) => Op | null) => {
        const cur = await t.get(key);
        if (cur && cur.hlc >= row.hlc) { res.kept++; return; }
        await t.put(row); res.added++;
        const o = sync ? op(row) : null;
        if (o) await db.outbox.add(o);
      };
      const base = { classId: b.cls.id, createdAt: Date.now() };
      const id = () => crypto.randomUUID();
      for (const r of b.students) await take(db.students, r.id, r, (x) => ({ ...base, opId: id(), kind: 'student', student: x }));
      for (const r of b.sessions) await take(db.sessions, r.id, r, (x) => ({ ...base, opId: id(), kind: 'session', session: x }));
      for (const r of b.marks) await take(db.marks, [r.sessionId, r.studentId] as [string, string], r, (x) => ({ ...base, opId: id(), kind: 'mark', mark: x }));
      for (const r of b.groupsDone) await take(db.groupsDone, [r.sessionId, r.group] as [string, number], r, (x) => ({ ...base, opId: id(), kind: 'groupDone', groupDone: x }));
      if (!local.token) for (const m of b.members) if (!(await db.members.get(m.id))) await db.members.put(m);
      const top = maxOf([...b.students, ...b.sessions, ...b.marks, ...b.groupsDone]);
      if (top) c.receive(top);
    }
    await setMeta('hlc', c.state);
  });
  return res;
}
const maxOf = (rows: { hlc: string }[]) => rows.reduce((a, r) => (r.hlc > a ? r.hlc : a), '');

/** "Sang năm học mới": these classes become read-only on this device (still exportable). No op: it is a device decision. */
export const closeYear = (classIds: readonly string[]) =>
  db.transaction('rw', db.classes, async () => { for (const id of classIds) await db.classes.update(id, { yearClosed: true }); });

/** After the server copy of a class was deleted: the class stays here as a local notebook; queued ops are dropped. */
export const detachFromServer = (classId: string) =>
  db.transaction('rw', db.classes, db.outbox, db.failedOps, async () => {
    await db.classes.where('id').equals(classId).modify((x) => { delete x.token; delete x.myMemberId; x.cursor = 0; });
    await db.outbox.where('classId').equals(classId).delete();
    await db.failedOps.where('classId').equals(classId).delete();
  });
