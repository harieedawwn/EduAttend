Status: DONE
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
- [x] Generated file opens without repair prompts in Excel, LibreOffice and Google Sheets (state which you could test); check_xlsx.py passes
- [x] 45 students × 23 school days prints on one landscape A4 page width
## Log
- Done: `stats.ts` (month stats), `xlsx/writer.ts` + `xlsx/attendanceWorkbook.ts` (fflate, lazy import on "Xuất Excel"), `ReportPage` (month picker, table P/K/T/%/cả năm with warning colours, session history), `SessionView` (read-only sheet with the copy text), `tools/check_xlsx.py`. Route `/c/:id/report`, icon in SessionHeader for owner/lớp trưởng (touches App.tsx, SessionHeader/SessionPage outside the listed Touches — wiring only).
- Verified: 15 unit tests; sample 45 HS × Dec 2026 → `check_xlsx.py` OK (openpyxl); LibreOffice 24.2 opens it, recalculates the formulas to the same values and prints sheet 1 one page wide (landscape A4, header rows repeat, 2 pages tall). NOT tested: real Excel, Google Sheets, WPS.
- Gotchas: formulas carry cached values (`cv`) so previewers that don't recalc still show numbers; formula strings are XML-escaped (`&quot;`) in the raw XML. Only closed main-slot sessions count (same as attention.ts). Report table header "Cả năm" is short for 360 px.
- Run a sample yourself: `XLSX_OUT=/tmp/s.xlsx npx vitest --run attendanceWorkbook && python3 tools/check_xlsx.py /tmp/s.xlsx`.
