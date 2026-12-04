// A4 print view of an export (spec v2 §6). Rendered into #print-root; `@media print` hides the app and shows only this.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { vi } from '../../../constants/vi';
import type { PCell, PrintDoc } from './models';
import './print.css';

const D = vi.exportV2.doc;
// printable area in CSS px (96 dpi) after 10 mm margins
const AREA = { landscape: { w: 1047, h: 718 }, portrait: { w: 718, h: 1047 } };

const cell = (c: PCell, k: number, tag: 'td' | 'th') => {
  const T = tag;
  return <T key={k} className={c.c ? `pv-${c.c}` : undefined} colSpan={c.span} rowSpan={c.rowSpan}>{c.t}</T>;
};

export function PrintView({ doc, font, onDone }: { doc: PrintDoc; font: string; onDone: () => void }) {
  const page = useRef<HTMLDivElement>(null);
  // shrink to one page (≤ 50 students) with CSS zoom; longer lists flow onto more pages at full size
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    const a = AREA[doc.landscape ? 'landscape' : 'portrait'];
    const k = Math.min(1, a.w / el.scrollWidth, a.h / el.scrollHeight);
    if (doc.body.length <= 52 && k < 1) el.style.zoom = String(k);
  }, [doc]);
  useEffect(() => {
    const after = () => onDone();
    addEventListener('afterprint', after);
    const id = setTimeout(() => window.print(), 80);
    return () => { clearTimeout(id); removeEventListener('afterprint', after); };
  }, [onDone]);
  const { donViChuQuan, tenTruong } = doc.school;
  return createPortal(
    <div id="print-root" style={{ fontFamily: `"${font}", "Liberation Serif", serif` }}>
      <style>{`@page { size: A4 ${doc.landscape ? 'landscape' : 'portrait'}; margin: 10mm; }`}</style>
      <div ref={page} className={`pv ${doc.landscape ? 'pv-land' : ''}`}>
        <div className="pv-top">
          <div><p>{donViChuQuan.trim().toUpperCase()}</p><p><b>{tenTruong.trim() ? D.truong(tenTruong) : ''}</b></p></div>
          <div><p><b>{D.quocHieu}</b></p><p><b>{D.tieuNgu}</b></p></div>
        </div>
        <h1 className="pv-title">{doc.title}</h1>
        <p className="pv-line">{doc.line}</p>
        <table className="pv-table">
          <thead>{doc.head.map((r, i) => <tr key={i}>{r.map((c, k) => cell(c, k, 'th'))}</tr>)}</thead>
          <tbody>{doc.body.map((r, i) => <tr key={i}>{r.map((c, k) => cell(c, k, 'td'))}</tr>)}</tbody>
        </table>
        {doc.note && <p className="pv-note"><b>{doc.note}</b></p>}
        {doc.legend && <p className="pv-note">{doc.legend}</p>}
        <div className="pv-sign">
          <div>{doc.bgh && <><p><b>{D.bgh}</b></p><p><i>{D.bghSign}</i></p></>}</div>
          <div><p><i>{doc.signDate}</i></p><p><b>{D.gvcn}</b></p><p><i>{D.sign}</i></p><p className="pv-gap" /><p><b>{doc.teacher}</b></p></div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
