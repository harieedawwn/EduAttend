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

async function migrate(db: D1Database): Promise<void> {
  try {
    const r = await db.prepare("SELECT v FROM meta WHERE k = 'schema'").first<{ v: string }>();
    if (r?.v === SCHEMA_VERSION) return;
  } catch { /* meta missing: first run */ }
  await db.batch(statements(schemaSql).map((s) => db.prepare(s)));
}

export function isConstraintError(e: unknown): boolean {
  return /UNIQUE|constraint/i.test(String((e as Error)?.message ?? e));
}
