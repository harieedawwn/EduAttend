// Footer actions by role/mode/state, the per-tổ progress strip (group mode) and the copy-text fallback sheet.
import { useEffect, useRef } from 'react';
import { Check, ClipboardCopy, LockOpen, ScanLine, X } from 'lucide-react';
import { Button, Sheet } from '../../ui';
import { vi } from '../../constants/vi';
import { hhmm } from '../../db/ids';
import type { GroupDone, Role, Session } from '../../types/attendance';

const I = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;

interface FooterProps {
  role: Role; myGroup?: number; groupMode: boolean; session?: Session; arranging: boolean; myDone?: GroupDone;
  scanMode?: boolean; scanning?: boolean; onScan?: () => void;
  onClose: () => void; onReopen: () => void; onCopy: () => void; onGroupDone: () => void; onArrangeDone: () => void;
}

export function SessionFooter(p: FooterProps) {
  const closed = p.session?.status === 'closed';
  let body;
  if (p.arranging) body = <Button variant="primary" size="footer" block onClick={p.onArrangeDone}><Check {...I} />{vi.session.arrangeDone}</Button>;
  else if (p.role === 'group') {
    if (closed) return null;
    body = p.myDone
      ? <Button variant="secondary" size="footer" block disabled className="num">{vi.session.groupDoneBtn(p.myGroup ?? 1, hhmm(new Date(p.myDone.at)))}</Button>
      : <Button variant="primary" size="footer" block sound="commit" onClick={p.onGroupDone}><Check {...I} />{vi.session.groupDone(p.myGroup ?? 1)}</Button>;
  } else if (closed) {
    body = <>
      <Button variant="ghost" size="footer" onClick={p.onReopen}><LockOpen {...I} />{vi.session.reopen}</Button>
      <Button variant="primary" size="footer" block sound="select" onClick={p.onCopy}><ClipboardCopy {...I} />{vi.session.copyReport}</Button>
    </>;
  } else {
    body = <Button variant="primary" size="footer" block sound="commit" onClick={p.onClose}><Check {...I} />{p.groupMode ? vi.session.reviewAndClose : vi.session.close}</Button>;
  }
  const scanBtn = p.scanMode && !closed && !p.arranging && (
    <Button variant="secondary" size="footer" onClick={p.onScan}>{p.scanning ? <X {...I} /> : <ScanLine {...I} />}{p.scanning ? vi.scan.stop : vi.scan.start}</Button>
  );
  return <footer className="ck-foot">{scanBtn}{body}</footer>;
}

/** Owner / lớp trưởng in group mode: which tổ are done. */
export function GroupProgress({ groups, done }: { groups: number[]; done: Map<number, GroupDone> }) {
  return (
    <section className="gp" aria-label={vi.session.reviewTitle}>
      {groups.map((g) => {
        const d = done.get(g);
        return <p key={g} className={`gp-i num${d ? ' done' : ''}`}>{d ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : <i className="gp-dot" aria-hidden="true" />}{d ? vi.session.groupDoneAt(g, hhmm(new Date(d.at))) : vi.session.groupNotDone(g)}</p>;
      })}
    </section>
  );
}

/** Clipboard refused (old WebView, http): show the text already selected. */
export function CopySheet({ text, onClose }: { text?: string; onClose: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (text) setTimeout(() => { ref.current?.focus(); ref.current?.select(); }, 80); }, [text]);
  return (
    <Sheet open={!!text} onClose={onClose} title={vi.session.copyFallback}>
      <textarea ref={ref} className="input copy-ta" readOnly value={text ?? ''} rows={Math.min(10, (text ?? '').split('\n').length + 1)} aria-label={vi.session.copyFallback} />
      <Button variant="secondary" size="sheet" block onClick={onClose}>{vi.common.close}</Button>
    </Sheet>
  );
}

/** Group mode: "Tổ 1, Tổ 3 chưa xong. Vẫn chốt?" (bugs-1.0 #13). */
export function CloseAnywaySheet({ groups, onClose, onWait, onConfirm }: { groups: number[]; onClose: () => void; onWait: () => void; onConfirm: () => void }) {
  return (
    <Sheet open={groups.length > 0} onClose={onClose} title={vi.session.closeAnyway(groups.map((g) => vi.session.groupHeader(g)).join(', '))}>
      <Button variant="primary" size="sheet" block sound="commit" onClick={onConfirm}>{vi.session.closeNow}</Button>
      <Button size="sheet" block onClick={onWait}>{vi.session.waitMore}</Button>
    </Sheet>
  );
}
