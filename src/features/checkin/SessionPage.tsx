// Session screen (product.md §5.4): default present, tap the exceptions, close with a stamp.
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRoute } from 'wouter';
import { ClipboardCopy, Search } from 'lucide-react';
import { Button, Segmented, runToastUndo, useToast } from '../../ui';
import { vi } from '../../constants/vi';
import { hhmm } from '../../db/ids';
import { closeSession, markRange, markStudent, reopenSession, setGroupDone, setHoliday, undoRange } from '../../db/actions';
import { sound } from '../../sound/sound';
import { haptic } from '../../platform/haptics';
import { fold } from '../../lib/text';
import { useClasses } from '../home/useClasses';
import { useSyncPoll } from '../../sync/usePoll';
import { reportText } from '../report/copyText';
import { reasonsOf } from '../../lib/reasons';
import { db } from '../../db/schema';
import { isAbsent, isLate, type Mark, type MarkSource, type MarkStatus, type ReasonCode, type Slot, type Student } from '../../types/attendance';
import { ScanList } from '../scan/ScanList';
import { UnscannedSheet } from '../scan/UnscannedSheet';
import { exception } from './status';
import { useSort, type Sort } from './useSort';
import { useCheckin, slotNow } from './useCheckin';
import { SessionHeader } from './SessionHeader';
import { NameList } from './NameList';
import { sortByName } from '../../lib/sortVi';
import { GroupList } from './GroupList';
import { MarkSheet, type MarkExtra } from './MarkSheet';
import { RangeSheet, type RangeDraft, type RangeKind } from './RangeSheet';
import { DayMenu } from './DayMenu';
import { loadWeekReport } from './weekReport';
import { SlotSheet } from './SlotSheet';
import { CloseAnywaySheet, CopySheet, GroupProgress, SessionFooter } from './SessionFooter';
import { unfinishedGroups } from './groupProgress';
import { useToday } from './useToday';
import { SummaryPanel } from './SummaryPanel';
import './checkin.css';
import './desktop.css';

const Camera = lazy(() => import('../scan/Camera')); // camera, detector and wasm load only when scanning starts

