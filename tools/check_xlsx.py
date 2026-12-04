#!/usr/bin/env python3
"""python3 tools/check_xlsx.py FILE.xlsx   (needs: pip install openpyxl)
Opens a generated export (M1 month register, M2 term summary, M3 week report) and asserts the structure from
docs/spec/excel.md and docs/spec/v2.md §6. Exit 1 on failure."""
import json
import sys
import zipfile
import openpyxl

HEAD = 6  # header block rows; table header starts at row HEAD+1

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
        allxml = " ".join(z.read(n).decode("utf8", "ignore") for n in names if n.endswith(".xml"))
        need("Thông tư 32" not in allxml, "mentions Thông tư 32")
        need("Times New Roman" in z.read("xl/styles.xml").decode() or "Arial" in z.read("xl/styles.xml").decode(), "no font")

    wb = openpyxl.load_workbook(path)  # formulas kept
    ws = wb.worksheets[0]
    t = ws.title
    need(ws.page_setup.paperSize == 9, "paper size not A4")
    need(bool(ws.sheet_properties.pageSetUpPr and ws.sheet_properties.pageSetUpPr.fitToPage), "fitToPage off")
    need(ws.page_setup.fitToWidth == 1, "fitToWidth")
    need("Trang &P/&N" in str(ws.oddFooter.center.text or ""), "footer 'Trang &P/&N' missing")
    need("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM" in " ".join(str(c.value) for row in ws.iter_rows(min_row=1, max_row=2) for c in row if c.value), "quốc hiệu missing")
    hdr = {str(c.value): c.column for c in ws[HEAD + 1] if c.value is not None}

    if t.startswith("Tháng "):
        need(len(wb.sheetnames) == 2, f"expected 2 sheets, got {wb.sheetnames}")
        need(wb.worksheets[1].title == "Chi tiết vắng trễ", f"sheet 2 name: {wb.worksheets[1].title}")
        need(ws.freeze_panes == f"D{HEAD + 3}", f"freeze panes: {ws.freeze_panes}")
        need(ws.page_setup.orientation == "landscape", "orientation not landscape")
        need(ws.print_title_rows in (f"{HEAD+1}:{HEAD+2}", f"${HEAD+1}:${HEAD+2}"), f"print titles: {ws.print_title_rows}")
        need("BẢNG THEO DÕI CHUYÊN CẦN" in str(ws["A4"].value), "title row")
        need(ws.cell(HEAD + 1, 1).value == "STT" and ws.cell(HEAD + 1, 2).value == "Họ và tên", "header row")
        for h in ("Nghỉ P", "Nghỉ K", "Tổng nghỉ", "Đi trễ", "Chuyên cần (%)", "Nghỉ cả năm"):
            need(h in hdr, f"missing header {h}")
        if not errs:
            r = HEAD + 3
            for h, kind in (("Nghỉ P", "COUNTIF"), ("Nghỉ K", "COUNTIF"), ("Đi trễ", "COUNTIF"), ("Chuyên cần (%)", "ROUND")):
                v = ws.cell(row=r, column=hdr[h]).value
                need(isinstance(v, str) and v.startswith("=") and kind in v, f"{h} row {r} is not a formula: {v!r}")
            last = r
            while ws.cell(last + 1, 2).value:
                last += 1
            labels = [str(ws.cell(last + k, 1).value) for k in range(1, 8)]
            need(labels[:4] == ["Có mặt", "Nghỉ P", "Nghỉ K", "Trễ"], f"totals block: {labels}")
            need(any("Ô trống: có mặt" in x for x in labels), "legend row missing")
            for row in ws.iter_rows(min_row=r, max_row=last, min_col=4, max_col=hdr["Nghỉ P"] - 1):
                for c in row:
                    need(c.value in (None, "P", "K", "T"), f"unexpected day value {c.coordinate}={c.value!r}")
            if last - r + 1 <= 50:
                need(ws.page_setup.fitToHeight == 1, "≤ 50 students must fit 1 page tall")
        d = wb.worksheets[1]
        need([c.value for c in d[1]][:3] == ["Ngày", "Buổi", "Họ và tên"], "detail header")
        need(d.freeze_panes == "A2", f"detail freeze: {d.freeze_panes}")
        need(d.auto_filter.ref is not None, "detail autofilter")
    elif "Tuần" in t:
        need(ws.page_setup.orientation == "portrait", "M3 should be portrait")
        need("_ea_meta" in wb.sheetnames, "_ea_meta sheet missing")
        if "_ea_meta" in wb.sheetnames:
            m = wb["_ea_meta"]
            need(m.sheet_state == "veryHidden", f"_ea_meta state: {m.sheet_state}")
            try:
                meta = json.loads(m["A1"].value)
                need(meta.get("v") == 1 and "week" in meta and isinstance(meta.get("days"), list), "_ea_meta shape")
                present = sum(d["present"] for d in meta["days"])
                cell = next((ws.cell(r, 8).value for r in range(HEAD + 1, HEAD + 12) if ws.cell(r, 1).value == "Có mặt"), None)
                need(isinstance(cell, str) and cell.startswith("=SUM("), f"Cộng tuần Có mặt is not a formula: {cell!r}")
                need(present >= 0, "present")
            except Exception as e:  # noqa: BLE001
                need(False, f"_ea_meta JSON: {e}")
    else:
        need(ws.page_setup.orientation == "portrait", "M2 should be portrait")
        for h in ("STT", "Họ và tên", "Nghỉ P", "Nghỉ K", "Tổng nghỉ", "Đi trễ"):
            need(h in hdr, f"missing header {h}")
        if "Tổng nghỉ" in hdr:
            v = ws.cell(HEAD + 2, hdr["Tổng nghỉ"]).value
            need(isinstance(v, str) and v.startswith("="), f"Tổng nghỉ is not a formula: {v!r}")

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
