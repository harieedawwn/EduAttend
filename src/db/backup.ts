// Sao lưu toàn bộ sổ (spec v2 §7): one `.eduattend.json` with every class on this device, decrypted (local data is plain).
// Never carries tokens or cursors: a backup restores the notebook, not access to a server class.
import { db } from './schema';
import { localDate } from './ids';
import type { BackupClass } from './actions';

export const BACKUP_VERSION = 1;
export const backupFileName = (d = localDate()) => `EduAttend-sao-luu-${d}.eduattend.json`;

export interface BackupFile { app: 'EduAttend'; v: typeof BACKUP_VERSION; exportedAt: string; classes: BackupClass[] }

export async function buildBackup(now = new Date()): Promise<BackupFile> {
  const classes: BackupClass[] = [];
  for (const c of await db.classes.toArray()) {
    const { token: _t, cursor: _c, ...cls } = c;
    const sids = (await db.sessions.where('classId').equals(c.id).primaryKeys()) as string[];
    classes.push({
      cls, students: await db.students.where('classId').equals(c.id).toArray(), members: await db.members.where('classId').equals(c.id).toArray(),
      sessions: await db.sessions.where('classId').equals(c.id).toArray(), groupsDone: await db.groupsDone.where('sessionId').anyOf(sids).toArray(),
      marks: await db.marks.where('[classId+date]').between([c.id, ''], [c.id, '￿']).toArray(),
    });
  }
  return { app: 'EduAttend', v: BACKUP_VERSION, exportedAt: now.toISOString(), classes };
}

/** `null` = not a backup this app can read (wrong shape or a newer version). */
export function parseBackup(text: string): BackupFile | null {
  let j: unknown;
  try { j = JSON.parse(text); } catch { return null; }
  const b = j as Partial<BackupFile> | null;
  if (!b || b.app !== 'EduAttend' || b.v !== BACKUP_VERSION || !Array.isArray(b.classes)) return null;
  for (const c of b.classes) {
    if (!c?.cls?.id || typeof c.cls.name !== 'string' || !c.cls.settings) return null;
    for (const k of ['students', 'members', 'sessions', 'marks', 'groupsDone'] as const) if (!Array.isArray(c[k])) return null;
  }
  return b as BackupFile;
}
