// The only place where snake_case rows become camelCase domain objects (types/attendance.ts).
import type { Class, GroupDone, Mark, Member, ReasonCode, Session, Student } from '../../src/types/attendance';

type Row = Record<string, unknown>;

export const toClass = (r: Row): Class => ({
  id: r.id as string, name: r.name as string, settings: JSON.parse(r.settings as string),
  createdAt: r.created_at as number, hlc: r.hlc as string,
});

export const toStudent = (r: Row, withKeys: boolean): Student => ({
  id: r.id as string, classId: r.class_id as string, name: r.name as string,
  group: r.grp as number, order: r.ord as number,
  seat: r.seat ? JSON.parse(r.seat as string) : null,
  ...(r.role_tag ? { roleTag: r.role_tag as 'lop_truong' | 'to_truong' } : {}),
  archived: !!r.archived,
  ...(r.enrolled_at ? { enrolledAt: r.enrolled_at as string } : {}),
  ...(r.archived_at ? { archivedAt: r.archived_at as string } : {}),
  ...(withKeys && r.device_pub ? { devicePub: JSON.parse(r.device_pub as string), deviceJkt: r.device_jkt as string } : {}),
  ...(withKeys && r.card_token ? { cardToken: r.card_token as string } : {}),
  hlc: r.hlc as string,
});

export const toMember = (r: Row): Member => ({
  id: r.id as string, classId: r.class_id as string, name: r.name as string,
  role: r.role as Member['role'],
  ...(r.grp != null ? { group: r.grp as number } : {}),
  ...(r.student_id ? { studentId: r.student_id as string } : {}),
  createdAt: r.created_at as number,
  ...(r.last_seen_at != null ? { lastSeenAt: r.last_seen_at as number } : {}),
  ...(r.revoked_at != null ? { revokedAt: r.revoked_at as number } : {}),
});

export const toSession = (r: Row): Session => ({
  id: r.id as string, classId: r.class_id as string, date: r.date as string, slot: r.slot as Session['slot'],
  mode: r.mode as Session['mode'], status: r.status as Session['status'],
  ...(r.closed_at != null ? { closedAt: r.closed_at as number } : {}),
  ...(r.closed_by ? { closedBy: r.closed_by as string } : {}),
  hlc: r.hlc as string,
});

export const toMark = (r: Row): Mark => ({
  sessionId: r.session_id as string, studentId: r.student_id as string, classId: r.class_id as string,
  date: (r.session_id as string).split(':')[1],
  status: r.status as Mark['status'],
  ...(r.time ? { time: r.time as string } : {}),
  ...(r.reason ? { reason: r.reason as Mark['reason'] } : {}),
  // encrypted classes keep one `e1:` ciphertext here; the client opens it (src/crypto/rows.ts)
  ...(r.reasons ? { reasons: (String(r.reasons).startsWith('e1:') ? r.reasons : JSON.parse(r.reasons as string)) as ReasonCode[] } : {}),
  ...(r.note ? { note: r.note as string } : {}),
  by: r.by as string, source: r.source as Mark['source'], hlc: r.hlc as string,
});

export const toGroupDone = (r: Row): GroupDone => ({
  sessionId: r.session_id as string, group: r.grp as number, classId: r.class_id as string,
  done: !!r.done, by: r.by as string, at: r.at as number, hlc: r.hlc as string,
});
