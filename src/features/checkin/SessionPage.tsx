// Session screen (product.md §5.4): default present, tap the exceptions, close with a stamp.
import { useCallback, useMemo, useState } from 'react';
import { useRoute } from 'wouter';
import { Search } from 'lucide-react';
import { Segmented, useToast } from '../../ui';
import { vi } from '../../constants/vi';
import { localDate } from '../../db/ids';
import { closeSession, markStudent, moveSeat, reopenSession, setGroupDone } from '../../db/actions';
import { sound } from '../../sound/sound';
import { haptic } from '../../platform/haptics';
import { fold } from '../../lib/text';
import { useClasses } from '../home/useClasses';
import { useSyncPoll } from '../../sync/usePoll';
import { reportText } from '../report/copyText';
import { isAbsent, type MarkStatus, type Reason, type Seat, type Slot, type Student, type View } from '../../types/attendance';
import { useCheckin, slotNow } from './useCheckin';
import { SessionHeader } from './SessionHeader';
import { SeatMap } from './SeatMap';
import { GroupList } from './GroupList';
import { MarkSheet } from './MarkSheet';
import { SlotSheet } from './SlotSheet';
import { CopySheet, GroupProgress, SessionFooter } from './SessionFooter';
import './checkin.css';

export function SessionPage() {
  const [, p] = useRoute('/c/:id');
  const classId = p?.id ?? '';
  const [date] = useState(localDate);
  const [slot, setSlot] = useState<Slot>(slotNow);
  const d = useCheckin(classId, date, slot);
  const classes = useClasses();
  const toast = useToast();
  const [view, setView] = useState<View | undefined>();
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string>();
  const [slotOpen, setSlotOpen] = useState(false);
  const [arrange, setArrange] = useState<string | undefined>();
  const [pop, setPop] = useState<{ id: string; n: number }>();
  const [copyText, setCopyText] = useState<string>();

  const role = d?.cls.myRole ?? 'owner';
  const mode = d?.cls.settings.mode ?? 'tap';
  const by = d?.cls.myMemberId ?? 'local';
  const closed = d?.session?.status === 'closed';
  useSyncPoll(classId, mode === 'group' && (role === 'owner' || role === 'class')); // group review: refresh every 10 s while open
  const v = view ?? d?.cls.settings.view ?? 'map';
  // tổ trưởng sees only their tổ
  const students = useMemo(() => (d ? (role === 'group' && d.cls.myGroup ? d.students.filter((s) => s.group === d.cls.myGroup) : d.students) : []), [d, role]);
  const groups = useMemo(() => [...new Set(students.map((s) => s.group))].sort((a, b) => a - b), [students]);
  const match = useMemo(() => {
    const f = fold(q.trim());
    return f ? new Set(students.filter((s) => fold(s.name).includes(f)).map((s) => s.id)) : undefined;
  }, [q, students]);

  const record = useCallback(async (s: Student, status: MarkStatus, reason?: Reason, time?: string) => {
    if (!d) return;
    await markStudent({ sessionId: `${classId}:${date}:${slot}`, classId, date, slot, mode, studentId: s.id, status, reason, time, by });
  }, [d, classId, date, slot, mode, by]);

  const onPick = useCallback((status: MarkStatus, reason: Reason | undefined, time: string | undefined) => {
    const s = students.find((x) => x.id === openId);
    if (!s || !d) return;
    const prev = d.marks.get(s.id);
    haptic('light');
    setOpenId(undefined);
    void record(s, status, reason, time);
    setPop((x) => ({ id: s.id, n: (x?.n ?? 0) + 1 }));
    toast.show(vi.mark.toast(vi.mark.status[status], s.name), () => { void record(s, prev?.status ?? 'present', prev?.reason, prev?.time); });
  }, [students, openId, d, record, toast]);

  const onSeat = useCallback((s: Student | undefined, seat: Seat) => {
    if (arrange !== undefined) {
      if (!arrange) { if (s) { sound.play('toggle'); setArrange(s.id); } return; }
      if (s?.id === arrange) { setArrange(''); return; }
      sound.play('select'); haptic('light');
      void moveSeat(arrange, seat);
      setArrange('');
      return;
    }
    if (!s) return;
    if (closed && role !== 'owner' && role !== 'class') { toast.show(vi.session.lockedToast); return; }
    sound.play('tap'); haptic('light');
    toast.hide();
    setOpenId(s.id);
  }, [arrange, closed, role, toast]);

  if (d === null) return <main className="ck"><div className="empty"><p>{vi.session.emptyNoClass}</p></div></main>;
  if (!d) return <main className="ck" aria-busy="true" />;

  const present = students.filter((s) => !isAbsent(d.marks.get(s.id)?.status)).length;
  const openStudent = students.find((s) => s.id === openId);
  const arranging = arrange !== undefined;

  const doClose = () => { void closeSession(classId, date, slot, mode, by); };
  const doCopy = async () => {
    const text = reportText(d.cls.name, date, slot, students, [...d.marks.values()]);
    try { await navigator.clipboard.writeText(text); toast.show(vi.common.copied); } catch { setCopyText(text); }
  };

  return (
    <main className={`ck${arranging ? ' arranging' : ''}`}>
      <SessionHeader
        classId={classId} name={d.cls.name} date={date} slot={slot} present={present} total={students.length} session={d.session}
        showBack={(classes?.length ?? 0) > 1} canArrange={role === 'owner' && v === 'map' && !arranging} canRoster={role === 'owner'}
        onSlot={() => setSlotOpen(true)} onArrange={() => { sound.play('toggle'); setView('map'); setArrange(''); }}
      />
      <div className="ck-tools">
        <Segmented<View> label={vi.settings.view} value={v} onChange={(x) => { setView(x); setArrange(undefined); }} options={[{ value: 'map', label: vi.session.viewMap }, { value: 'list', label: vi.session.viewList }]} />
        <label className="ck-search">
          <Search size={20} strokeWidth={1.75} aria-hidden="true" />
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${vi.common.search}…`} aria-label={vi.common.search} />
        </label>
      </div>
      {arranging && <p className="ck-arrange" role="status">{arrange ? vi.session.arrangeSelected(d.short.get(arrange) ?? '') : vi.session.arrangePick}</p>}
      {mode === 'group' && role !== 'group' && !arranging && <GroupProgress groups={groups} done={d.groupsDone} />}
      <div className="ck-body">
        {!students.length ? <p className="ck-none">{vi.session.noStudents}</p>
          : v === 'map'
            ? <SeatMap students={students} settings={d.cls.settings} marks={d.marks} short={d.short} flags={d.flags} match={match} arrange={arrange} pop={pop} compact={role === 'group'} onSeat={onSeat} />
            : <GroupList students={students} groups={groups} marks={d.marks} flags={d.flags} match={match} pop={pop} onRow={(s) => onSeat(s, s.seat ?? { col: 0, row: 0, pos: 0 })} />}
      </div>
      <SessionFooter
        role={role} myGroup={d.cls.myGroup} groupMode={mode === 'group'} session={d.session} arranging={arranging}
        myDone={d.cls.myGroup ? d.groupsDone.get(d.cls.myGroup) : undefined}
        onClose={doClose} onReopen={() => { if (d.session) { void reopenSession(d.session.id); toast.show(vi.session.reopened); } }}
        onCopy={() => void doCopy()} onArrangeDone={() => setArrange(undefined)}
        onGroupDone={() => { void setGroupDone(classId, date, slot, mode, d.cls.myGroup ?? 1, true, by); }}
      />
      <MarkSheet student={openStudent} mark={openStudent ? d.marks.get(openStudent.id) : undefined} flags={openStudent ? d.flags.get(openStudent.id) : undefined} onPick={onPick} onClose={() => setOpenId(undefined)} />
      <SlotSheet open={slotOpen} value={slot} onClose={() => setSlotOpen(false)} onPick={(s) => { setSlot(s); setSlotOpen(false); }} />
      <CopySheet text={copyText} onClose={() => setCopyText(undefined)} />
    </main>
  );
}
