// The sync boundary (spec v2 §3): Dexie keeps plain rows; what goes to the server carries ciphertext.
// Pure functions over a CryptoKey, shared by the app and the Worker tests.
import type { Mark, Member, Op, ReasonCode, Student, SyncResponse } from '../types/attendance';
import { reasonsOf } from '../lib/reasons';
import { aad, markRowId, open, seal } from './fields';

/** Marks on the wire: `reasons` is one ciphertext of the JSON list, the 1.1 `reason` mirror is never sent. */
export async function sealMark(key: CryptoKey, m: Mark): Promise<Mark> {
  const { reason: _legacy, reasons: _list, note, ...rest } = m;
  const reasons = reasonsOf(m); // a 1.1 mark only has the single `reason`: lifted, not lost
  const id = markRowId(m.sessionId, m.studentId);
  const out: Omit<Mark, 'reasons'> & { reasons?: unknown } = { ...rest };
  if (reasons.length) out.reasons = await seal(key, aad(m.classId, 'marks', id, 'reasons'), JSON.stringify(reasons));
  if (note) out.note = await seal(key, aad(m.classId, 'marks', id, 'note'), note);
  return out as Mark; // wire shape: `reasons` is a ciphertext string here
}

export const sealStudent = async (key: CryptoKey, s: Student): Promise<Student> =>
  ({ ...s, name: await seal(key, aad(s.classId, 'students', s.id, 'name'), s.name) });

export const sealClassName = (key: CryptoKey, classId: string, name: string) => seal(key, aad(classId, 'classes', classId, 'name'), name);
export const sealMemberName = (key: CryptoKey, classId: string, memberId: string, name: string) =>
  seal(key, aad(classId, 'members', memberId, 'name'), name);

export async function sealOp(key: CryptoKey, op: Op): Promise<Op> {
  switch (op.kind) {
    case 'mark': return { ...op, mark: await sealMark(key, op.mark) };
    case 'student': return { ...op, student: await sealStudent(key, op.student) };
    case 'class': return { ...op, cls: { ...op.cls, name: await sealClassName(key, op.cls.id, op.cls.name) } };
    default: return op;
  }
}

/** What to show for a value this device cannot read (no key yet, or a broken row). */
export interface OpenCtx { key?: CryptoKey; unreadable: string; own?: { studentId: string; name: string; className: string } }

async function openMark(c: OpenCtx, m: Mark): Promise<Mark> {
  const raw = m as Mark & { reasons?: unknown };
  const id = markRowId(m.sessionId, m.studentId);
  const out: Mark = { ...m };
  if (typeof raw.reasons === 'string') {
    const t = await open(c.key, aad(m.classId, 'marks', id, 'reasons'), raw.reasons);
    let list: ReasonCode[] = [];
    try { list = t ? JSON.parse(t) as ReasonCode[] : []; } catch { /* unreadable: no reasons */ }
    if (list.length) out.reasons = list; else delete out.reasons;
  }
  if (m.note) { const n = await open(c.key, aad(m.classId, 'marks', id, 'note'), m.note); if (n) out.note = n; else delete out.note; }
  return out;
}

async function openStudent(c: OpenCtx, s: Student): Promise<Student> {
  if (c.own?.studentId === s.id) return { ...s, name: c.own.name };
  return { ...s, name: (await open(c.key, aad(s.classId, 'students', s.id, 'name'), s.name)) ?? c.unreadable };
}

async function openMember(c: OpenCtx, m: Member): Promise<Member> {
  return { ...m, name: m.name ? (await open(c.key, aad(m.classId, 'members', m.id, 'name'), m.name)) ?? c.unreadable : '' };
}

export async function openPull<T extends Omit<SyncResponse, 'rejected'>>(c: OpenCtx, r: T): Promise<T> {
  const out = { ...r };
  if (r.cls) {
    const name = c.own ? c.own.className : (await open(c.key, aad(r.cls.id, 'classes', r.cls.id, 'name'), r.cls.name)) ?? c.unreadable;
    out.cls = { ...r.cls, name };
  }
  out.students = await Promise.all(r.students.map((s) => openStudent(c, s)));
  out.members = await Promise.all(r.members.map((m) => openMember(c, m)));
  out.marks = await Promise.all(r.marks.map((m) => openMark(c, m)));
  return out;
}
