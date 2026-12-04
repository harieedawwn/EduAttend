// Sang năm học mới (spec v2 §7): lock last year's classes (read-only, still exportable), optionally copy the roster
// into a new class, optionally delete the server copy of the old one.
import { useEffect, useState } from 'react';
import { vi } from '../../constants/vi';
import { Button, Field, Sheet, Switch, useToast } from '../../ui';
import { db } from '../../db/schema';
import { HAS_API, call } from '../../sync/api';
import { closeYear, createClass, detachFromServer } from '../../db/actions';
import type { LocalClass } from '../../types/attendance';

const Y = vi.school.year;
/** 10A1 → 11A1; names without a leading grade are left for the user to type. */
export const nextName = (n: string) => n.replace(/^\s*(\d{1,2})/, (_, g: string) => String(Number(g) + 1));

export function NewYear({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [list, setList] = useState<LocalClass[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [server, setServer] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    void db.classes.toArray().then((all) => {
      const live = all.filter((c) => !c.yearClosed && !c.sample);
      setList(live); setServer(false);
      setNames(Object.fromEntries(live.map((c) => [c.id, nextName(c.name) === c.name ? '' : nextName(c.name)])));
    });
  }, [open]);
  const shared = list.filter((c) => c.token && c.myRole === 'owner');

  const go = async () => {
    setBusy(true);
    let made = 0;
    for (const c of list) {
      const name = (names[c.id] ?? '').trim();
      if (!name) continue;
      const kids = (await db.students.where('classId').equals(c.id).toArray()).filter((s) => !s.archived).sort((a, b) => a.order - b.order);
      await createClass(name, { ...c.settings }, kids.map((s) => ({ name: s.name, group: s.group, ...(s.roleTag ? { roleTag: s.roleTag } : {}) })));
      made++;
    }
    if (server) {
      for (const c of shared) {
        try { await call<unknown>('DELETE', `/classes/${c.id}`, { token: c.token }); await detachFromServer(c.id); } catch { toast.show(Y.serverFail(c.name)); }
      }
    }
    await closeYear(list.map((c) => c.id));
    toast.show(Y.done(list.length, made));
    setBusy(false); onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={Y.title}>
      <div className="ex-body">
        {!list.length ? <p className="pp-note">{Y.none}</p> : (
          <>
            <p className="pp-note">{Y.hint}</p>
            {list.map((c) => <Field key={c.id} label={`${c.name} → ${Y.newName}`} value={names[c.id] ?? ''} maxLength={20} onChange={(e) => setNames({ ...names, [c.id]: e.target.value })} />)}
            {HAS_API && !!shared.length && (
              <div className="row"><span className="row-t">{Y.serverDelete}<span className="row-s">{Y.serverHint}</span></span><Switch label={Y.serverDelete} checked={server} onChange={setServer} /></div>
            )}
            <Button variant="primary" size="sheet" block disabled={busy} onClick={() => void go()}>{Y.confirm}</Button>
          </>
        )}
        <Button size="sheet" block onClick={onClose}>{vi.common.cancel}</Button>
      </div>
    </Sheet>
  );
}
