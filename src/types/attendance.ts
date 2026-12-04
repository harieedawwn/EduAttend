// Core domain types. Server column names are snake_case versions of these (worker/schema.sql).
// Spec: docs/spec/data.md, docs/spec/product.md.

export type Id = string; // 10-char Crockford base32
export type Hlc = string; // see src/sync/hlc.ts; compares lexicographically
export type LocalDate = string; // yyyy-mm-dd, local time
export type HHmm = string; // "07:18"

export type Role = 'owner' | 'class' | 'group'; // old stored 'student' (removed in 2.1) is treated as revoked
export type Mode = 'tap' | 'group'; // 'scan' (removed in 2.1) may still be stored; it reads as 'tap'
/** 2.0: 'list' | 'group'. 'map' is the 1.x seat map: never written any more, read as 'list' (lib/settings.ts). */
export type View = 'list' | 'group' | 'map';
export type Level = 'tieu_hoc' | 'thcs_thpt' | 'khac';
/** S = sáng, C = chiều, T1..T10 = tiết (GV bộ môn) */
export type Slot = 'S' | 'C' | `T${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10}`;

export type MarkStatus = 'present' | 'late_ex' | 'late_unex' | 'abs_ex' | 'abs_unex';
/** 1.1 single reason; still written (first of `reasons`) so 1.1 clients keep reading it. */
export type Reason = 'om' | 'gia_dinh' | 'khac';
/** 2.0 reason chips (spec v2 §2): absence and late chips share one code space. */
export type ReasonCode = 'co_don' | 'gia_dinh' | 'suc_khoe' | 'viec_truong' | 'thoi_tiet' | 'ket_xe' | 'hong_xe' | 'mua_bao' | 'ngu_quen' | 'khac';
export const NOTE_MAX = 60;
export type MarkSource = 'tap' | 'scan' | 'card' | 'bulk'; // 'scan'/'card' are only read from old data

export interface ClassSettings {
  mode: Mode;
  view: View;
  groups: number; // 2..6
  level: Level; // controls the 45-buổi warning (THCS/THPT only)
  mainSlot: 'S' | 'C';
  seatsPerDesk: 1 | 2 | 3 | 4;
  desksPerColumn: number; // rows of desks; columns = groups by default
  schoolYearStart: string; // "09-05" (mm-dd), default for new classes since 2.0
  sem2Start?: string; // "01-18" (mm-dd): học kỳ 2 starts; absent on 1.1 classes → default
  yearEnd?: string; // "05-31" (mm-dd)
}

export interface Class {
  id: Id;
  name: string; // "10A1"
  settings: ClassSettings;
  createdAt: number;
  hlc: Hlc;
}

/** Client-only view of a class on this device */
export interface LocalClass extends Class {
  myRole: Role;
  myGroup?: number;
  myMemberId?: Id;
  token?: string; // bearer token; absent = local-only class
  cursor: number; // last server seq pulled
  sample?: boolean; // the "lớp mẫu"
  lostAccess?: boolean; // server answered 401/403: sync stopped for this class (revoked)
  enc?: boolean; // P18: personal fields are end-to-end encrypted on the server (spec v2 §3)
  keyWait?: boolean; // P18: encrypted class, this device has asked the owner device for the class key
  yearClosed?: boolean; // P24 "Sang năm học mới": read-only on this device (marks are refused), still exportable
}

export interface Seat { col: number; row: number; pos: number } // col = dãy (0-based), row = bàn, pos = chỗ in the desk

export interface Student {
  id: Id;
  classId: Id;
  name: string; // full name as typed, trimmed, single spaces
  group: number; // tổ, 1-based
  order: number;
  seat: Seat | null;
  roleTag?: 'lop_truong' | 'to_truong';
  archived: boolean; // 2.0: kept, equals `!!archivedAt` for rows written by 2.0
  enrolledAt?: LocalDate; // absent = the class's creation date
  archivedAt?: LocalDate; // absent while active; legacy archived rows: derived from hlc (lib/enrolment.ts)
  hlc: Hlc;
}

export interface Member {
  id: Id;
  classId: Id;
  name: string;
  role: Role;
  group?: number;
  studentId?: Id;
  createdAt: number;
  lastSeenAt?: number;
  revokedAt?: number;
}

export interface Session {
  id: string; // `${classId}:${date}:${slot}`
  classId: Id;
  date: LocalDate;
  slot: Slot;
  mode: Mode;
  status: 'open' | 'closed' | 'holiday'; // holiday = ngày nghỉ toàn lớp: not a buổi, never "chưa điểm danh"
  closedAt?: number;
  closedBy?: Id;
  hlc: Hlc;
}

export interface Mark {
  sessionId: string;
  studentId: Id;
  classId: Id;
  date: LocalDate; // denormalised for month queries
  status: MarkStatus;
  time?: HHmm;
  reason?: Reason; // legacy mirror of reasons[0]
  reasons?: ReasonCode[];
  note?: string; // ≤ NOTE_MAX
  by: Id; // member id ("local" for local-only classes)
  source: MarkSource;
  hlc: Hlc;
}

export interface GroupDone {
  sessionId: string;
  group: number;
  classId: Id;
  done: boolean;
  by: Id;
  at: number;
  hlc: Hlc;
}

export type Op =
  | { opId: string; classId: Id; createdAt: number; kind: 'mark'; mark: Mark }
  | { opId: string; classId: Id; createdAt: number; kind: 'session'; session: Session }
  | { opId: string; classId: Id; createdAt: number; kind: 'groupDone'; groupDone: GroupDone }
  | { opId: string; classId: Id; createdAt: number; kind: 'student'; student: Student }
  | { opId: string; classId: Id; createdAt: number; kind: 'class'; cls: Pick<Class, 'id' | 'name' | 'settings' | 'hlc'> };

/** An op the server refused; kept so the user can retry or drop it (bugs-1.0 #4). */
export type FailedOp = Op & { reason: string };

export interface SyncRequest { cursor: number; ops: Op[] }
export interface SyncResponse {
  cursor: number;
  more: boolean;
  cls?: Class;
  students: Student[];
  members: Member[];
  sessions: Session[];
  marks: Mark[];
  groupsDone: GroupDone[];
  rejected: { opId: string; reason: string }[];
  /** P18 */
  enc?: boolean;
  migrating?: boolean; // owner only: a 1.1 class whose rows are still being re-uploaded encrypted
  keyRequests?: { memberId: string; pub: JsonWebKey }[]; // owner only: members asking for the class key
}

/** Derived, never stored */
export const isAbsent = (s?: MarkStatus) => s === 'abs_ex' || s === 'abs_unex';
export const isLate = (s?: MarkStatus) => s === 'late_ex' || s === 'late_unex';
