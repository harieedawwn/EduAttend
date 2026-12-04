import schemaSql from '../schema.sql';

/** The seq of the current request; valid after `UPDATE counters ...` earlier in the same batch. */
export const SEQ = "(SELECT v FROM counters WHERE k='seq')";
export const bumpSeq = (db: D1Database) => db.prepare("UPDATE counters SET v = v + 1 WHERE k = 'seq'");

const SCHEMA_VERSION = /'schema',\s*'(\d+)'/.exec(schemaSql)?.[1] ?? '1';

/** D1 exec() is line-based, so split the file into statements ourselves. */
export function statements(sql: string): string[] {
  return sql.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n')
    .split(';').map((s) => s.trim()).filter(Boolean);
}

let ready: Promise<void> | null = null;

export function ensureSchema(db: D1Database): Promise<void> {
  ready ??= migrate(db).catch((e) => { ready = null; throw e; });
  return ready;
}

/** Columns added after schema 1/2 (SQLite has no ADD COLUMN IF NOT EXISTS): [table, column, type]. */
const ADDED_COLUMNS: [string, string, string][] = [
  ['students', 'enrolled_at', 'TEXT'], ['students', 'archived_at', 'TEXT'],
  ['marks', 'reasons', 'TEXT'], ['marks', 'note', 'TEXT'],
  // schema 4 (P18, end-to-end encryption)
  ['classes', 'enc', 'INTEGER NOT NULL DEFAULT 0'], ['classes', 'enc_by', 'TEXT'], ['classes', 'migrating', 'INTEGER NOT NULL DEFAULT 0'],
  ['members', 'key_pub', 'TEXT'], ['members', 'key_wrapped', 'TEXT'], ['codes', 'wrapped', 'TEXT'],
];

async function tableSql(db: D1Database, name: string): Promise<string | null> {
  const r = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").bind(name).first<{ sql: string }>();
  return r?.sql ?? null;
}

/**
 * Schema 3 (P17). schema.sql is CREATE ... IF NOT EXISTS, so an existing database gets the changes here:
 * 1. `sessions` had CHECK (status IN ('open','closed')); 'holiday' needs it gone, and SQLite cannot drop a CHECK,
 *    so the old table is renamed aside before schema.sql runs and its rows are copied back after (seq preserved).
 *    Every step is re-runnable: a crash in the middle is repaired by the next request.
 * 2. new nullable columns are added when missing.
 */
export async function migrate(db: D1Database): Promise<void> {
  try {
    const r = await db.prepare("SELECT v FROM meta WHERE k = 'schema'").first<{ v: string }>();
    if (r?.v === SCHEMA_VERSION) return;
  } catch { /* meta missing: first run */ }
  const sessionsSql = await tableSql(db, 'sessions');
  if (sessionsSql && /CHECK\s*\(\s*status\s+IN/i.test(sessionsSql) && !(await tableSql(db, 'sessions_old'))) {
    await db.batch([db.prepare('DROP INDEX IF EXISTS sessions_class_seq'), db.prepare('ALTER TABLE sessions RENAME TO sessions_old')]);
  }
  // the version stamp goes last: a half-finished migration is retried by the next request
  const all = statements(schemaSql);
  const stamp = all.filter((s) => /INTO meta/i.test(s));
  await db.batch(all.filter((s) => !stamp.includes(s)).map((s) => db.prepare(s)));
  for (const [table, column, type] of ADDED_COLUMNS) {
    const cols = await db.prepare(`SELECT name FROM pragma_table_info('${table}')`).all<{ name: string }>();
    if (!cols.results.some((c) => c.name === column)) await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`).run();
  }
  if (await tableSql(db, 'sessions_old')) {
    await db.batch([
      db.prepare(`INSERT OR IGNORE INTO sessions (id, class_id, date, slot, mode, status, closed_at, closed_by, hlc, seq)
                  SELECT id, class_id, date, slot, mode, status, closed_at, closed_by, hlc, seq FROM sessions_old`),
      db.prepare('DROP TABLE sessions_old'),
    ]);
  }
  await retireRemovedRoles(db);
  await db.batch(stamp.map((s) => db.prepare(s)));
}

/**
 * Schema 5 (2.1): scan and group-leader modes are gone. Active 'group'/'student' members are revoked (with a seq, so
 * their apps learn it on the next sync), their unused codes deleted. members.role keeps its old CHECK (changing it
 * needs a table rebuild); device_pub / device_jkt / card_token / grp / student_id columns stay, never read or written.
 * Re-runnable: a crash before the version stamp repeats it harmlessly.
 */
async function retireRemovedRoles(db: D1Database): Promise<void> {
  const old = await db.prepare("SELECT 1 FROM members WHERE role IN ('group', 'student') AND revoked_at IS NULL LIMIT 1").first();
  await db.batch([
    ...(old ? [bumpSeq(db), db.prepare(`UPDATE members SET revoked_at = ?, seq = ${SEQ} WHERE role IN ('group', 'student') AND revoked_at IS NULL`).bind(Date.now())] : []),
    db.prepare("DELETE FROM codes WHERE used_at IS NULL AND (role IN ('group', 'student') OR kind = 'activation')"),
  ]);
}

export function isConstraintError(e: unknown): boolean {
  return /UNIQUE|constraint/i.test(String((e as Error)?.message ?? e));
}
