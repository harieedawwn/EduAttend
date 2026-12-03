import { useEffect, useState } from 'react';
import { vi } from '../../constants/vi';
import { Button, Sheet } from '../../ui';
import { countTooLong, parsePaste } from '../../lib/roster-parse';

interface Props { open: boolean; onClose: () => void; onAdd: (names: string[]) => void; /** names from a file, shown as preview */ preset?: string[] }

/** Paste list → preview count → "Thêm N bạn". */
export function PasteSheet({ open, onClose, onAdd, preset }: Props) {
  const [text, setText] = useState('');
  useEffect(() => { if (open) setText(preset?.join('\n') ?? ''); }, [open, preset]);
  const names = parsePaste(text);
  const cut = countTooLong(text);
  return (
    <Sheet open={open} onClose={onClose} title={vi.onboarding.pasteTitle}>
      <textarea className="input paste-in" value={text} onChange={(e) => setText(e.target.value)} placeholder={vi.onboarding.pastePh} aria-label={vi.onboarding.pasteTitle} rows={6} />
      {names.length > 0 && (
        <ol className="paste-prev" aria-label={vi.onboarding.previewTitle(names.length)}>
          {names.slice(0, 60).map((n, i) => <li key={i}>{n}</li>)}
        </ol>
      )}
      {cut > 0 && <p className="paste-cut" role="status">{vi.onboarding.nameCut(cut)}</p>}
      <Button variant="primary" size="sheet" block disabled={!names.length} sound="select" onClick={() => { onAdd(names); setText(''); onClose(); }}>{vi.onboarding.pasteResult(names.length)}</Button>
    </Sheet>
  );
}
