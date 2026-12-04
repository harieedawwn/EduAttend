// "Học sinh và thẻ" (product.md §5.8, owner): who has activated a phone, activation codes, Đổi máy, printed cards.
import { useMemo, useState } from 'react';
import { Link, useRoute } from 'wouter';
import { ArrowLeft, ArrowDownAZ, Printer, QrCode } from 'lucide-react';
import { vi } from '../../constants/vi';
import { Button, Sheet, useToast } from '../../ui';
import { db } from '../../db/schema';
import { renumberByName } from '../../db/actions';
import { HAS_API } from '../../sync/api';
import { fold } from '../../lib/text';
import { useLive } from '../home/useClasses';
import { printCards } from '../card/printCards';
import type { Student } from '../../types/attendance';
import { changeDevice, makeActivationCodes, type ActivationCode } from './api';
import { CodesSheet } from './CodesSheet';
import '../people/people.css';
import './students.css';

type Made = { name: string; item: ActivationCode }[];

export function StudentsPage() {
  const [, p] = useRoute('/c/:id/students');
  const classId = p?.id ?? '';
  const toast = useToast();
  const cls = useLive(async () => (await db.classes.get(classId)) ?? null, [classId]);
  const all = useLive(async () => (await db.students.where('classId').equals(classId).sortBy('order')).filter((s) => !s.archived), [classId]);
  const [q, setQ] = useState('');
  const [codes, setCodes] = useState<{ title?: string; list: Made }>();
  const [target, setTarget] = useState<Student>();
  const [confirmAll, setConfirmAll] = useState(false);
  const [confirmNum, setConfirmNum] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const students = all ?? [];
  const todo = useMemo(() => students.filter((s) => !s.deviceJkt), [students]);
  const shown = q.trim() ? students.filter((s) => fold(s.name).includes(fold(q.trim()))) : students;
  const online = HAS_API && !!cls?.token && !cls.lostAccess;

  const fail = (e?: string) => setErr(e ?? vi.errors.generic);
  const makeAll = async () => {
    setBusy('codes'); setErr('');
    const r = await makeActivationCodes(classId, todo.map((s) => s.id));
    setBusy('');
    if (!r.ok || !r.data) return fail(r.error);
    const byId = new Map(students.map((s) => [s.id, s.name]));
    setCodes({ list: r.data.map((item) => ({ name: byId.get(item.studentId) ?? '', item })) });
  };
  const reset = async (s: Student) => {
    setBusy('reset'); setErr(''); setTarget(undefined);
    const r = await changeDevice(classId, s.id);
    setBusy('');
    if (!r.ok || !r.data) return fail(r.error);
    setCodes({ title: vi.students.newCodeFor(s.name), list: [{ name: s.name, item: r.data }] });
  };
  const print = async (list: Student[]) => {
    setConfirmAll(false); setTarget(undefined); setBusy('print'); setErr('');
    try {
      const r = await printCards(cls?.name ?? '', list);
      if (r.result === 'none') toast.show(vi.students.printNone);
      else if (r.result === 'open-in-browser') toast.show(vi.report.openInBrowser);
      else if (r.result !== 'cancelled') toast.show(vi.students.printDone(r.pages));
    } catch { fail(vi.errors.saveFile); }
    setBusy('');
  };

  if (!cls || !all) return <main className="page" aria-busy="true" />;
  return (
    <main className="page">
      <header className="top">
        <Link href={`/c/${classId}`} className="icon-btn" aria-label={vi.common.back}><ArrowLeft size={20} strokeWidth={1.75} /></Link>
        <h1 className="grow">{vi.students.title}</h1>
      </header>
      <p className="pp-note num">{vi.students.summary(students.length - todo.length, students.length)}</p>
      {!online && <p className="pp-note">{HAS_API ? vi.students.needShared : vi.students.needOnline}</p>}
      <div className="st-actions">
        <Button variant="primary" size="footer" block sound="select" disabled={!online || !todo.length || !!busy} onClick={() => void makeAll()}>
          <QrCode size={20} strokeWidth={1.75} aria-hidden="true" />{vi.students.makeCodesFor(todo.length)}
        </Button>
        <Button size="footer" block sound="select" disabled={!students.length || !!busy} onClick={() => setConfirmAll(true)}>
          <Printer size={20} strokeWidth={1.75} aria-hidden="true" />{busy === 'print' ? vi.students.printing : vi.students.printCards}
        </Button>
      </div>
      <Button size="footer" block sound="select" disabled={students.length < 2} onClick={() => setConfirmNum(true)}>
        <ArrowDownAZ size={20} strokeWidth={1.75} aria-hidden="true" />{vi.students.renumber}
      </Button>
      {err && <p className="err" role="alert">{err}</p>}
      <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${vi.common.search}…`} aria-label={vi.common.search} />
      <div className="list">
        {shown.map((s) => (
          <button key={s.id} type="button" className="row st-row" onClick={() => setTarget(s)}>
            <span className="row-t">{s.name}<span className="row-s">{vi.session.groupHeader(s.group)}</span></span>
            <span className={`chip st-chip${s.deviceJkt ? ' on' : ''}`}>{s.deviceJkt ? vi.students.activated : vi.students.notActivated}</span>
          </button>
        ))}
        {!shown.length && <div className="row"><span className="row-t pp-note">{vi.roster.nothing}</span></div>}
      </div>

      <CodesSheet codes={codes?.list} title={codes?.title} onClose={() => setCodes(undefined)} />
      <Sheet open={!!target} onClose={() => setTarget(undefined)} title={target?.name ?? ''}>
        {target?.deviceJkt && online && <Button variant="primary" size="sheet" block disabled={!!busy} onClick={() => target && void reset(target)}>{vi.students.changeDevice}</Button>}
        {target?.deviceJkt && online && <p className="pp-note">{vi.students.changeDeviceConfirm(target.name)}</p>}
        {target && !target.deviceJkt && online && (
          <Button variant="primary" size="sheet" block disabled={!!busy} onClick={() => { const t = target; setTarget(undefined); void (async () => {
            setBusy('codes');
            const r = await makeActivationCodes(classId, [t.id]);
            setBusy('');
            if (!r.ok || !r.data?.[0]) return fail(r.error);
            setCodes({ title: vi.students.newCodeFor(t.name), list: [{ name: t.name, item: r.data[0] }] });
          })(); }}>{vi.students.makeCodes}</Button>
        )}
        <Button size="sheet" block onClick={() => target && void print([target])}>{vi.students.printCards}</Button>
        <p className="pp-note">{vi.students.printNote}</p>
        <Button size="sheet" block onClick={() => setTarget(undefined)}>{vi.common.cancel}</Button>
      </Sheet>
      <Sheet open={confirmNum} onClose={() => setConfirmNum(false)} title={vi.students.renumberAsk}>
        <p className="pp-note">{vi.students.renumberNote}</p>
        <Button variant="primary" size="sheet" block sound="select" onClick={() => { setConfirmNum(false); void renumberByName(classId).then(() => toast.show(vi.students.renumberDone)); }}>{vi.students.renumber}</Button>
        <Button size="sheet" block onClick={() => setConfirmNum(false)}>{vi.common.cancel}</Button>
      </Sheet>
      <Sheet open={confirmAll} onClose={() => setConfirmAll(false)} title={vi.students.printConfirm}>
        <p className="pp-note">{vi.students.printNoteAll}</p>
        <Button variant="primary" size="sheet" block sound="select" onClick={() => void print(students)}>{vi.students.printCards}</Button>
        <Button size="sheet" block onClick={() => setConfirmAll(false)}>{vi.common.cancel}</Button>
      </Sheet>
    </main>
  );
}
