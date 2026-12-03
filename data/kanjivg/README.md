data/kanjivg/ — nguồn & giấy phép
================================

Nguồn: [KanjiVG](https://kanjivg.tagaini.net) (https://github.com/KanjiVG/kanjivg),
Copyright (C) 2009–2026 Ulrich Apel và cộng sự.

Giấy phép: **Creative Commons Attribution-Share Alike 3.0**
(https://creativecommons.org/licenses/by-sa/3.0/). Phần dữ liệu trong thư mục
này là bản phái sinh nên cũng được phân phối theo CC BY-SA 3.0. Mỗi file giữ
một dòng ghi công ở đầu.

Đã làm gì với dữ liệu gốc (`tools/build-kanjivg.mjs`)
----------------------------------------------------
- Chỉ giữ chữ trong U+3400–U+9FFF (kanji) và U+3040–U+30FF (kana); bỏ các
  biến thể (`-Kaisho`, …) và chữ Latin/số.
- Chỉ giữ đường nét (`<path d>`) theo đúng thứ tự viết và vị trí số thứ tự nét
  (`<text x y>`); bỏ nhóm bộ thủ, DTD và siêu dữ liệu.
- Kết quả: 6.798 file, ~11 MB (bản gốc: 11.941 file, ~55 MB).

Tạo lại:
    git clone --depth 1 https://github.com/KanjiVG/kanjivg /tmp/kanjivg
    node tools/build-kanjivg.mjs /tmp/kanjivg/kanji
