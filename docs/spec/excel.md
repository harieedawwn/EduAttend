# Excel export and import

No `exceljs` (unmaintained, unpatched 2026 CVEs — docs/spec/notes.md). We write the OOXML ourselves on `fflate` (zip) in `src/features/report/xlsx/`: `writer.ts` (generic: sheets, cells, styles, merges, freeze, print, conditional formats, formulas) and `attendanceWorkbook.ts` (builds the register). Lazy-load on "Xuất Excel". Test by opening the output with Python `openpyxl` in `tools/check_xlsx.py` (pip is reachable) and by hand in Excel / Google Sheets / WPS.

## 1. File
Name: `Diem danh 10A1 thang 12-2026.xlsx` (ASCII-safe: strip diacritics, keep spaces and hyphens). Saved through `saveFile()`.

### Sheet 1 — `Tháng 12-2026` (fits one landscape A4 page)
- Row 1 (merged across): `BẢNG THEO DÕI CHUYÊN CẦN — LỚP 10A1 — THÁNG 12/2026`, bold 14, centred.
- Row 2 (merged): `Giáo viên chủ nhiệm: …` (owner member name) and `Năm học 2026–2027`.
- Row 4 header, row 5 weekday initials (`T2`…`T7`, `CN`).
- Columns: `STT` | `Họ và tên` | `Tổ` | day 1 … day N of the month | `Nghỉ P` | `Nghỉ K` | `Tổng nghỉ` | `Đi trễ` | `Chuyên cần (%)` | `Nghỉ cả năm`.
- Freeze panes at D6 (`<pane xSplit="3" ySplit="5" topLeftCell="D6" state="frozen"/>`).
- Day cells: main session only (class `mainSlot`). Empty = present. `P` = abs_ex (fill `#DBEAFE`, text `#1E3A8A`), `K` = abs_unex (fill `#FEE2E2`, text `#991B1B`), `T` = late either kind (fill `#FEF3C7`, text `#92400E`). Sundays and days without a session: grey fill `#F3F4F6`, no value. Day columns width 3.2, centred, font 10.
- Totals are **live formulas** so hand edits recount: `Nghỉ P = COUNTIF(D6:AH6,"P")`, `Nghỉ K = COUNTIF(…,"K")`, `Tổng nghỉ = P+K`, `Đi trễ = COUNTIF(…,"T")`, `Chuyên cần = IF(sessions=0,"",ROUND((sessions - TổngNghỉ)/sessions*100,1))` where `sessions` is a number written in a hidden helper cell (count of main sessions held this month).
- `Nghỉ cả năm` = year-to-date absences (P+K) since the school-year start, a static number from the app (it's a yearly count and the month sheet can't compute it). Conditional formatting on that column, only for THCS/THPT classes: ≥ 35 fill `#FEF3C7`, ≥ 45 fill `#FECACA` + bold. (Thông tư 22/2021 Điều 12: > 45 buổi/năm → không đủ điều kiện lên lớp.)
- Legend row under the table: `Ô trống: có mặt   P: nghỉ có phép   K: nghỉ không phép   T: đi trễ`.
- Borders: thin `#9CA3AF` around all table cells. Font Arial 10 (Times New Roman option not needed).
- Print setup: `<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>`, `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`, margins 0.4", print titles rows 4:5 via `<definedName name="_xlnm.Print_Titles" localSheetId="0">'Tháng 12-2026'!$4:$5</definedName>`, centred horizontally.

### Sheet 2 — `Chi tiết vắng trễ`
Rows only for non-present marks of the month, sorted by date then name: `Ngày` (dd/mm) | `Buổi` (Sáng/Chiều/Tiết n) | `Họ và tên` | `Tổ` | `Trạng thái` (full words) | `Giờ đến` | `Lý do` | `Người ghi` (member name) . Autofilter on the header, freeze row 1.

## 2. Writer essentials (what Excel actually requires)
- Parts: `[Content_Types].xml`, `_rels/.rels`, `docProps/app.xml`, `docProps/core.xml`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml`, `xl/worksheets/sheetN.xml`. Strings inline (`t="inlineStr"><is><t xml:space="preserve">…</t></is>`) — no sharedStrings needed.
- XML-escape every text (`& < > " '`); strip control chars; **prefix a `'`-free safe value**: if a student name starts with `= + - @`, write it as a string cell (inline string is never evaluated, so no formula injection).
- `styles.xml`: index 0 must be the default xf; build fonts/fills/borders/cellXfs from a small style registry keyed by JSON, returning the xf index.
- Sheet names ≤ 31 chars, no `[]:*?/\`.
- Column letters: 1 → A, 27 → AA.
- Conditional formatting needs a `dxf` in styles and `<conditionalFormatting sqref="…"><cfRule type="cellIs" dxfId="0" priority="1" operator="greaterThanOrEqual"><formula>35</formula></cfRule></conditionalFormatting>` placed after `sheetData`/`mergeCells` in the schema order: sheetPr, dimension, sheetViews, sheetFormatPr, cols, sheetData, autoFilter, mergeCells, conditionalFormatting, pageMargins, pageSetup.

## 3. Import (roster)
- Paste (main path): split on newlines; for each line take the first cell if tab-separated; strip leading numbering (`/^\s*\d+[.)\-–\s]+/`); collapse spaces; skip empty and header-like lines (`/^(stt|họ và tên|ho va ten|họ tên)$/i`); ALL CAPS → title case per word (Vietnamese-aware `toLocaleLowerCase('vi')`).
- File (.xlsx/.csv): `fflate.unzipSync` with a size guard (reject files > 5 MB or any entry > 20 MB uncompressed — zip-bomb guard); read `xl/sharedStrings.xml` and the first sheet with `DOMParser`; take the first column that is mostly text with ≥ 2 words per cell; then the same cleaning as paste. Never `eval`, never merge parsed objects into prototypes (use `Map`).
- Show a preview list with a count before adding ("Thêm 42 bạn").
