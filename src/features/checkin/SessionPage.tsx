// Session screen (product.md §5.4): default present, tap the exceptions, close with a stamp.
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRoute } from 'wouter';
import { ClipboardCopy, Search } from 'lucide-react';
import { Button, Segmented, runToastUndo, useToast } from '../../ui';
import { vi } from '../../constants/vi';
import { hhmm } from '../../db/ids';
import { closeSession, markStudent, moveSeat, reopenSession, setGroupDone } from '../../db/actions';
import { sound } from '../../sound/sound';
import { haptic } from '../../platform/haptics';
import { fold } from '../../lib/text';
import { useClasses } from '../home/useClasses';
import { useSyncPoll } from '../../sync/usePoll';
import { reportText } from '../report/copyText';
import { isAbsent, type MarkSource, type MarkStatus, type Reason, type Seat, type Slot, type Student, type View } from '../../types/attendance';
import { ScanList } from '../scan/ScanList';
import { UnscannedSheet } from '../scan/UnscannedSheet';
import { useCheckin, slotNow } from './useCheckin';
import { SessionHeader } from './SessionHeader';
import { SeatMap } from './SeatMap';
import { GroupList } from './GroupList';
import { MarkSheet } from './MarkSheet';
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
  const [view, setView] = useState<View | undefined>();
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string>();
  const [slotOpen, setSlotOpen] = useState(false);
  const [arrange, setArrange] = useState<string | undefined>();
  const [pop, setPop] = useState<{ id: string; n: number }>();
  const [copyText, setCopyText] = useState<string>();
  const [scanning, setScanning] = useState(false);
  const [leftOpen, setLeftOpen] = useState(false);
  const [pending, setPending] = useState<number[]>([]);

  const role = d?.cls.myRole ?? 'owner';
  const mode = d?.cls.settings.mode ?? 'tap';
  const by = d?.cls.myMemberId ?? 'local';
  const closed = d?.session?.status === 'closed';
  const scanMode = mode === 'scan';
  useSyncPoll(classId, mode === 'group' && (role === 'owner' || role === 'class')); // group review: refresh every 10 s while open
  const v = view ?? d?.cls.settings.view ?? 'map';
  // tổ trưởng sees only their tổ
  const students = useMemo(() => (d ? (role === 'group' && d.cls.myGroup ? d.students.filter((s) => s.group === d.cls.myGroup) : d.students) : []), [d, role]);
  const groups = useMemo(() => [...new Set(students.map((s) => s.group))].sort((a, b) => a - b), [students]);
  const match = useMemo(() => {
    const f = fold(q.trim());
    return f ? new Set(students.filter((s) => fold(s.name).includes(f)).map((s) => s.id)) : undefined;
  }, [q, students]);

  const record = useCallback(async (s: Student, status: MarkStatus, reason?: Reason, time?: string, source?: MarkSource) => {
    if (!d) return;
    await markStudent({ sessionId: `${classId}:${date}:${slot}`, classId, date, slot, mode, studentId: s.id, status, reason, time, by, source });
  }, [d, classId, date, slot, mode, by]);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const onPick = useCallback((status: MarkStatus, reason: Reason | undefined, time: string | undefined) => {
    const s = students.find((x) => x.id === openId);
    if (!s || !d) return;
    const prev = d.marks.get(s.id);
    haptic('light');
    setOpenId(undefined);
    void record(s, status, reason, status === 'present' && scanMode ? hhmm() : time);
    setPop((x) => ({ id: s.id, n: (x?.n ?? 0) + 1 }));
    // scan mode: an unmarked student has no "unmarked" mark to go back to, so there is no undo for the first mark
    toast.show(vi.mark.toast(vi.mark.status[status], s.name), scanMode && !prev ? undefined : () => { void record(s, prev?.status ?? 'present', prev?.reason, prev?.time); });
  }, [students, openId, d, record, toast, scanMode]);

  const onSeat = useCallback((s: Student | undefined, seat: Seat) => {
    if (arrange !== undefined) {
      if (!arrange) { if (s) { sound.play('toggle'); setArrange(s.id); } return; }
      if (s?.id === arrange) { setArrange(''); return; }
      sound.play('select'); haptic('light');
      void moveSeat(arrange, seat).then((g) => { if (g) toast.show(vi.session.movedToGroup(g)); });
      setArrange('');
      return;
    }
    if (!s) return;
    if (closed) { toast.show(vi.session.lockedToast); return; } // every role: edit needs "Mở lại" (bugs-1.0 #2)
    sound.play('tap'); haptic('light');
    toast.hide();
    setOpenId(s.id);
  }, [arrange, closed, role, toast]);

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
  const arranging = arrange !== undefined;

  const closeNow = () => { setScanning(false); void closeSession(classId, date, slot, mode, by); };
  const doClose = () => {
    const open = mode === 'group' ? unfinishedGroups(groups, d.groupsDone) : [];
    if (open.length) setPending(open); // ask first, "Vẫn chốt?"
    else if (unscanned.length) setLeftOpen(true);
    else closeNow();
  };
  const markLeft = (status: MarkStatus) => {
    setLeftOpen(false);
    void Promise.all(unscanned.map((s) => record(s, status, undefined, status === 'present' ? hhmm() : undefined, 'bulk'))).then(closeNow);
  };
  const doCopy = async () => {
    const text = reportText(d.cls.name, date, slot, students, [...d.marks.values()]);
    try { await navigator.clipboard.writeText(text); toast.show(vi.common.copied); } catch { setCopyText(text); }
  };

  return (
    <main className={`ck${arranging ? ' arranging' : ''}`}>
      <div className="ck-main">
      <SessionHeader
        classId={classId} name={d.cls.name} date={date} slot={slot} present={present} total={students.length} session={d.session}
        showBack={(classes?.length ?? 0) > 1} canArrange={role === 'owner' && v === 'map' && !arranging} canRoster={role === 'owner'} canCards={role === 'owner' && scanMode} canReport={role === 'owner' || role === 'class'}
        onSlot={() => setSlotOpen(true)} onArrange={() => { sound.play('toggle'); setView('map'); setArrange(''); }}
      />
      <div className="ck-tools">
        {!scanMode && <Segmented<View> label={vi.settings.view} value={v} onChange={(x) => { setView(x); setArrange(undefined); }} options={[{ value: 'map', label: vi.session.viewMap }, { value: 'list', label: vi.session.viewList }]} />}
        <label className="ck-search">
          <Search size={20} strokeWidth={1.75} aria-hidden="true" />
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${vi.common.search}…`} aria-label={vi.common.search} />
        </label>
      </div>
      {arranging && <p className="ck-arrange" role="status">{arrange ? vi.session.arrangeSelected(d.short.get(arrange) ?? '') : vi.session.arrangePick}</p>}
      {mode === 'group' && role !== 'group' && !arranging && !closed && <GroupProgress groups={groups} done={d.groupsDone} />}
      <div className="ck-body">
        {scanMode && !closed && scanning && (
          <Suspense fallback={<p className="scan-wait" role="status">{vi.scan.loading}</p>}>
            <Camera classId={classId} students={studentMap} marks={d.marks} onOk={(s, source) => { void record(s, 'present', undefined, hhmm(), source); }} />
          </Suspense>
        )}
        {!students.length ? <p className="ck-none">{vi.session.noStudents}</p>
          : scanMode ? <ScanList students={students} marks={d.marks} match={match} onPick={(s) => onSeat(s, s.seat ?? { col: 0, row: 0, pos: 0 })} />
          : v === 'map'
            ? <SeatMap students={students} settings={d.cls.settings} marks={d.marks} short={d.short} flags={d.flags} match={match} arrange={arrange} pop={pop} compact={role === 'group'} onSeat={onSeat} />
            : <GroupList students={students} groups={groups} marks={d.marks} flags={d.flags} match={match} pop={pop} onRow={(s) => onSeat(s, s.seat ?? { col: 0, row: 0, pos: 0 })} />}
      </div>
      </div>
      <aside className="ck-side">
      <SummaryPanel students={students} marks={d.marks} unscanned={unscanned.length} onPick={(s) => onSeat(s, s.seat ?? { col: 0, row: 0, pos: 0 })} />
      {!closed && role !== 'group' && !arranging && students.length > 0 && (
        <div className="ck-side-copy"><Button variant="secondary" block sound="select" onClick={() => void doCopy()}><ClipboardCopy size={20} strokeWidth={1.75} aria-hidden="true" />{vi.session.copyReport}</Button></div>
      )}
      <SessionFooter
        role={role} myGroup={d.cls.myGroup} groupMode={mode === 'group'} session={d.session} arranging={arranging}
        scanMode={scanMode} scanning={scanning} onScan={() => { sound.play('toggle'); setScanning((x) => !x); }}
        myDone={d.cls.myGroup ? d.groupsDone.get(d.cls.myGroup) : undefined}
        onClose={doClose} onReopen={() => { if (d.session) { void reopenSession(d.session.id); toast.show(vi.session.reopened); } }}
        onCopy={() => void doCopy()} onArrangeDone={() => setArrange(undefined)}
        onGroupDone={() => { void setGroupDone(classId, date, slot, mode, d.cls.myGroup ?? 1, true, by); }}
      />
      </aside>
      <MarkSheet offerPresent={scanMode} student={openStudent} mark={openStudent ? d.marks.get(openStudent.id) : undefined} flags={openStudent ? d.flags.get(openStudent.id) : undefined} onPick={onPick} onClose={() => setOpenId(undefined)} />
      <SlotSheet open={slotOpen} value={slot} onClose={() => setSlotOpen(false)} onPick={(s) => { setSlot(s); setSlotOpen(false); }} />
      <CloseAnywaySheet groups={pending} onClose={() => setPending([])} onWait={() => setPending([])} onConfirm={() => { setPending([]); closeNow(); }} />
      <CopySheet text={copyText} onClose={() => setCopyText(undefined)} />
      <UnscannedSheet count={leftOpen ? unscanned.length : 0} onAbsent={() => markLeft('abs_unex')} onPresent={() => markLeft('present')} onReview={() => { setLeftOpen(false); setScanning(false); }} />
    </main>
  );
}
