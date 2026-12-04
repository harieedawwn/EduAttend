// P17: an existing schema-2 database (CHECK on sessions.status, no 2.0 columns) is upgraded in place, rows and seq intact.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { migrate } from '../src/db';

const db = env.DB;
const run = (sql: string, ...b: unknown[]) => db.prepare(sql).bind(...b).run();

const OLD = [
  'DROP TABLE IF EXISTS sessions', 'DROP TABLE IF EXISTS students', 'DROP TABLE IF EXISTS marks', 'DROP TABLE IF EXISTS sessions_old',
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  `CREATE TABLE sessions (id TEXT PRIMARY KEY, class_id TEXT NOT NULL, date TEXT NOT NULL, slot TEXT NOT NULL, mode TEXT NOT NULL,
     status TEXT NOT NULL CHECK (status IN ('open', 'closed')), closed_at INTEGER, closed_by TEXT, hlc TEXT NOT NULL, seq INTEGER NOT NULL)`,
  `CREATE INDEX sessions_class_seq ON sessions (class_id, seq)`,
  `CREATE TABLE students (id TEXT PRIMARY KEY, class_id TEXT NOT NULL, name TEXT NOT NULL, grp INTEGER NOT NULL, ord INTEGER NOT NULL, seat TEXT,
     role_tag TEXT, archived INTEGER NOT NULL DEFAULT 0, device_pub TEXT, device_jkt TEXT, card_token TEXT, hlc TEXT NOT NULL, seq INTEGER NOT NULL)`,
  `CREATE TABLE marks (session_id TEXT NOT NULL, student_id TEXT NOT NULL, class_id TEXT NOT NULL, status TEXT NOT NULL, time TEXT, reason TEXT,
     by TEXT NOT NULL, source TEXT NOT NULL, hlc TEXT NOT NULL, seq INTEGER NOT NULL, PRIMARY KEY (session_id, student_id))`,
  `INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', '2')`,
];

