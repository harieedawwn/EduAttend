import { isId } from './crypto';

type R = Record<string, unknown>;
export const isObj = (v: unknown): v is R => !!v && typeof v === 'object' && !Array.isArray(v);

export const HLC_RE = /^[0-9a-z]{9}\.[0-9a-z]{3}\.[^\s]{1,40}$/;
export const isHlc = (v: unknown): v is string => typeof v === 'string' && HLC_RE.test(v);
export const SESSION_RE = /^[0-9A-HJKMNP-TV-Z]{10}:\d{4}-\d{2}-\d{2}:(S|C|T([1-9]|10))$/;
const MARK_STATUS = ['present', 'late_ex', 'late_unex', 'abs_ex', 'abs_unex'];
const SOURCE = ['tap', 'scan', 'card', 'bulk'];
const REASON = ['om', 'gia_dinh', 'khac'];
/** 2.0 reason chips (spec v2 §2); absence and late chips share one code space. */
export const REASON_CODES = ['co_don', 'gia_dinh', 'suc_khoe', 'viec_truong', 'thoi_tiet', 'ket_xe', 'hong_xe', 'mua_bao', 'ngu_quen', 'khac'];
const MODE = ['tap', 'group', 'scan'];
const SESSION_STATUS = ['open', 'closed', 'holiday'];
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const optText = (v: unknown, max: number) => v == null || (typeof v === 'string' && v.length <= max);

/** `e1:` ciphertext from an encrypted class (spec v2 §3); max is the length of the whole string. */
export const isSealed = (v: unknown, max = 800): v is string => typeof v === 'string' && v.length <= max && /^e1:[A-Za-z0-9_-]{38,}$/.test(v);
/** A name field: ciphertext when the class is encrypted, plain text otherwise. */
const nameOk = (v: unknown, max: number, enc: boolean): v is string => (enc ? isSealed(v) : text(v, max));

/** Every parser returns the normalised value or a short reason string. */
export type Parsed<T> = { ok: T } | { err: string };
const bad = (err: string): { err: string } => ({ err });

export interface MarkIn { sessionId: string; studentId: string; status: string; time: string | null; reason: string | null; reasons: string | null; note: string | null; source: string; hlc: string }
export function parseMark(m: unknown, classId: string, enc = false): Parsed<MarkIn> {
  if (!isObj(m)) return bad('bad_mark');
  if (m.classId !== classId || typeof m.sessionId !== 'string' || !SESSION_RE.test(m.sessionId) || !m.sessionId.startsWith(classId + ':')) return bad('bad_session');
  if (!isId(m.studentId)) return bad('bad_student');
  if (!MARK_STATUS.includes(m.status as string) || !SOURCE.includes(m.source as string)) return bad('bad_mark');
  if (m.time != null && !(typeof m.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(m.time))) return bad('bad_time');
  if (!isHlc(m.hlc)) return bad('bad_hlc');
  if (enc) {
    // reasons = one ciphertext of the JSON list; the 1.1 mirror would leak 'om' (health): dropped
    if ((m.reasons != null && !isSealed(m.reasons, 400)) || (m.note != null && m.note !== '' && !isSealed(m.note, 400))) return bad('plaintext');
    return { ok: { sessionId: m.sessionId, studentId: m.studentId, status: m.status as string, time: (m.time as string) ?? null, reason: null, reasons: (m.reasons as string) ?? null, note: (m.note as string) || null, source: m.source as string, hlc: m.hlc } };
  }
  if (m.reason != null && !REASON.includes(m.reason as string)) return bad('bad_reason');
  let reasons: string | null = null;
  if (m.reasons != null) {
    const r = m.reasons;
    if (!Array.isArray(r) || r.length > 6 || !r.every((x) => REASON_CODES.includes(x as string)) || new Set(r).size !== r.length) return bad('bad_reason');
    if (r.length) reasons = JSON.stringify(r);
  }
  if (!optText(m.note, 60)) return bad('bad_note');
  return { ok: { sessionId: m.sessionId, studentId: m.studentId, status: m.status as string, time: (m.time as string) ?? null, reason: (m.reason as string) ?? null, reasons, note: (m.note as string) || null, source: m.source as string, hlc: m.hlc } };
}

