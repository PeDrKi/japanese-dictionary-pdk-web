"""Tạo tests/fixtures/excel-like.xlsx: file kiểu Excel thật (sharedStrings, chữ định dạng nhiều đoạn, phiên âm rPh, ô số, ô bỏ trống,
Target tuyệt đối/tương đối, sheet "Hướng dẫn" đứng trước sheet "Câu hỏi"). Chạy: python3 tests/fixtures/make_excel_like.py"""
import zipfile, os
H = os.path.dirname(os.path.abspath(__file__))
def esc(s): return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
strings = []
def si(xml):
    strings.append(xml); return len(strings) - 1
def t(s): return si(f"<si><t>{esc(s)}</t></si>")
def rich(a, b): return si(f'<si><r><rPr><b/></rPr><t xml:space="preserve">{esc(a)}</t></r><r><t>{esc(b)}</t></r></si>')
def phon(base, furi): return si(f'<si><t>{esc(base)}</t><rPh sb="0" eb="1"><t>{esc(furi)}</t></rPh><phoneticPr fontId="1"/></si>')
hdr = [t("Câu hỏi"), t("A"), t("B"), t("C"), t("D"), t("Đáp án đúng"), t("Mức độ"), t("Nhãn")]
r2 = [rich("Từ ", "猫 nghĩa là gì?"), t("chó"), t("mèo"), None, None, t("B"), None, t("từ vựng; N5")]          # mức độ để trống
r3 = [phon("日本", "にほん"), t("Nhật"), t("Hàn"), t("Trung"), t("Mỹ"), t("A"), 2, t("địa lý")]               # ô số (2 = Trung bình)
r4 = [t("A & B <đúng>?"), t("1"), t("2"), t("3"), None, t("A,C"), t("Khó"), None]
def col(i): return "ABCDEFGH"[i]
def row(n, cells):
    out = []
    for i, v in enumerate(cells):
        if v is None: continue
        ref = f"{col(i)}{n}"
        out.append(f'<c r="{ref}"><v>{v}</v></c>' if isinstance(v, int) and cells is r3 and i == 6 else f'<c r="{ref}" t="s"><v>{v}</v></c>')
    return f'<row r="{n}">{"".join(out)}</row>'
rows = [hdr, r2, r3]
sheet2 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + row(1, hdr) + row(2, r2) + row(3, r3) + '<row r="4"/>' + row(6, r4) + '</sheetData></worksheet>'
guide = t("Đây là sheet hướng dẫn, không phải dữ liệu")
sheet1 = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>{guide}</v></c></row></sheetData></worksheet>'
sst = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="40" uniqueCount="%d">%s</sst>' % (len(strings), "".join(strings))
wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Hướng dẫn" sheetId="1" r:id="rId1"/><sheet name="Câu hỏi" sheetId="2" r:id="rId2"/></sheets></workbook>'
rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>'
ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>'
with zipfile.ZipFile(os.path.join(H, "excel-like.xlsx"), "w") as z:
    z.writestr("[Content_Types].xml", ct, zipfile.ZIP_STORED)           # một tệp KHÔNG nén (method 0) để thử cả hai kiểu
    z.writestr("xl/workbook.xml", wb, zipfile.ZIP_DEFLATED)
    z.writestr("xl/_rels/workbook.xml.rels", rels, zipfile.ZIP_DEFLATED)
    z.writestr("xl/worksheets/sheet1.xml", sheet1, zipfile.ZIP_DEFLATED)
    z.writestr("xl/worksheets/sheet2.xml", sheet2, zipfile.ZIP_DEFLATED)
    z.writestr("xl/sharedStrings.xml", sst, zipfile.ZIP_DEFLATED)
print("ok")