export function SessionPage() {
  const [, p] = useRoute('/c/:id');
  const classId = p?.id ?? '';
  const toast = useToast();
  const [slot, setSlot] = useState<Slot>(slotNow);
  const date = useToday(() => { setSlot(slotNow()); setOpenId(undefined); toast.show(vi.session.newDay); }); // overnight (bugs-1.0 #15)
  const d = useCheckin(classId, date, slot);
  const classes = useClasses();
  const [view, setView] = useState<'list' | 'group' | undefined>();
  const [sort, setSort] = useSort(classId);
  const [only, setOnly] = useState(false);
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string>();
  const [slotOpen, setSlotOpen] = useState(false);
  const [pop, setPop] = useState<{ id: string; n: number }>();
  const [copyText, setCopyText] = useState<string>();
  const [scanning, setScanning] = useState(false);
  const [leftOpen, setLeftOpen] = useState(false);
  const [pending, setPending] = useState<number[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [range, setRange] = useState<RangeDraft>();
  const [holidays, setHolidays] = useState<ReadonlySet<string>>(new Set());

  const role = d?.cls.myRole ?? 'owner';
  const mode = d?.cls.settings.mode ?? 'tap';
  const by = d?.cls.myMemberId ?? 'local';
  const closed = d?.session?.status === 'closed';
  const holiday = d?.session?.status === 'holiday';
  const scanMode = mode === 'scan';
  useSyncPoll(classId, mode === 'group' && (role === 'owner' || role === 'class')); // group review: refresh every 10 s while open
  const v: 'list' | 'group' = view ?? (d?.cls.settings.view === 'group' ? 'group' : 'list');
  // tổ trưởng sees only their tổ
  const students = useMemo(() => (d ? (role === 'group' && d.cls.myGroup ? d.students.filter((s) => s.group === d.cls.myGroup) : d.students) : []), [d, role]);
  const groups = useMemo(() => [...new Set(students.map((s) => s.group))].sort((a, b) => a - b), [students]);
  const match = useMemo(() => {
    const f = fold(q.trim());
    return f ? new Set(students.filter((s) => fold(s.name).includes(f)).map((s) => s.id)) : undefined;
  }, [q, students]);

  const record = useCallback(async (s: Student, status: MarkStatus, extra: Partial<MarkExtra> = {}, source?: MarkSource) => {
    if (!d) return;
    await markStudent({ sessionId: `${classId}:${date}:${slot}`, classId, date, slot, mode, studentId: s.id, status, reasons: extra.reasons, note: extra.note, time: extra.time, by, source });
  }, [d, classId, date, slot, mode, by]);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const back = (m?: Mark): Partial<MarkExtra> => (m ? { reasons: reasonsOf(m), note: m.note ?? '', time: m.time } : {});
  const onPick = useCallback((status: MarkStatus, extra: MarkExtra) => {
    const s = students.find((x) => x.id === openId);
    if (!s || !d) return;
    const prev = d.marks.get(s.id);
    haptic('light');
    setOpenId(undefined);
    void record(s, status, { ...extra, time: status === 'present' && scanMode ? hhmm() : extra.time });
    setPop((x) => ({ id: s.id, n: (x?.n ?? 0) + 1 }));
    // scan mode: an unmarked student has no "unmarked" mark to go back to, so there is no undo for the first mark
    toast.show(vi.mark.toast(vi.mark.status[status], s.name), scanMode && !prev ? undefined : () => { void record(s, prev?.status ?? 'present', back(prev)); });
  }, [students, openId, d, record, toast, scanMode]);

  const onOpen = useCallback((s: Student) => {
    if (holiday) { toast.show(vi.session.holidayBanner); return; }
    if (closed) { toast.show(vi.session.lockedToast); return; } // every role: edit needs "Mở lại" (bugs-1.0 #2)
    sound.play('tap'); haptic('light');
    toast.hide();
    setOpenId(s.id);
  }, [closed, holiday, toast]);

  useEffect(() => { // Ctrl/⌘+Z = Hoàn tác (outside text fields)
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]')) return;
      if (runToastUndo()) e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  if (d === null) return <main className="ck"><div className="empty"><p>{vi.session.emptyNoClass}</p></div></main>;
  if (!d) return <main className="ck" aria-busy="true"><div className="ck-skel" aria-hidden="true"><i /><i /><b>{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</b></div></main>;

  // scan mode: a student counts only once scanned (or marked), not by default
  const present = students.filter((s) => { const m = d.marks.get(s.id); return scanMode ? !!m && !isAbsent(m.status) : !isAbsent(m?.status); }).length;
  const unscanned = scanMode ? students.filter((s) => !d.marks.has(s.id)) : [];
  const openStudent = students.find((s) => s.id === openId);
  const count = (st: MarkStatus) => students.filter((s) => d.marks.get(s.id)?.status === st).length;
  const shown = students.filter((s) => (!match || match.has(s.id)) && (!only || !!exception(d.marks.get(s.id))));
  const ordered = sort === 'name' ? sortByName(shown, (s) => s.name) : sort === 'group' ? [...shown].sort((a, b) => a.group - b.group || a.order - b.order) : shown;

  const closeNow = () => { setScanning(false); void closeSession(classId, date, slot, mode, by); };
  const doClose = () => {
    const open = mode === 'group' ? unfinishedGroups(groups, d.groupsDone) : [];
    if (open.length) setPending(open); // ask first, "Vẫn chốt?"
    else if (unscanned.length) setLeftOpen(true);
    else closeNow();
  };
  const markLeft = (status: MarkStatus) => {
    setLeftOpen(false);
    void Promise.all(unscanned.map((s) => record(s, status, { time: status === 'present' ? hhmm() : undefined }, 'bulk'))).then(closeNow);
  };
  const doCopy = async () => {
    const text = reportText(d.cls.name, date, slot, students, [...d.marks.values()]);
    try { await navigator.clipboard.writeText(text); toast.show(vi.common.copied); } catch { setCopyText(text); }
  };

  const openRange = async (s: Student, extra: MarkExtra) => {
    const list = await db.sessions.where('classId').equals(classId).filter((x) => x.status === 'holiday').toArray();
    setHolidays(new Set(list.map((x) => x.date)));
    setOpenId(undefined);
    setRange({ student: s, reasons: extra.reasons, note: extra.note, from: date });
  };
  const applyRange = async (r: RangeDraft, from: string, to: string, kind: RangeKind, reasons: ReasonCode[], note: string) => {
    setRange(undefined);
    const res = await markRange({ classId, studentId: r.student.id, from, to, status: kind, reasons, note, by });
    haptic('light');
    toast.show(vi.mark.range.done(r.student.name, res.marks.length) + (res.skipped ? vi.mark.range.skipped(res.skipped) : ''), () => { void undoRange(res); });
  };
  const doWeek = async () => {
    setMenuOpen(false);
    const text = await loadWeekReport(d.cls, date, students);
    try { await navigator.clipboard.writeText(text); toast.show(vi.common.copied); } catch { setCopyText(text); }
  };
  const doHoliday = () => { setMenuOpen(false); void setHoliday(classId, date).then(() => toast.show(vi.session.holidayDone)); };

  return (
    <main className="ck">
      <div className="ck-main">
      <SessionHeader
        classId={classId} name={d.cls.name} date={date} slot={slot} present={present} total={students.length} session={d.session}
        showBack={(classes?.length ?? 0) > 1} canRoster={role === 'owner'} canCards={role === 'owner' && scanMode} canReport={role === 'owner' || role === 'class'}
        onSlot={() => setSlotOpen(true)} onMenu={role === 'owner' || role === 'class' ? () => setMenuOpen(true) : undefined}
      />
      {holiday && (
        <p className="hd-banner" role="status"><span>{vi.session.holidayBanner}</span>{(role === 'owner' || role === 'class') && <Button variant="secondary" onClick={() => { if (d.session) void reopenSession(d.session.id).then(() => toast.show(vi.session.holidayCleared)); }}>{vi.session.holidayCancel}</Button>}</p>
      )}
      <div className="ck-tools">
        {!scanMode && <Segmented<'list' | 'group'> label={vi.settings.view} value={v} onChange={setView} options={[{ value: 'list', label: vi.session.viewList }, { value: 'group', label: vi.session.viewGroup }]} />}
        <label className="ck-search">
          <Search size={20} strokeWidth={1.75} aria-hidden="true" />
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${vi.common.search}…`} aria-label={vi.common.search} />
        </label>
      </div>
      {!scanMode && (
        <div className="ck-tools2">
          <p className="ck-sumline num" role="status">{vi.session.sumLine(present, students.length, count('abs_ex'), count('abs_unex'), students.filter((s) => isLate(d.marks.get(s.id)?.status)).length)}</p>
          {v === 'list' && <Segmented<Sort> label={vi.session.sort} value={sort} onChange={setSort} options={[{ value: 'order', label: vi.session.sortOrder }, { value: 'name', label: vi.session.sortName }, { value: 'group', label: vi.session.sortGroup }]} />}
          <button type="button" className="ck-only" aria-pressed={only} onClick={() => { sound.play('toggle'); setOnly((x) => !x); }}>{vi.session.onlyAbsent}</button>
        </div>
      )}
      {mode === 'group' && role !== 'group' && !closed && <GroupProgress groups={groups} done={d.groupsDone} />}
      <div className="ck-body">
        {scanMode && !closed && scanning && (
          <Suspense fallback={<p className="scan-wait" role="status">{vi.scan.loading}</p>}>
            <Camera classId={classId} students={studentMap} marks={d.marks} onOk={(s, source) => { void record(s, 'present', { time: hhmm() }, source); }} />
          </Suspense>
        )}
        {!students.length ? <p className="ck-none">{vi.session.noStudents}</p>
          : scanMode ? <ScanList students={students} marks={d.marks} match={match} onPick={onOpen} />
          : !shown.length ? <p className="ck-none">{vi.session.noMatch}</p>
          : v === 'list'
            ? <NameList students={ordered} marks={d.marks} flags={d.flags} pop={pop} onRow={onOpen} />
            : <GroupList students={shown} groups={groups} marks={d.marks} flags={d.flags} match={undefined} pop={pop} onRow={onOpen} />}
      </div>
      </div>
      <aside className="ck-side">
      <SummaryPanel students={students} marks={d.marks} unscanned={unscanned.length} onPick={onOpen} />
      {!closed && !holiday && role !== 'group' && students.length > 0 && (
        <div className="ck-side-copy"><Button variant="secondary" block sound="select" onClick={() => void doCopy()}><ClipboardCopy size={20} strokeWidth={1.75} aria-hidden="true" />{vi.session.copyReport}</Button></div>
      )}
      <SessionFooter
        role={role} myGroup={d.cls.myGroup} groupMode={mode === 'group'} session={d.session}
        scanMode={scanMode} scanning={scanning} onScan={() => { sound.play('toggle'); setScanning((x) => !x); }}
        myDone={d.cls.myGroup ? d.groupsDone.get(d.cls.myGroup) : undefined}
        onClose={doClose} onReopen={() => { if (d.session) { void reopenSession(d.session.id); toast.show(vi.session.reopened); } }}
        onCopy={() => void doCopy()}
        onGroupDone={() => { void setGroupDone(classId, date, slot, mode, d.cls.myGroup ?? 1, true, by); }}
      />
      </aside>
      <MarkSheet offerPresent={scanMode} student={openStudent} mark={openStudent ? d.marks.get(openStudent.id) : undefined} flags={openStudent ? d.flags.get(openStudent.id) : undefined} onPick={onPick} onRange={role === 'owner' || role === 'class' ? (x) => { if (openStudent) void openRange(openStudent, x); } : undefined} onClose={() => setOpenId(undefined)} />
      <SlotSheet open={slotOpen} value={slot} several={(classes?.length ?? 0) > 1} onClose={() => setSlotOpen(false)} onPick={(s) => { setSlot(s); setSlotOpen(false); }} />
      <CloseAnywaySheet groups={pending} onClose={() => setPending([])} onWait={() => setPending([])} onConfirm={() => { setPending([]); closeNow(); }} />
      <RangeSheet draft={range} holidays={holidays} onApply={(r, f, t, k, rs, n) => void applyRange(r, f, t, k, rs, n)} onClose={() => setRange(undefined)} />
      <DayMenu open={menuOpen} when={`${date.slice(8)}/${date.slice(5, 7)}`} canHoliday onClose={() => setMenuOpen(false)} onWeek={() => void doWeek()} onHoliday={doHoliday} />
      <CopySheet text={copyText} onClose={() => setCopyText(undefined)} />
      <UnscannedSheet count={leftOpen ? unscanned.length : 0} onAbsent={() => markLeft('abs_unex')} onPresent={() => markLeft('present')} onReview={() => { setLeftOpen(false); setScanning(false); }} />
    </main>
  );
}
