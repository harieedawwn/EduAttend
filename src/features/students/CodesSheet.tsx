// Activation codes just made: copyable "Tên — mã" list, or one big code at a time.
import { useEffect, useState } from 'react';
import { vi } from '../../constants/vi';
import { Button, Sheet, useToast } from '../../ui';
import { formatCode } from '../onboarding/join';
import '../people/people.css';
import { ACTIVATION_DAYS, type ActivationCode } from './api';

interface Props { codes?: { name: string; item: ActivationCode }[]; title?: string; onClose: () => void }

export function CodesSheet({ codes, title, onClose }: Props) {
  const toast = useToast();
  const [one, setOne] = useState<number | undefined>();
  useEffect(() => { setOne(codes && codes.length === 1 ? 0 : undefined); }, [codes]);
  const list = codes ?? [];
  const text = list.map((c) => vi.students.codesList(c.name, formatCode(c.item.code))).join('\n');
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.show(vi.common.copied); } catch { /* the list is selectable */ } };
  const cur = one !== undefined ? list[one] : undefined;
  return (
    <Sheet open={!!codes} onClose={onClose} title={title ?? vi.students.codesTitle}>
      {cur ? (
        <>
          <p className="pp-note">{cur.name}</p>
          <p className="pp-code num">{formatCode(cur.item.code)}</p>
          {list.length > 1 && (
            <div className="st-pair">
              <Button size="sheet" disabled={one === 0} onClick={() => setOne((one ?? 0) - 1)}>{vi.common.back}</Button>
              <Button size="sheet" disabled={one === list.length - 1} onClick={() => setOne((one ?? 0) + 1)}>{vi.common.next}</Button>
            </div>
          )}
        </>
      ) : (
        <ul className="st-codes">{list.map((c) => <li key={c.item.studentId} className="num">{vi.students.codesList(c.name, formatCode(c.item.code))}</li>)}</ul>
      )}
      <p className="pp-note">{vi.students.codesNote(ACTIVATION_DAYS)}</p>
      <Button variant="primary" size="sheet" block sound="select" onClick={() => void copy()}>{list.length > 1 ? vi.students.copyAll : vi.common.copy}</Button>
      {list.length > 1 && <Button size="sheet" block onClick={() => setOne(one === undefined ? 0 : undefined)}>{one === undefined ? vi.students.showOne : vi.students.codesTitle}</Button>}
      <Button size="sheet" block onClick={onClose}>{vi.common.done}</Button>
    </Sheet>
  );
}
