// Small display helpers shared by the seat map, list and sheet.
import { vi } from '../../constants/vi';
import { isLate, type Mark, type MarkStatus, type Student } from '../../types/attendance';

/** A mark that changes what we show (explicit `present` looks like no mark in tap/group modes). */
export const exception = (m?: Mark): MarkStatus | undefined => (m && m.status !== 'present' ? m.status : undefined);

export function seatLine(m: Mark): string {
  if (isLate(m.status)) return vi.mark.seatLine.late(m.time ?? '');
  return m.status === 'abs_ex' ? vi.mark.seatLine.abs_ex : vi.mark.seatLine.abs_unex;
}

export const chipText = (m: Mark) => `${vi.mark.status[m.status]}${m.time && isLate(m.status) ? ` ${m.time}` : ''}`;

export const deskLabel = (s: Student) => vi.mark.groupDesk(s.group, s.seat ? s.seat.row + 1 : undefined);

export const seatKey = (col: number, row: number, pos: number) => `${col}:${row}:${pos}`;
