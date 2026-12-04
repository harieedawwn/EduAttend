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
    expect((await db.prepare("SELECT v FROM meta WHERE k = 'schema'").first<any>()).v).toBe('4');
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