export interface SessionIn { id: string; date: string; slot: string; mode: string; status: string; closedAt: number | null; hlc: string }
export function parseSession(s: unknown, classId: string): Parsed<SessionIn> {
  if (!isObj(s)) return bad('bad_session');
  if (s.classId !== classId || typeof s.id !== 'string' || !SESSION_RE.test(s.id) || !s.id.startsWith(classId + ':')) return bad('bad_session');
  const [, date, slot] = s.id.split(':');
  if (s.date !== date || s.slot !== slot) return bad('bad_session');
  if (!MODE.includes(s.mode as string) || !SESSION_STATUS.includes(s.status as string)) return bad('bad_session');
  if (s.closedAt != null && !int(s.closedAt, 0, 8.64e15)) return bad('bad_session');
  if (!isHlc(s.hlc)) return bad('bad_hlc');
  return { ok: { id: s.id, date, slot, mode: s.mode as string, status: s.status as string, closedAt: (s.closedAt as number) ?? null, hlc: s.hlc } };
}

export interface GroupDoneIn { sessionId: string; group: number; done: boolean; at: number; hlc: string }
export function parseGroupDone(g: unknown, classId: string): Parsed<GroupDoneIn> {
  if (!isObj(g)) return bad('bad_group_done');
  if (g.classId !== classId || typeof g.sessionId !== 'string' || !SESSION_RE.test(g.sessionId) || !g.sessionId.startsWith(classId + ':')) return bad('bad_session');
  if (!int(g.group, 1, 12) || typeof g.done !== 'boolean' || !int(g.at, 0, 8.64e15)) return bad('bad_group_done');
  if (!isHlc(g.hlc)) return bad('bad_hlc');
  return { ok: { sessionId: g.sessionId, group: g.group, done: g.done, at: g.at, hlc: g.hlc } };
}

export interface StudentIn { id: string; name: string; group: number; order: number; seat: string | null; roleTag: string | null; archived: boolean; enrolledAt: string | null; archivedAt: string | null; cardToken: string | null; hlc: string }
export function parseStudent(s: unknown, classId: string, enc = false): Parsed<StudentIn> {
  if (!isObj(s)) return bad('bad_student');
  if (s.classId !== classId || !isId(s.id)) return bad('bad_student');
  if (!nameOk(s.name, 100, enc) || !int(s.group, 1, 12) || !int(s.order, 0, 100000)) return bad('bad_student');
  let seat: string | null = null;
  if (s.seat != null) {
    const t = s.seat;
    if (!isObj(t) || !int(t.col, 0, 50) || !int(t.row, 0, 100) || !int(t.pos, 0, 10)) return bad('bad_seat');
    seat = JSON.stringify({ col: t.col, row: t.row, pos: t.pos });
  }
  if (s.roleTag != null && s.roleTag !== 'lop_truong' && s.roleTag !== 'to_truong') return bad('bad_student');
  if (typeof s.archived !== 'boolean' || !optText(s.cardToken, 40)) return bad('bad_student');
  for (const d of [s.enrolledAt, s.archivedAt]) if (d != null && !(typeof d === 'string' && DATE_RE.test(d))) return bad('bad_student');
  if (!isHlc(s.hlc)) return bad('bad_hlc');
  return { ok: { id: s.id, name: (s.name as string).trim(), group: s.group, order: s.order, seat, roleTag: (s.roleTag as string) ?? null, archived: s.archived, enrolledAt: (s.enrolledAt as string) ?? null, archivedAt: s.archived ? ((s.archivedAt as string) ?? null) : null, cardToken: (s.cardToken as string) || null, hlc: s.hlc } };
}

export interface ClassPatchIn { name: string; settings: string; hlc: string }
export function parseClassPatch(c: unknown, classId: string, enc = false): Parsed<ClassPatchIn> {
  if (!isObj(c) || c.id !== classId || !nameOk(c.name, 60, enc) || !isObj(c.settings) || !isHlc(c.hlc)) return bad('bad_class');
  const settings = JSON.stringify(c.settings);
  if (settings.length > 2000) return bad('bad_class');
  return { ok: { name: (c.name as string).trim(), settings, hlc: c.hlc } };
}

export const isPublicJwk = (j: unknown): j is { crv: string; kty: string; x: string; y: string } =>
  isObj(j) && j.kty === 'EC' && j.crv === 'P-256' && text(j.x, 100) && text(j.y, 100);

export { int as isInt, text as isText, nameOk };
