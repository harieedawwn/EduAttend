// One tổ of the class setup: name rows, role tag chip per row, paste + Excel import.
import { useRef } from 'react';
import { Tag, X, ClipboardPaste, FileSpreadsheet, Plus } from 'lucide-react';
import { NAME_MAX } from '../../lib/text';
import { vi } from '../../constants/vi';
import { Button } from '../../ui';
import type { Draft, DraftRow } from './draft';
import { cycleTag, newRow, tagOf } from './draft';

interface Props {
  draft: Draft; group: number;
  onChange: (d: Draft) => void;
  onPaste: () => void;
  onFile: (f: File) => void;
}

export function GroupEditor({ draft, group, onChange, onPaste, onFile }: Props) {
  const rows = draft.lists[group - 1] ?? [];
  const file = useRef<HTMLInputElement>(null);
  const focusLast = useRef(false);
  const set = (next: DraftRow[]) => { const lists = [...draft.lists]; lists[group - 1] = next; onChange({ ...draft, lists }); };
  const tagLabel = (r: DraftRow) => { const t = tagOf(draft, group, r.key); return t === 'lop_truong' ? vi.onboarding.tagClassLeader : t === 'to_truong' ? vi.onboarding.tagGroupLeader : ''; };

  return (
    <div className="ge">
      <div className="ge-tools">
        <Button size="md" onClick={onPaste} sound="select"><ClipboardPaste size={20} strokeWidth={1.75} aria-hidden="true" />{vi.onboarding.paste}</Button>
        <Button size="md" onClick={() => file.current?.click()} sound="select"><FileSpreadsheet size={20} strokeWidth={1.75} aria-hidden="true" />{vi.onboarding.fromExcel}</Button>
        <input ref={file} type="file" accept=".xlsx,.csv,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
      </div>
      <ul className="ge-rows" aria-label={vi.onboarding.groupN(group)}>
        {rows.map((r, i) => (
          <li key={r.key} className="ge-row">
            <span className="ge-n num">{i + 1}</span>
            <input
              className="input ge-in" maxLength={NAME_MAX} value={r.name} placeholder={vi.onboarding.studentPh} aria-label={vi.onboarding.studentPh}
              autoFocus={focusLast.current && i === rows.length - 1}
              onChange={(e) => set(rows.map((x) => (x.key === r.key ? { ...x, name: e.target.value } : x)))}
              onKeyDown={(e) => { if (e.key === 'Enter' && r.name.trim()) { e.preventDefault(); focusLast.current = true; set([...rows, newRow()]); } }}
            />
            <button type="button" className={`ge-tag${tagLabel(r) ? ' on' : ''}`} aria-label={vi.onboarding.tagLabel(r.name || vi.onboarding.studentPh, tagLabel(r) || vi.onboarding.tagNone)}
              onClick={() => onChange(cycleTag(draft, group, r.key))}>
              {tagLabel(r) ? <span>{tagLabel(r)}</span> : <Tag size={20} strokeWidth={1.75} aria-hidden="true" />}
            </button>
            <button type="button" className="icon-btn" aria-label={vi.onboarding.removeStudent(r.name || vi.onboarding.studentPh)} onClick={() => set(rows.filter((x) => x.key !== r.key))}><X size={20} strokeWidth={1.75} /></button>
          </li>
        ))}
      </ul>
      <Button block onClick={() => { focusLast.current = true; set([...rows, newRow()]); }} sound="select"><Plus size={20} strokeWidth={1.75} aria-hidden="true" />{vi.onboarding.addStudent}</Button>
    </div>
  );
}

