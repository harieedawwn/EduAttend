import { describe, expect, it, vi as vitest } from 'vitest';
import { render } from '@testing-library/react';
import { printM1, printM2, printM3 } from './models';
import { PrintView } from './PrintView';
import { sample } from '../xlsx/attendanceWorkbook.test';
import type { ExportOptions } from '../xlsx/common';

const opts: ExportOptions = { school: { donViChuQuan: 'Sở GD&ĐT Đà Nẵng', tenTruong: 'THPT Nguyễn Thị Minh Khai' }, font: 'Times New Roman', place: 'Đà Nẵng', date: '2026-12-04', bgh: true };
const base = { ...sample(2026, 12, 50), opts };

describe('print models', () => {
  it('M1: one row per student + 4 total rows, 31 day columns', () => {
    const d = printM1({ ...base, year: 2026, month: 12 });
    expect(d.body).toHaveLength(54);
    expect(d.head[0]!.length).toBe(3 + 31 + 5);
    expect(d.landscape).toBe(true);
  });
  it('M2 and M3 are portrait', () => {
    expect(printM2({ ...base, term: 'hk1', ref: '2026-12-04' }).landscape).toBe(false);
    const w = printM3({ ...base, ref: '2026-12-08' });
    expect(w.body[5]![1]!.t).toContain('(');
  });
});

describe('PrintView', () => {
  it('renders the header, the table and calls window.print', () => {
    vitest.useFakeTimers();
    const print = vitest.fn();
    window.print = print;
    render(<PrintView doc={printM2({ ...base, term: 'year', ref: '2026-12-04' })} font="Times New Roman" onDone={() => {}} />);
    vitest.advanceTimersByTime(200);
    expect(print).toHaveBeenCalled();
    expect(document.getElementById('print-root')!.textContent).toContain('TRƯỜNG THPT NGUYỄN THỊ MINH KHAI');
    expect(document.getElementById('print-root')!.textContent).toContain('Đà Nẵng, ngày 4 tháng 12 năm 2026');
    vitest.useRealTimers();
  });
});