describe('schema 2 → 3', () => {
  it('keeps every row and cursor, accepts holiday, adds the 2.0 columns; running twice is harmless', async () => {
    await db.batch(OLD.map((s) => db.prepare(s)));
    await run(`INSERT INTO sessions VALUES ('AAAAAAAAAA:2026-11-02:S','AAAAAAAAAA','2026-11-02','S','tap','closed',111,'m1','000000001.000.d',7)`);
    await run(`INSERT INTO students VALUES ('SSSSSSSSSS','AAAAAAAAAA','Nguyễn Văn Đức',1,0,NULL,NULL,1,NULL,NULL,NULL,'000000001.000.d',8)`);
    await run(`INSERT INTO marks VALUES ('AAAAAAAAAA:2026-11-02:S','SSSSSSSSSS','AAAAAAAAAA','abs_ex',NULL,'om','m1','tap','000000001.000.d',9)`);

    await migrate(db);
    await migrate(db);

    const s = await db.prepare('SELECT * FROM sessions').all<any>();
    expect(s.results).toHaveLength(1);
    expect(s.results[0]).toMatchObject({ id: 'AAAAAAAAAA:2026-11-02:S', status: 'closed', closed_at: 111, seq: 7 });
    expect(await db.prepare("SELECT name FROM sqlite_master WHERE name = 'sessions_old'").first()).toBeNull();
    expect(await db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sessions_class_seq'").first()).not.toBeNull();
    await run(`INSERT INTO sessions VALUES ('AAAAAAAAAA:2026-12-08:S','AAAAAAAAAA','2026-12-08','S','tap','holiday',NULL,NULL,'000000002.000.d',10)`);

    const st = await db.prepare('SELECT * FROM students').first<any>();
    expect(st).toMatchObject({ name: 'Nguyễn Văn Đức', archived: 1, enrolled_at: null, archived_at: null, seq: 8 });
    const mk = await db.prepare('SELECT * FROM marks').first<any>();
    expect(mk).toMatchObject({ reason: 'om', reasons: null, note: null, seq: 9 });
    expect((await db.prepare("SELECT v FROM meta WHERE k = 'schema'").first<any>()).v).toBe('5');
  });

  it('a half-finished migration (sessions renamed aside, nothing copied) is completed by the next run', async () => {
    await db.batch(OLD.map((s) => db.prepare(s)));
    await run(`INSERT INTO sessions VALUES ('BBBBBBBBBB:2026-11-02:S','BBBBBBBBBB','2026-11-02','S','tap','open',NULL,NULL,'000000001.000.d',3)`);
    await db.batch([db.prepare('DROP INDEX sessions_class_seq'), db.prepare('ALTER TABLE sessions RENAME TO sessions_old')]); // crash here
    await migrate(db);
    expect((await db.prepare('SELECT seq FROM sessions').all<any>()).results).toEqual([{ seq: 3 }]);
    expect(await db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sessions_old'").first()).toBeNull();
  });
});

describe('schema 4 → 5 (2.1: scan and group modes removed)', () => {
  it('revokes active group/student members with a seq, deletes their unused codes, drops groups_done; owner/class untouched', async () => {
    await migrate(db); // current schema, then pretend we are on schema 4 with old data
    await db.batch([
      db.prepare('CREATE TABLE IF NOT EXISTS groups_done (session_id TEXT, grp INTEGER, class_id TEXT, done INTEGER, by TEXT, at INTEGER, hlc TEXT, seq INTEGER)'),
      db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', '4')"),
      db.prepare("UPDATE counters SET v = 50 WHERE k = 'seq'"),
      db.prepare('DELETE FROM members WHERE class_id = ?').bind('MIGMIGMIGM'),
      db.prepare('DELETE FROM codes WHERE class_id = ?').bind('MIGMIGMIGM'),
    ]);
    const mem = (id: string, role: string, revoked: number | null) =>
      run(`INSERT INTO members (id, class_id, name, role, token_hash, created_at, revoked_at, seq) VALUES (?, 'MIGMIGMIGM', 'x', ?, ?, 1, ?, 5)`, id, role, 'h' + id, revoked);
    await mem('mo', 'owner', null); await mem('mc', 'class', null); await mem('mg', 'group', null); await mem('ms', 'student', null); await mem('mr', 'group', 99);
    const code = (h: string, kind: string, role: string) => run(`INSERT INTO codes (code_hash, kind, class_id, role, expires_at, created_by) VALUES (?, ?, 'MIGMIGMIGM', ?, 9e15, 'mo')`, h, kind, role);
    await code('c1', 'invite', 'group'); await code('c2', 'activation', 'student'); await code('c3', 'invite', 'class');

    await migrate(db);

    const m = Object.fromEntries((await db.prepare("SELECT id, revoked_at, seq FROM members WHERE class_id = 'MIGMIGMIGM'").all<any>()).results.map((r) => [r.id, r]));
    expect(m.mo.revoked_at).toBeNull(); expect(m.mc.revoked_at).toBeNull();
    expect(m.mo.seq).toBe(5); expect(m.mc.seq).toBe(5);
    expect(m.mg.revoked_at).toBeTypeOf('number'); expect(m.ms.revoked_at).toBeTypeOf('number');
    expect(m.mg.seq).toBeGreaterThan(50); expect(m.ms.seq).toBeGreaterThan(50);
    expect(m.mr.revoked_at).toBe(99); expect(m.mr.seq).toBe(5); // already revoked: left alone
    const codes = (await db.prepare("SELECT code_hash FROM codes WHERE class_id = 'MIGMIGMIGM'").all<any>()).results.map((r) => r.code_hash);
    expect(codes).toEqual(['c3']);
    expect(await db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'groups_done'").first()).toBeNull();
    await migrate(db); // second run is a no-op
  });
});
