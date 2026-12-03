Status: CLAIMED 11:29Z 2026-12-03
Needs: P05
Touches: src/features/report/** (except copyText.ts), tools/check_xlsx.py
Model: Sonnet 5.5 · medium — the workbook format is spelled out to the XML
Chain: no
Deploy: no · Screenshots: ≤2
Read: CLAUDE.md, docs/spec/excel.md (all), docs/spec/product.md §5 screen 6, §7

## Do
- Report screen: month picker, per-student table with P/K/Trễ/year-to-date and warning colours, session history (who closed, when), read-only session view.
- `xlsx/writer.ts` + `xlsx/attendanceWorkbook.ts` per excel.md on `fflate`, lazy-loaded; save via `saveFile`.
- `tools/check_xlsx.py` (openpyxl): opens the file, asserts sheet names, freeze panes, print setup (landscape, fitToWidth), formulas present, legend row; run it in a test script on a generated sample month.
## Done when
- [ ] Generated file opens without repair prompts in Excel, LibreOffice and Google Sheets (state which you could test); check_xlsx.py passes
- [ ] 45 students × 23 school days prints on one landscape A4 page width
## Log
