// Test double of the Worker (data.md §4–§6): same contract — one seq bump per request, LWW by hlc, seen opIds,
// role checks with `rejected`, cursor pull, revoke → 401. Only the integration test imports this.
import { hashCode } from '../crypto/codes';
import type { Class, GroupDone, Mark, Member, Op, Session, Student } from '../types/attendance';

interface Row<T> { v: T; seq: number }
interface M { member: Member; token: string; keyPub?: JsonWebKey; keyWrapped?: unknown }

const normal = (c: string) => c.toUpperCase().replace(/[-\s]/g, '');

export class FakeServer {
  seq = 0;
  cls = new Map<string, Row<Class>>();
  students = new Map<string, Row<Student>>();
  sessions = new Map<string, Row<Session>>();
  marks = new Map<string, Row<Mark>>();
  groups = new Map<string, Row<GroupDone>>();
  members = new Map<string, M>(); // by token
  invites = new Map<string, { classId: string; role: Member['role']; group?: number; wrapped?: string }>();
  encBy = new Map<string, string>(); // classId → member whose device made K
  migrating = new Set<string>();
  enc = new Set<string>(); // P18: encrypted classes (the double checks hasKey like the Worker, not the ciphertext)
  seen = new Set<string>();
  calls = 0;
  offline = false;
  private n = 0;

  private id = () => `M${(++this.n).toString().padStart(9, '0')}`;
  private res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  private add(classId: string, name: string, role: Member['role'], group?: number) {
    const token = `tok${this.id()}${'x'.repeat(20)}`;
    const member: Member = { id: this.id(), classId, name, role, createdAt: Date.now(), ...(group ? { group } : {}) };
    this.members.set(token, { member, token });
    return { token, member };
  }
  invite(classId: string, role: Member['role'], group?: number) {
    const code = `INV${this.id()}`.slice(0, 8);
    this.invites.set(code, { classId, role, group });
    return code;
  }
  revoke(memberId: string) { for (const m of this.members.values()) if (m.member.id === memberId) m.member.revokedAt = Date.now(); }

  private upsert<T extends { hlc: string }>(t: Map<string, Row<T>>, key: string, v: T) {
    const cur = t.get(key);
    if (!cur || v.hlc > cur.v.hlc) t.set(key, { v, seq: this.seq });
  }
  private pull(classId: string, cursor: number) {
    const after = <T,>(t: Map<string, Row<T>>) => [...t.values()].filter((r) => r.seq > cursor && (r.v as { classId?: string }).classId === classId);
    const c = this.cls.get(classId);
    return {
      cursor: this.seq, more: false,
      ...(c && c.seq > cursor ? { cls: c.v } : {}),
      students: after(this.students).map((r) => r.v), sessions: after(this.sessions).map((r) => r.v),
      marks: after(this.marks).map((r) => r.v), groupsDone: after(this.groups).map((r) => r.v),
      members: [...this.members.values()].map((m) => m.member).filter((m) => m.classId === classId),
    };
  }
  private apply(me: Member, op: Op): string | null {
    const owner = me.role === 'owner';
    if (op.kind === 'mark') {
      const s = this.students.get(op.mark.studentId)?.v;
      if (!s || s.classId !== me.classId) return 'not_found';
      if (!(owner || me.role === 'class' || (me.role === 'group' && s.group === me.group))) return 'forbidden';
      this.upsert(this.marks, `${op.mark.sessionId}|${op.mark.studentId}`, op.mark);
    } else if (op.kind === 'session') {
      // like the Worker: a tổ trưởng may open a session that doesn't exist yet, never change one
      if (!(owner || me.role === 'class') && !(me.role === 'group' && op.session.status === 'open')) return 'forbidden';
      if (me.role === 'group' && this.sessions.has(op.session.id)) return null;
      this.upsert(this.sessions, op.session.id, op.session);
    } else if (op.kind === 'groupDone') {
      if (!(owner || me.role === 'class' || me.group === op.groupDone.group)) return 'forbidden';
      this.upsert(this.groups, `${op.groupDone.sessionId}|${op.groupDone.group}`, op.groupDone);
    } else if (op.kind === 'student') {
      if (!owner) return 'forbidden';
      this.upsert(this.students, op.student.id, op.student);
    } else {
      if (!owner) return 'forbidden';
      this.upsert(this.cls, op.cls.id, { ...this.cls.get(op.cls.id)?.v, ...op.cls } as Class);
    }
    return null;
  }

  /** Rows of a migrating class still holding a plain personal field (the Worker counts the same). */
  plainLeft(classId: string): number {
    const mine = <T,>(t: Map<string, Row<T>>) => [...t.values()].map((r) => r.v).filter((v) => (v as { classId?: string }).classId === classId);
    const plain = (v?: unknown) => v != null && !(typeof v === 'string' && v.startsWith('e1:'));
    return (plain(this.cls.get(classId)?.v.name) ? 1 : 0)
      + mine(this.students).filter((s) => plain(s.name)).length
      + [...this.members.values()].filter((x) => x.member.classId === classId && x.member.name && plain(x.member.name)).length
      + mine(this.marks).filter((k) => k.reason || plain(k.reasons) || plain(k.note)).length;
  }
  private encryptRows(classId: string, b: Record<string, any>): number { // any: the test double reads raw request JSON
    this.seq++;
    const c = this.cls.get(classId);
    if (b.cls && c && c.v.hlc === b.cls.hlc) this.cls.set(classId, { v: { ...c.v, name: b.cls.name }, seq: this.seq });
    for (const s of b.students ?? []) { const r = this.students.get(s.id); if (r && r.v.hlc === s.hlc) this.students.set(s.id, { v: { ...r.v, name: s.name }, seq: this.seq }); }
    for (const x of b.members ?? []) for (const y of this.members.values()) if (y.member.id === x.id) y.member.name = x.name;
    for (const k of b.marks ?? []) {
      const key = `${k.sessionId}|${k.studentId}`; const r = this.marks.get(key);
      if (!r || r.v.hlc !== k.hlc) continue;
      const { reason: _r, reasons: _l, note: _n, ...rest } = r.v;
      this.marks.set(key, { v: { ...rest, ...(k.reasons ? { reasons: k.reasons } : {}), ...(k.note ? { note: k.note } : {}) } as Mark, seq: this.seq });
    }
    const left = this.plainLeft(classId);
    if (!left) this.migrating.delete(classId);
    return left;
  }

