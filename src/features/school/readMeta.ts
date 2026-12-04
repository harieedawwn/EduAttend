// Reads the hidden `_ea_meta` sheet of an M3 workbook (spec v2 §6/§7). Local only; a file without it is "skipped".
import { unzipSync, strFromU8 } from 'fflate';
import { vi } from '../../constants/vi';
import type { EaMeta } from '../report/xlsx/weekWorkbook';

const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];

function validMeta(m: unknown): m is EaMeta {
  const x = m as Partial<EaMeta> | null;
  return !!x && x.v === 1 && typeof x.classId === 'string' && typeof x.className === 'string' && typeof x.week === 'string' && /^\d{4}-W\d{2}$/.test(x.week)
    && Array.isArray(x.days) && x.days.every((d) => typeof d?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && [d.enrolled, d.present, d.P, d.K, d.T].every((n) => Number.isFinite(n)));
}

/** The meta JSON of one file, or the reason it is skipped. Handles inline strings (our writer) and shared strings (re-saved in Excel). */
export function readMeta(bytes: Uint8Array): { meta: EaMeta } | { skip: string } {
  const M = vi.school.merge;
  let z: Record<string, Uint8Array>;
  try { z = unzipSync(bytes); } catch { return { skip: M.notXlsx }; }
  const wbx = z['xl/workbook.xml'];
  if (!wbx) return { skip: M.notXlsx };
  const sheet = [...strFromU8(wbx).matchAll(/<sheet\b[^>]*>/g)].map((m) => m[0]).find((t) => unesc(attr(t, 'name') ?? '') === vi.exportV2.meta);
  const rid = sheet && /\br:id="([^"]*)"/.exec(sheet)?.[1];
  const rels = z['xl/_rels/workbook.xml.rels'];
  if (!rid || !rels) return { skip: M.noMeta };
  const rel = [...strFromU8(rels).matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((t) => attr(t, 'Id') === rid);
  const target = attr(rel ?? '', 'Target');
  const file = target && z[target.startsWith('/') ? target.slice(1) : `xl/${target}`];
  if (!file) return { skip: M.noMeta };
  const cell = /<c\b[^>]*\br="A1"[^>]*?(?:\/>|>([\s\S]*?)<\/c>)/.exec(strFromU8(file));
  const open = /<c\b[^>]*>/.exec(cell?.[0] ?? '')?.[0] ?? '';
  let text = '';
  if (attr(open, 't') === 's') {
    const idx = Number(/<v>(\d+)<\/v>/.exec(cell?.[1] ?? '')?.[1]);
    const sst = z['xl/sharedStrings.xml'];
    const si = sst ? [...strFromU8(sst).matchAll(/<si>([\s\S]*?)<\/si>/g)][idx]?.[1] : undefined;
    text = [...(si ?? '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join('');
  } else text = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(cell?.[1] ?? '')?.[1] ?? '';
  try {
    const meta: unknown = JSON.parse(unesc(text));
    return validMeta(meta) ? { meta } : { skip: M.badMeta };
  } catch { return { skip: M.badMeta }; }
}
