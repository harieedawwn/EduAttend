#!/usr/bin/env python3
"""python3 tools/check_xlsx.py FILE.xlsx   (needs: pip install openpyxl)
Opens a generated monthly register and asserts the structure from docs/spec/excel.md. Exit 1 on failure."""
import sys
import zipfile
import openpyxl

def main(path: str) -> int:
    errs: list[str] = []
    def need(cond: bool, msg: str):
        if not cond:
            errs.append(msg)

    with zipfile.ZipFile(path) as z:
        need(z.testzip() is None, "zip is corrupt")
        names = z.namelist()
        for part in ("[Content_Types].xml", "xl/workbook.xml", "xl/styles.xml", "xl/worksheets/sheet1.xml"):
            need(part in names, f"missing part {part}")

    wb = openpyxl.load_workbook(path)  # formulas kept
    need(len(wb.sheetnames) == 2, f"expected 2 sheets, got {wb.sheetnames}")
    ws = wb.worksheets[0]
    need(ws.title.startswith("Tháng "), f"sheet 1 name: {ws.title}")
    need(wb.worksheets[1].title == "Chi tiết vắng trễ", f"sheet 2 name: {wb.worksheets[1].title}")
    need(ws.freeze_panes == "D6", f"freeze panes: {ws.freeze_panes}")
    need(ws.page_setup.orientation == "landscape", "orientation not landscape")
    need(ws.page_setup.paperSize == 9, "paper size not A4")
    need(ws.page_setup.fitToWidth == 1 and ws.page_setup.fitToHeight == 0, "fitToWidth/fitToHeight")
    need(bool(ws.sheet_properties.pageSetUpPr and ws.sheet_properties.pageSetUpPr.fitToPage), "fitToPage off")
    need(ws.print_title_rows in ("4:5", "$4:$5"), f"print titles: {ws.print_title_rows}")
    need("BẢNG THEO DÕI CHUYÊN CẦN" in str(ws["A1"].value), "title row")
    need(ws["A4"].value == "STT" and ws["B4"].value == "Họ và tên" and ws["C4"].value == "Tổ", "header row 4")

    # find totals columns by header
    hdr = {str(c.value): c.column for c in ws[4] if c.value is not None}
    for h in ("Nghỉ P", "Nghỉ K", "Tổng nghỉ", "Đi trễ", "Chuyên cần (%)", "Nghỉ cả năm"):
        need(h in hdr, f"missing header {h}")
    if not errs:
        r = 6
        for h, kind in (("Nghỉ P", "COUNTIF"), ("Nghỉ K", "COUNTIF"), ("Đi trễ", "COUNTIF"), ("Chuyên cần (%)", "ROUND")):
            v = ws.cell(row=r, column=hdr[h]).value
            need(isinstance(v, str) and v.startswith("=") and kind in v, f"{h} row {r} is not a formula: {v!r}")
        # last student row, then legend two rows below
        last = 6
        while ws.cell(row=last + 1, column=2).value:
            last += 1
        need("Ô trống: có mặt" in str(ws.cell(row=last + 2, column=1).value), "legend row missing")
        # no day cell may hold a formula (marks are plain letters)
        for row in ws.iter_rows(min_row=6, max_row=last, min_col=4, max_col=hdr["Nghỉ P"] - 1):
            for c in row:
                need(c.value in (None, "P", "K", "T"), f"unexpected day value {c.coordinate}={c.value!r}")
    d = wb.worksheets[1]
    need([c.value for c in d[1]][:3] == ["Ngày", "Buổi", "Họ và tên"], "detail header")
    need(d.freeze_panes == "A2", f"detail freeze: {d.freeze_panes}")
    need(d.auto_filter.ref is not None, "detail autofilter")

    if errs:
        print("FAIL " + path)
        for e in errs:
            print("  -", e)
        return 1
    print("OK   " + path)
    return 0

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: check_xlsx.py FILE.xlsx")
    sys.exit(main(sys.argv[1]))
