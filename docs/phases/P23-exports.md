Status: DONE
Needs: P21
Touches: src/features/report/xlsx/**, src/features/report/print/**, src/features/report/ExportDialog.tsx, src/features/settings/ClassSection.tsx (school header fields), tools/check_xlsx.py; vi.ts: new `exportV2` section only (runs in parallel with P22)
Model: Sonnet 5.5 · medium — OOXML details are in the writer already; templates are fully specified
Chain: no
Deploy: no · Screenshots: ≤4 (LibreOffice PDF renders)
Read: CLAUDE.md, docs/spec/v2.md §2 §6, docs/spec/excel.md §1–§2
## Do
- School header settings (đơn vị chủ quản, tên trường, địa danh, hiệu trưởng); export dialog with template choice and period.
- M1 rework, M2, M3 (+ `_ea_meta` veryHidden sheet) per §6; print view + PDF per platform.
- Render each with `soffice --headless --convert-to pdf` and check: 45 and 50 students fit one page; Times New Roman; header/footer; Vietnamese diacritics.
## Done when
- [x] M1/M2/M3 for 50 students each render as exactly 1 page (M1) / ≤ 2 pages (M2 full year) in LibreOffice
- [x] `_ea_meta` parses back to the same numbers (test); totals are formulas
- [x] No "Thông tư 32" anywhere in output
## Log
- 2026-12-04 · P23 done. New: `xlsx/period.ts` (termRange, periodStats, weekStats, gradeOf, isoWeekKey), `xlsx/common.ts` (header block rows 1–6, signature footer, file names), `xlsx/termWorkbook.ts` (M2 + copy P/K columns), `xlsx/weekWorkbook.ts` (M3 + veryHidden `_ea_meta`), `print/` (models, PrintView, css), `ExportDialog.tsx` (replaces the old Excel button on the report screen), school header + font fields in Settings → Lớp (`ClassSection`), `appSettings.getExportFont`. M1 grid now starts at row 9 (freeze D9, print titles 7:8); `tools/check_xlsx.py` knows M1/M2/M3.
- LibreOffice (soffice → pdf, 45 and 50 students, Times New Roman → Liberation Serif): M1 sheet 1 = exactly 1 page, M2 (cả năm) = 1 page, M3 = 1 page. Sheet 2 of M1 (Chi tiết) is a separate list and may run several pages.
- Gotchas: (1) PDF = `window.print()` on web and Electron (system dialog → "Save as PDF"); spec's `webContents.printToPDF` needs electron/** which P22 owns: do it in P24/P25 if wanted. Android: no print button. (2) Print view shrinks to one page with CSS `zoom` for ≤ 52 rows. (3) M3 counts one buổi per day (the main session, same rule as M1); `_ea_meta.days[].slot` says which. (4) Tiny CSS line added to settings.css (`.cs-school`). (5) Hex colours in print.css mirror the Excel palette (print is white paper, not themed).
- Not tried on a device: real Excel opening, Electron/Android print dialog, 360 px look of the export dialog (uses the existing Sheet/Field/Segmented components).