  fetch = async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    this.calls++;
    if (this.offline) throw new TypeError('Failed to fetch');
    const path = new URL(String(url)).pathname.replace(/^\/api/, '');
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const token = /Bearer (\S+)/.exec(new Headers(init?.headers).get('Authorization') ?? '')?.[1];
    if (path === '/classes') {
      this.seq++;
      const { cls, students } = body as { cls: Class; students: Student[] };
      if (body.enc) this.enc.add(cls.id);
      this.cls.set(cls.id, { v: cls, seq: this.seq });
      for (const s of students) this.students.set(s.id, { v: s, seq: this.seq });
      const a = this.add(cls.id, 'Giáo viên', 'owner');
      return this.res(200, { classId: cls.id, token: a.token, memberId: a.member.id, recoveryCode: 'ABCD-EFGH-JKMN' });
    }
    if (path === '/join') {
      const k = this.invites.has(normal(String(body.code))) ? normal(String(body.code)) : await hashCode(String(body.code));
      const inv = this.invites.get(k);
      if (!inv) return this.res(404, { error: 'invalid_code', message: 'x' });
      this.invites.delete(k);
      this.seq++;
      const a = this.add(inv.classId, body.name ?? '', inv.role, inv.group);
      const enc = this.enc.has(inv.classId);
      return this.res(200, { classId: inv.classId, token: a.token, memberId: a.member.id, role: inv.role, enc, ...(inv.wrapped ? { wrapped: inv.wrapped } : {}), ...(inv.group ? { group: inv.group } : {}), ...this.pull(inv.classId, 0) });
    }
    const m = token ? this.members.get(token)?.member : undefined;
    if (!m) return this.res(401, { error: 'unauthorized', message: 'x' });
    if (m.revokedAt) return this.res(401, { error: 'revoked', message: 'x' });
    const enc = this.enc.has(m.classId);
    if (path === `/classes/${m.classId}/invites`) { // P18: the device made the code; only its hash would reach the Worker
      this.invites.set(body.hash, { classId: m.classId, role: body.role, group: body.group, wrapped: body.wrapped });
      return this.res(200, { expiresAt: Date.now() + 3_600_000 });
    }
    const me = this.members.get(token!)!;
    if (path === `/classes/${m.classId}/me`) {
      if (body.name) m.name = body.name;
      if (body.keyPub) { me.keyPub = body.keyPub; me.keyWrapped = undefined; }
      this.seq++;
      return this.res(200, { ok: true });
    }
    if (path === `/classes/${m.classId}/keys`) {
      for (const a of body.answers) for (const x of this.members.values()) if (x.member.id === a.memberId && x.keyPub) x.keyWrapped = { epk: a.epk, data: a.data };
      return this.res(200, { ok: true });
    }
    if (path === `/classes/${m.classId}/encrypt/start`) {
      if (enc && this.encBy.get(m.classId) !== m.id) return this.res(409, { error: 'already_encrypted', message: 'x', by: this.encBy.get(m.classId) });
      this.enc.add(m.classId); this.encBy.set(m.classId, m.id); this.migrating.add(m.classId);
      return this.res(200, { ok: true });
    }
    if (path === `/classes/${m.classId}/encrypt`) return this.res(200, { remaining: this.encryptRows(m.classId, body) });
    const sync = /^\/classes\/([^/]+)\/sync$/.exec(path);
    if (sync) {
      if (sync[1] !== m.classId) return this.res(403, { error: 'forbidden', message: 'x' });
      if (enc && m.role !== 'student' && body.hasKey !== true) return this.res(409, { error: 'need_key', message: 'x', myKey: me.keyWrapped ?? null });
      const ops = (body.ops ?? []) as Op[];
      if (ops.length > 40) return this.res(400, { error: 'too_many_ops', message: 'x' });
      this.seq++;
      const rejected: { opId: string; reason: string }[] = [];
      for (const op of ops) {
        if (this.seen.has(op.opId)) continue;
        const why = this.apply(m, op);
        if (why) rejected.push({ opId: op.opId, reason: why }); else this.seen.add(op.opId);
      }
      const owner = enc && m.role === 'owner' ? {
        migrating: this.migrating.has(m.classId),
        keyRequests: [...this.members.values()].filter((x) => x.member.classId === m.classId && x.keyPub && !x.keyWrapped).map((x) => ({ memberId: x.member.id, pub: x.keyPub })),
      } : {};
      return this.res(200, { ...this.pull(m.classId, body.cursor), rejected, enc, ...owner });
    }
    return this.res(404, { error: 'not_found', message: 'x' });
  };
}
