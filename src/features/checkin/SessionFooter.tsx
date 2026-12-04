// Footer actions by state and the copy-text fallback sheet.
import { useEffect, useRef } from 'react';
import { Check, ClipboardCopy, LockOpen } from 'lucide-react';
import { Button, Sheet } from '../../ui';
import { vi } from '../../constants/vi';
import type { Session } from '../../types/attendance';

const I = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;

interface FooterProps {
  session?: Session;
  onClose: () => void; onReopen: () => void; onCopy: () => void;
}

export function SessionFooter(p: FooterProps) {
  const closed = p.session?.status === 'closed';
  if (p.session?.status === 'holiday') return null; // a holiday day is not marked or closed
  let body;
  if (closed) {
    body = <>
      <Button variant="ghost" size="footer" onClick={p.onReopen}><LockOpen {...I} />{vi.session.reopen}</Button>
      <Button variant="primary" size="footer" block sound="select" onClick={p.onCopy}><ClipboardCopy {...I} />{vi.session.copyReport}</Button>
    </>;
  } else {
    body = <Button variant="primary" size="footer" block sound="commit" onClick={p.onClose}><Check {...I} />{vi.session.close}</Button>;
  }
  return <footer className="ck-foot">{body}</footer>;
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
