# 日本語 Web — bản web/PWA của app Học Tiếng Nhật

Chạy trên trình duyệt máy tính và điện thoại, cài được lên màn hình chính như một app. Dữ liệu lưu ở Supabase của bạn (đăng nhập bằng email), nên điện thoại và máy tính dùng chung một kho thẻ, và dùng chung luôn với bản desktop (Python).

**Công nghệ:** JavaScript thuần (không framework, không bước build), PWA (service worker), Supabase (Postgres + Auth + RLS), Vercel (host tĩnh + hàm tra Jisho). Thư viện đi kèm trong `vendor/`: supabase-js, GSAP (hiệu ứng), sql.js (đọc `japanese.db`), Raphael + dmak (hoạt ảnh thứ tự nét).

## Mục lục
1. [Tính năng](#tính-năng)
2. [Luyện viết](#luyện-viết)
3. [Cài đặt](#cài-đặt-làm-một-lần)
4. [Schema Supabase](#schema-supabase)
5. [Cấu trúc thư mục](#cấu-trúc-thư-mục)
6. [Ghi chú khi phát hành](#ghi-chú)
7. [Chạy test](#chạy-test)
8. [Giấy phép và ghi công](#giấy-phép-và-ghi-công)
9. Các phần còn lại: xung đột nhiều thiết bị, phân quyền, đăng ký, gõ tiếng Nhật, phím tắt, test.

Lịch sử các phiên bản: [CHANGELOG.md](CHANGELOG.md).

## Phiên bản mới nhất: v3.96

**Học bảng chữ cái** (Khác → Học bảng chữ cái), hiragana và katakana, 4 tab:
- **Bảng**: âm cơ bản, âm đục / bán đục, âm ghép; chạm một chữ để xem cách đọc và chữ tương ứng ở bảng kia; nút **Ẩn romaji** để tự kiểm tra. Mỗi ô tô màu theo mức nhớ: chưa học / đang học / hay nhầm / đã nhớ.
- **Học**: chọn một hàng (あ, か, さ…) → thẻ lật "chưa nhớ / đã nhớ"; chữ nào chưa nhớ được xếp lại ngay trong phiên và gom vào nút **Ôn thẻ chữ đang học và hay nhầm**. Xong một hàng có thể làm trắc nghiệm đúng hàng đó.
- **Luyện**: chọn loại chữ (hiragana / katakana / cả hai), phạm vi (cơ bản, + đục, âm ghép, tất cả, chữ khó), kiểu (chữ → chọn romaji, romaji → chọn chữ, chữ → gõ romaji; nhận cả cách gõ khác như `si`, `tu`, `hu`, `o` cho を) và số câu.
- **Bấm giờ** (tab Luyện): mỗi câu có đồng hồ; chọn giới hạn 3 / 5 / 10 giây mỗi chữ (hết giờ tính là sai, hiện đáp án). Chỉ câu đúng được ghi tốc độ: kết quả hiện tốc độ trung bình và 3 chữ chậm nhất, chạm một chữ ở tab Bảng thấy trung bình / nhanh nhất / số lần.
- **Viết**: tập viết nét từng chữ theo hàng, dùng lại khung Luyện viết (3 mức Dễ / Trung bình / Khó).
- Tiến độ và lựa chọn **chỉ lưu trên thiết bị này** (trình duyệt), không đồng bộ Supabase, không đổi schema (vẫn bản 23). Bản desktop có cùng tab Bảng / Học / Luyện (không có Viết) với tiến độ riêng.

Các bản trước: xem [CHANGELOG.md](CHANGELOG.md).

## Tính năng

**Thẻ**
- Thêm/sửa/xóa mềm (có thùng rác), 4 loại: 語彙 từ vựng, 漢字 kanji, ひらがな, カタカナ. JLPT N1–N5, trạng thái học (Chưa học / Đang học / Đã nhớ), yêu thích ★, ghi chú, nguồn, ví dụ.
- Tìm kiếm, lọc theo JLPT / từ loại (2 cấp) / trạng thái / nguồn / bộ thẻ / danh mục / yêu thích / đến hạn ôn / **✍ luyện viết được**; chọn nhiều thẻ để đổi trạng thái, thêm vào bộ, cất vào kho, đăng lên cộng đồng, xóa.
- Thêm nhanh: gõ chữ Nhật xong app tự tra Jisho điền cách đọc, nghĩa, từ loại, JLPT (nghĩa tiếng Việt là dịch máy, có nhãn nhắc kiểm tra). Nhập nhiều dòng, nhập/xuất CSV, tự tạo romaji.
- Một từ nhiều nghĩa / từ loại, thẻ tên riêng (Họ, Tên, Địa danh, Tổ chức) và **nhóm từ riêng** tự tạo (màu, tối đa 6 trường riêng).
- Gõ tiếng Nhật ngay trong ô nhập (romaji → kana, phím `Ctrl+`` ); bàn phím kana nổi.

**Ôn tập** (cài đặt được nhớ cho lần sau)
- **Flashcard**, **Quiz trắc nghiệm**, **Luyện gõ** (nghĩa, romaji, kana, âm On/Kun, Hán Việt), **Ghép thẻ** (nối chữ với nghĩa / Hán Việt / On / Kun / romaji), **Luyện viết** (xem phần riêng bên dưới). **Học bảng chữ cái** (Khác) riêng cho hiragana / katakana.
- Lịch ôn SRS SM-2 rút gọn, tính trên server nên hai thiết bị cùng ôn không ghi đè nhau; điểm đúng +1 / sai −1; kết quả ôn được xếp hàng và tự gửi lại khi có mạng. Nút "Ôn hôm nay" chỉ lấy thẻ đến hạn.
- **Ôn ngữ pháp** (không dùng SRS): lật thẻ, mẫu↔nghĩa, điền chỗ trống, ghép thẻ từ vựng của bạn với mẫu ngữ pháp.

**Kanji**
- Thứ tự nét có hoạt ảnh kiểu Mazii (mỗi nét một màu, số nét, tốc độ 0.5×–2×), số nét tự điền từ KanjiVG, bộ thủ, tách bộ kanji (dữ liệu IDS offline), ghép kanji thành từ mới (gợi ý Hán Việt / cách đọc).

**Tổ chức**
- Bộ thẻ + danh mục (có biểu tượng), **Kho** (cất thẻ / cả bộ tạm thời, giữ nguyên tiến độ), Ngữ pháp (mẫu câu, cấu tạo, giải thích, ví dụ, danh mục, liên kết với thẻ), Chia động từ (bảng thể ます × các thể), Bản dịch (dán văn bản, dịch từng câu, ghi lại từ mới khi đọc).

**Cộng đồng**
- Đăng bộ thẻ, thẻ lẻ hoặc cả danh mục lên 🌐 Cộng đồng (chỉ đăng chữ, cách đọc, nghĩa, ví dụ — không ghi chú, nguồn, tiến độ). Người khác xem, thêm bản sao vào tài khoản, báo cáo (đủ 3 báo cáo tự ẩn), hoặc **đề xuất thêm/sửa thẻ**; chủ bộ duyệt, chấp nhận thì cập nhật cả bộ công khai lẫn bộ gốc. Giới hạn: 2000 thẻ/bộ, 30 bộ/người.
- Quản trị viên (admin) có bộ thẻ mẫu và màn quản trị báo cáo.

**Dữ liệu**
- Sao lưu / khôi phục toàn bộ một file `.json`, nhập thẳng `japanese.db` của bản desktop (giữ nguyên UUID nên nhập lại không bị nhân đôi), xuất CSV.
- Nhiều thiết bị: tự gộp khi sửa khác trường, hộp thoại chọn khi sửa cùng một trường (xem phần [Xử lý xung đột](#xử-lý-xung-đột-nhiều-thiết-bị-bản-3)).

**Giao diện**
- Tối/sáng, bố cục điện thoại (thanh tab dưới) và máy tính (thanh bên), xoay ngang được trên điện thoại và máy tính bảng, nút Back của điện thoại đóng hộp thoại, phím tắt cho máy tính (bấm `?`), công tắc tắt hiệu ứng chuyển động.

Chưa có: xuất Anki (.apkg), đồng bộ ngược về file `.db`, dùng offline hoàn toàn (giao diện mở được offline, nhưng dữ liệu cần mạng để tải).

## Luyện viết

Ôn tập → **Luyện viết**: nhìn nghĩa và cách đọc, tự viết chữ lên khung bằng chuột, ngón tay hoặc bút. App chấm từng nét theo **thứ tự nét, hướng nét và hình dạng** của KanjiVG, không dùng mô hình học máy.

**Độ khó** (chọn trước khi bắt đầu)
| Mức | Chữ mờ | Chấm | Ghi chú |
|---|---|---|---|
| Dễ | có | chấm ngay từng nét | nét sai phải viết lại mới đi tiếp |
| Trung bình | không | tự chấm khi đủ số nét | |
| Khó | không | bấm "Chấm" khi xong | không cho biết số nét |

**Độ chính xác** (ngưỡng chấm): Rộng (20) · Vừa (16, mặc định) · Chặt (12).

**Cách chấm** (`js/write.js`): mỗi nét được lấy mẫu lại thành 24 điểm trên hệ tọa độ 109×109 của KanjiVG rồi lấy khoảng cách trung bình tới nét chuẩn, cộng phạt khi sai độ dài và lệch hướng đầu→cuối. Mỗi nét ra một trong các kết quả: đúng · sai thứ tự (báo nét nào của chữ chuẩn) · đúng hình nhưng ngược hướng · sai hình · nét thừa.

**Từ nhiều chữ**: viết lần lượt từng chữ (hiện các ô `食 べ ?`); thẻ được tính **đúng** khi tất cả chữ đúng hoàn toàn, không phải xem đáp án. Kết quả ghi vào SRS như các kiểu ôn khác.

**Thẻ nào viết được?** Mọi chữ trong thẻ đều phải có dữ liệu nét thật: kanji nằm trong `data/kanji_strokes.txt`, kana có file trong `data/kanjivg/`. Thẻ viết được có dấu **✍** trong danh sách và lọc được bằng nút "✍ Luyện viết được" (Thư viện → Bộ lọc). Chữ Latin, số, `々`… không viết được. Thẻ thiếu dữ liệu nét bị bỏ qua, không tính đúng/sai.

**Thao tác trên khung viết**
- Chuột phải hoặc `Ctrl+Z`: xóa nét cuối · `Backspace` / `Delete`: viết lại chữ · `Enter` / `Space`: chấm, rồi sang thẻ tiếp.
- Nút **Đáp án** phát thứ tự nét chuẩn; **Xem nét của tôi** đối chiếu nét đã viết với nét chuẩn. Xem đáp án thì thẻ không được tính đúng.
- Chỉ theo dõi một con trỏ tại một thời điểm (lòng bàn tay hoặc ngón thứ hai không làm hỏng nét đang viết).

**Dữ liệu nét**: tải từ `data/kanjivg/<mã Unicode>.svg` lần đầu (cần mạng), sau đó lưu trong máy. Bản rút gọn tạo bằng `tools/build-kanjivg.mjs`.

## Cài đặt (làm một lần)
1. **Supabase**: tạo project → SQL Editor → dán toàn bộ `schema.sql` → Run.
   (Authentication → Providers → Email: tắt "Confirm email" nếu muốn đăng ký xong dùng ngay.)
2. **GitHub + Vercel**: đẩy thư mục này lên một repo, import vào Vercel (không cần build). `api/jisho.js` tự thành hàm tra Jisho.
3. Mở trang → nhập **Project URL** và **anon key** (Settings → API) → tạo tài khoản. Muốn bỏ bước nhập này, điền sẵn 2 hằng số đầu `js/config.js` (anon key là khóa công khai, an toàn nhờ RLS).
4. Chuyển dữ liệu cũ: Khác → **Nhập từ bản desktop** → chọn `database/japanese.db`.
5. Điện thoại: mở link → "Thêm vào màn hình chính" (iOS: Chia sẻ; Android: menu ⋮).

Chạy thử cục bộ: `python3 -m http.server 8000` rồi mở http://localhost:8000 (tra Jisho cần Vercel).

## Schema Supabase
`schema.sql` chạy lại nhiều lần không mất dữ liệu. **Khi có bản mới cần schema mới thì chạy lại TOÀN BỘ file**. App vẫn dùng được khi schema cũ, chỉ ẩn tính năng chưa hỗ trợ. Kiểm tra: `select public.jp_schema_version();` (hiện là **23**).

| Schema | Tính năng cần |
|---|---|
| 3 | xử lý xung đột nhiều thiết bị (`log_study`, `jp_sync_sig`) |
| 9 | trạng thái thẻ theo số lần học, điểm +1/−1 |
| 10 | Chia động từ |
| 11 | Bản dịch |
| 13–14 | Kho thẻ, cất cả bộ thẻ |
| 15 | thẻ tên riêng, nhiều nghĩa / từ loại |
| 16 | nhóm từ riêng (có thể ẩn nhóm có sẵn) |
| 17 | Cộng đồng (đăng / xem / báo cáo) |
| 18 | đề xuất thêm/sửa thẻ cho bộ công khai |
| 19 | danh mục cho Ngữ pháp |
| 20 | Phòng thi thử (đề, câu hỏi, lịch sử bài thi; hàm `save_exam`) |
| 21 | Phòng thi thử: mức độ (câu + đề) và ngân hàng câu hỏi `exam_bank` |
| 22 | Phòng thi thử: nhãn cho câu ngân hàng (`exam_bank.tags`), chia sẻ đề bằng link (`exam_shares`, hàm `share_exam`, `get_shared_exam`, `import_shared_exam`) |
| 23 | Phòng thi thử: đăng đề lên cộng đồng (`community_exams`, `community_exam_reports`, hàm `publish_community_exam`, `unpublish_community_exam`, `report_community_exam`, `admin_set_community_exam`, `admin_community_exam_reports`) |

Luyện viết, thứ tự nét, ôn ngữ pháp và dấu ✍ **không cần** đổi schema.

## Cấu trúc thư mục
```
index.html, styles.css, manifest.json, sw.js   vỏ PWA (sw.js: cache + VERSION)
templates/                                     file mẫu nhập câu hỏi (mau-cau-hoi.xlsx, .csv)
schema.sql                                     toàn bộ bảng, RLS, hàm RPC
CHANGELOG.md                                   lịch sử mọi phiên bản (README chỉ nêu bản mới nhất)
api/jisho.js                                   hàm Vercel tra Jisho
js/  (nạp theo thứ tự trong index.html)
  config.js  điền sẵn URL/khóa Supabase       core.js    hằng số, SRS, logic thuần
  data.js    Supabase, state, CRUD, hàng đợi  conflict.js hộp thoại xung đột
  ui.js      toast, sheet, nút Back            views.js   Hôm nay, Thẻ, Bộ thẻ, Khác
  study.js   chọn bài + Flashcard/Quiz/Gõ     match.js   Ghép thẻ
  write.js   Luyện viết (chấm nét)             kanjivg.js thứ tự nét, số nét
  compound.js ghép kanji                       groups.js  nhóm từ riêng
  tools.js   Jisho, CSV, nhập .db              backup.js  sao lưu / khôi phục
  grammar.js, gstudy.js  Ngữ pháp + ôn         conj.js    Chia động từ
  trans.js   Bản dịch                          vault.js   Kho thẻ
  exam.js    Phòng thi thử (soạn đề, thi, lịch sử, mức độ)
  exambank.js  Ngân hàng câu hỏi, nhãn, ghép đề, bốc ngẫu nhiên
  eximport.js  Nhập câu hỏi / đề từ .xlsx, .csv (đọc xlsx không cần thư viện)
  examshare.js Chia sẻ đề bằng link công khai + trang làm bài cho người lạ
  examcommunity.js Đề cộng đồng: đăng / gỡ, danh sách, thi, báo cáo, quản trị
  desktopdl.js     Khác → Tải ứng dụng Windows (bộ cài từ GitHub Releases)
  kana.js          Khác → Học bảng chữ cái (bảng, học theo hàng, luyện, viết nét; tiến độ ở localStorage)
  admin.js, contrib.js  Cộng đồng, quản trị, đề xuất
  ime.js     gõ romaji → kana                  keys.js    phím tắt
  fx.js, auth-fx.js  hiệu ứng GSAP             main.js    khởi động
data/   kanji_ids.tsv (tách bộ), kanji_strokes.txt (số nét), kanjivg/ (nét từng chữ)
vendor/ thư viện bên thứ ba + file giấy phép
tools/  build-kanjivg.mjs (tạo data/kanjivg từ KanjiVG)
tests/  unit/, e2e/ (Playwright + Supabase giả lập), fixtures/, sql/ (kiểm tra SQL trên Postgres thật)
docs/   bảng màu thiết kế
.github/workflows/web-tests.yml   CI chạy test mỗi lần push
```

## Ghi chú
- Mỗi bản mới: thêm mục lên đầu `CHANGELOG.md`, cập nhật mục "Phiên bản mới nhất" trong README (chỉ giữ bản đó) và tăng `VERSION` trong `sw.js`.
- Mỗi lần cập nhật code, tăng `VERSION` trong `sw.js`. Mã giao diện (html/js/css) lấy từ mạng trước (tối đa 4 giây) rồi mới tới cache, nên các tệp luôn cùng một phiên bản. Thêm file `js/` mới thì thêm vào danh sách `SHELL` trong `sw.js` và `<script>` trong `index.html`.
- Luyện gõ: trả lời sai sẽ chờ bạn bấm "Tiếp" (đúng thì tự qua sau ~1 giây).

## Giấy phép và ghi công
- `data/kanji_ids.tsv`: nguồn/giấy phép ở `data/README.md` (GPLv2 — giữ kèm khi phát hành).
- `data/kanjivg/`: [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel, **CC BY-SA 3.0** (xem `data/kanjivg/README.md`; phải giữ ghi công và cùng giấy phép cho phần dữ liệu này). App ghi nguồn trong hộp thoại thứ tự nét.
- Thư viện vẽ nét: dmak 0.3.1 (có vá tô màu, `vendor/dmak.js`) và Raphael 2.3.0, đều MIT — xem `vendor/*-LICENSE.txt`.

## Xử lý xung đột nhiều thiết bị (bản 3)

**Nâng cấp từ bản cũ (hoặc từ bản 3 đầu tiên): bắt buộc chạy lại TOÀN BỘ `schema.sql` mới** (schema phiên bản 3) trong Supabase SQL Editor (an toàn, không mất dữ liệu, chạy lại bao nhiêu lần cũng được). Chưa chạy thì app hiện màn hình hướng dẫn nâng cấp.

| Tình huống | Cách xử lý |
|---|---|
| 2 máy cùng ôn 1 thẻ | Lịch SRS được tính **trên server** (hàm `log_study`, khoá hàng) → cả hai lượt ôn đều được tính, không ghi đè nhau; gửi lại sau khi mất mạng không bị tính 2 lần; lượt ôn cũ hơn lượt gần nhất không phá lịch mới. |
| 2 máy cùng sửa 1 thẻ / bộ thẻ / bộ thủ, **khác trường** | Tự gộp (chỉ gửi những trường bạn sửa, kiểm tra theo `version`). |
| Cùng sửa **một trường** thành 2 giá trị khác nhau | Hiện hộp thoại để bạn chọn "của bạn" hay "thiết bị khác" cho từng trường (không chọn sẵn). |
| Mục đã bị đưa vào thùng rác / xóa vĩnh viễn ở máy khác trong lúc bạn sửa | Hỏi: khôi phục & lưu, hoặc bỏ thay đổi. |
| Tạo trùng tên bộ thẻ / ký tự bộ thủ từ 2 máy | Báo thân thiện và tải lại dữ liệu. |
| Đổi trạng thái, ★, xóa/khôi phục, thao tác hàng loạt | Ghi giá trị tuyệt đối, **không đụng các trường khác** (người nhấn sau thắng cho đúng trường đó). |
| Danh mục, liên kết thẻ↔bộ, tách bộ | Người ghi sau thắng. |

Tự làm mới: khi quay lại tab/ứng dụng, khi có mạng lại và mỗi ~60 giây. Mỗi lần chỉ hỏi một "chữ ký" rất nhẹ (`jp_sync_sig`) và chỉ tải lại toàn bộ khi dữ liệu thật sự đổi, nên không tốn băng thông. **Không phải thời gian thực.** Nếu còn lượt ôn chưa gửi (đang offline) hoặc bạn đang thao tác thì lần làm mới được hoãn để không đè lên.

Nhập `japanese.db`: mặc định **không ghi đè** mục đã có trên web (cùng ID); bộ thẻ / bộ thủ trùng tên được gộp vào bản đã có. Có tuỳ chọn "ghi đè" kèm xác nhận. Đồng bộ web ↔ desktop vẫn là thủ công, một chiều.


## Dùng chung dữ liệu với bản desktop
Bản desktop (`japanese-dictionary-pdk-fixed`) giờ đồng bộ vào đúng Postgres này (cùng tài khoản, cùng `schema.sql`). Cùng email đăng nhập ở cả hai nơi. Desktop tự giải quyết xung đột cùng trường theo thời gian sửa mới hơn (web hỏi bạn); file âm thanh/ảnh của desktop chỉ ở máy.


## Phân quyền: người dùng (user) và quản trị viên (admin)
**Bắt buộc:** chạy lại TOÀN BỘ `schema.sql` mới trong Supabase SQL Editor (bản 6, an toàn, không mất dữ liệu; chạy lại nhiều lần cũng được). Tài khoản có sẵn tự thành "user".

**Cấp quyền admin đầu tiên** (làm 1 lần trong SQL Editor, thay email của bạn):
```sql
update public.profiles set role = 'admin'
where user_id = (select id from auth.users where email = 'ban@example.com');
```
Sau đó đăng nhập lại → tab **Khác** có mục **Quản trị**. Từ đó cấp/hạ quyền admin ngay trong app.

| | Người dùng | Admin |
|---|---|---|
| Thẻ, bộ thẻ, ôn tập của mình | ✔ | ✔ |
| Thấy dữ liệu của người khác | ✘ | ✘ (chỉ thấy email, số thẻ/bộ, lần vào cuối, số liệu tổng) |
| Thêm "Bộ thẻ mẫu" vào thẻ của mình | ✔ | ✔ |
| Xem danh sách tài khoản, khóa/mở khóa, đổi vai trò, xóa tài khoản | ✘ | ✔ |
| Đăng / ẩn / xóa bộ thẻ mẫu dùng chung | ✘ | ✔ |
| Tự xóa tài khoản của mình | ✔ | ✔ (trừ khi là admin duy nhất) |

- Quyền được kiểm tra ở **máy chủ** (RLS + hàm security definer): người dùng không thể tự nâng quyền dù sửa mã trên trình duyệt.
- Tài khoản bị khóa: đăng nhập được nhưng mọi truy vấn dữ liệu bị từ chối; app hiện thông báo bị khóa.
- Admin không tự khóa / hạ quyền / xóa chính mình; không thể xóa admin cuối cùng.
- Bản desktop không có màn quản trị (dùng web để quản trị); đồng bộ desktop vẫn hoạt động bình thường với tài khoản user.

### Khi tài khoản bị khóa
- `log_study` từ chối rõ ràng khi tài khoản bị khóa (mã 42501) và app GIỮ hàng đợi lượt ôn, mở khóa xong tự gửi lại (không mất dữ liệu). **Chạy lại `schema.sql` một lần nữa.**


## Cho người dùng tự đăng ký (cấu hình)
**1. Nhúng sẵn cấu hình (để người dùng khỏi nhập URL/khóa Supabase)** — sửa file `js/config.js`:
```js
window.JP_CONFIG = { url: 'https://xxxx.supabase.co', key: 'eyJ… hoặc sb_publishable_…' };
```
Lấy ở Supabase → Project Settings → API (Project URL + anon/publishable key). **Không** dán khóa `service_role`. Khi đó app đi thẳng vào màn đăng nhập và ẩn mục "Đổi máy chủ". Để trống (mặc định) = app hỏi URL + khóa **một lần** ở lần dùng đầu tiên trên mỗi thiết bị (có kiểm tra kết nối), lưu trong trình duyệt; sau này sửa ở **Khác → Máy chủ**. *Khi cập nhật bằng bản zip mới nhớ giữ lại file `js/config.js` đã điền.*

**2. Cấu hình bắt buộc để "Quên mật khẩu" và email xác nhận hoạt động** — Supabase → Authentication → URL Configuration:
- **Site URL**: địa chỉ Vercel của bạn (vd `https://ten-app.vercel.app`).
- **Redirect URLs**: thêm đúng địa chỉ đó (và bản có dấu `/` cuối nếu có).
Nếu không, liên kết trong email sẽ trỏ sai chỗ.

**3. Email gửi đi** — Supabase mặc định chỉ gửi vài email mỗi giờ (đủ để thử, KHÔNG đủ cho nhiều người). Khi mở rộng: Authentication → SMTP Settings → dùng dịch vụ SMTP riêng (Resend, Brevo, …). Có thể tạm tắt "Confirm email" (Authentication → Sign In / Providers → Email) nếu muốn người dùng vào ngay không cần xác nhận — đổi lại dễ bị tài khoản rác.

**Tính năng mới**
- Quên mật khẩu (gửi liên kết → đặt mật khẩu mới), Đổi mật khẩu trong tab Khác.
- Liên kết xác nhận đăng ký tự đăng nhập; liên kết hết hạn báo tiếng Việt.
- Đăng ký / đặt mật khẩu mới yêu cầu từ 8 ký tự; đăng nhập vẫn chấp nhận mật khẩu cũ 6 ký tự.
- Thông báo lỗi đăng nhập/đăng ký bằng tiếng Việt (sai mật khẩu, email đã đăng ký, thao tác quá nhanh, chưa xác nhận email…).


## Gõ tiếng Nhật trong ô nhập (Ctrl+`)
Bấm **Ctrl+`** (hoặc nút nhỏ あ/ア/A hiện cạnh ô đang gõ, hoặc Khác → "Gõ tiếng Nhật") để đổi vòng: Tắt → あ hiragana → ア katakana → Tắt. Khi bật, gõ romaji sẽ ra kana ngay trong ô: `taberu` → たべる, `kyou` → きょう, `gakkou` → がっこう, `kohi-` → こひー, `nn` hoặc `n'` → ん. Chữ ん gõ bằng **hai lần `n`** (`nn`), ví dụ `shinnbunn` → しんぶん; một chữ `n` đứng trước phụ âm vẫn tự thành ん (`kanta` → かんた).
Chỉ chuyển ra **kana**, không đổi thành kanji (muốn kanji hãy dùng bàn phím tiếng Nhật của hệ điều hành). Không áp dụng cho ô email, mật khẩu, URL, khóa. Mặc định luôn Tắt khi mở app.


## Phím tắt trên máy tính
Bấm **?** (khi không đang gõ) để xem bảng phím tắt đầy đủ, hoặc Khác → "Phím tắt".
`1`–`5` chuyển tab · `/` tìm thẻ · `n` thêm thẻ · `r` ôn thẻ đến hạn · `t` đổi giao diện · `Esc` đóng / xóa ô tìm · `Ctrl+Enter` lưu form đang mở · `Ctrl+`` bật/tắt gõ tiếng Nhật. Khi ôn tập: `Space/Enter` lật thẻ, `←`/`→` hoặc `1`/`2` chấm chưa nhớ/đã nhớ, `1`–`4` chọn đáp án Quiz.
Phím đơn chỉ hoạt động khi bạn không đang gõ trong ô nhập và không có hộp thoại mở. Trên điện thoại không ảnh hưởng gì.


## Chạy test

```
npm install
npx playwright install chromium   # lần đầu
npm test            # unit test (logic SRS, kana, IME, lọc thẻ, chấm nét luyện viết...)
npm run test:e2e    # test giao diện (Playwright, Supabase giả lập trong bộ nhớ)
npm run test:all    # cả hai
```

- Nếu máy đã có Chromium: `PW_CHROMIUM=/đường/dẫn/chromium npm run test:e2e`.
- `tests/fixtures/parity.json` sinh từ bản desktop Python để đảm bảo web và desktop tính SRS giống nhau.
- Test E2E không gọi Supabase/Jisho thật. `tests/sql/` có kịch bản kiểm tra các hàm Cộng đồng trên Postgres thật (chạy trên Linux có PostgreSQL 16 cài sẵn: `sh tests/sql/run.sh`, đọc kết quả bằng mắt); không nằm trong CI.
- GitHub Actions (`.github/workflows/web-tests.yml`) chạy `npm run test:all` mỗi lần push.
