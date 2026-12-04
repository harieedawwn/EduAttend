// Device-level settings (spec v2 §2): not synced, kept in the Dexie `meta` table. UI comes in P20 (Chữ lớn) and P23 (print header).
import { getMeta, setMeta } from './schema';

export type FontScale = 1 | 1.15;
export interface SchoolHeader { donViChuQuan: string; tenTruong: string; hieuTruong?: string; diaDanh?: string }

export const EMPTY_SCHOOL: SchoolHeader = { donViChuQuan: '', tenTruong: '' };

export const getFontScale = async (): Promise<FontScale> => ((await getMeta<number>('fontScale', 1)) === 1.15 ? 1.15 : 1);
export const setFontScale = (v: FontScale) => setMeta('fontScale', v);

export const getSchool = async (): Promise<SchoolHeader> => ({ ...EMPTY_SCHOOL, ...(await getMeta<Partial<SchoolHeader>>('school', {})) });
export const setSchool = (v: SchoolHeader) => setMeta('school', v);

/** Font of exported files (spec v2 §6): Times New Roman by default, Arial as the option. */
export type ExportFont = 'Times New Roman' | 'Arial';
export const getExportFont = async (): Promise<ExportFont> => ((await getMeta<string>('exportFont', 'Times New Roman')) === 'Arial' ? 'Arial' : 'Times New Roman');
export const setExportFont = (v: ExportFont) => setMeta('exportFont', v);
