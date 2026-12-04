Status: CLAIMED 2026-12-04 08:10 UTC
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
- [ ] M1/M2/M3 for 50 students each render as exactly 1 page (M1) / ≤ 2 pages (M2 full year) in LibreOffice
- [ ] `_ea_meta` parses back to the same numbers (test); totals are formulas
- [ ] No "Thông tư 32" anywhere in output
## Log
