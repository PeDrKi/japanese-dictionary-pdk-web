# Lịch sử phiên bản

Bản mới nhất ở trên cùng. README chỉ nêu phiên bản mới nhất; mọi bản trước nằm ở file này.

## Từ v3.55 trở đi

- v3.96: Bấm giờ nhận diện chữ cái (js/kana.js, kiểu `.kn-tm`, `.kn-tmbar`). Tab Luyện (chọn romaji, chọn chữ, gõ romaji) có đồng hồ từng câu và chọn giới hạn Không / 3 / 5 / 10 giây mỗi chữ: thanh đếm ngược chuyển đỏ khi còn dưới 30%, hết giờ tính là sai, hiện đáp án đúng rồi tự sang câu sau. Chỉ câu đúng ghi tốc độ (localStorage `jpdic-kana-v1`, khóa `tm` = { chữ: [số lần, tổng ms, nhanh nhất ms] }; câu quá 30 giây coi như bỏ dở): kết quả phiên hiện tốc độ trung bình + 3 chữ chậm nhất, chi tiết chữ ở tab Bảng hiện trung bình / nhanh nhất / số lần; Xóa tiến độ cũng xóa thời gian; dữ liệu thời gian hỏng và giới hạn lạ bị loại. Không đổi schema (vẫn 23). Test e2e kana.spec.mjs lên 44 kiểm tra (đồng hồ, ghi thời gian, hết giờ, nhớ giới hạn, dữ liệu hỏng). sw.js jpdic-v3.96.
- v3.95: Học bảng chữ cái (Khác → Học bảng chữ cái; thêm `js/kana.js`, kiểu CSS `.kn-*`). Bảng 208 chữ (hiragana + katakana: cơ bản 46, đục + bán đục 25, ghép 33). Tab Bảng: chạm chữ xem cách đọc / chữ tương ứng ở bảng kia, Ẩn romaji, tô màu theo mức nhớ (chưa học / đang học / hay nhầm = từng sai và chưa đúng liền 2 lần / đã nhớ = đúng liền ≥ 3 lần). Tab Học: thẻ lật theo hàng (sai thì xếp lại sau 3 thẻ), nút ôn chữ đang học + hay nhầm, xong hàng nối sang trắc nghiệm hàng. Tab Luyện: chọn loại chữ, phạm vi, kiểu (chữ → chọn romaji, romaji → chọn chữ — bỏ ぢ づ vì trùng cách đọc với じ ず, chữ → gõ romaji nhận cả si / tu / hu / o…), số câu. Tab Viết: tập viết nét theo hàng bằng khung của Luyện viết (mọi chữ đều nằm trong `WR_KANA`; thiếu dữ liệu nét thì báo và cho bỏ qua). Tiến độ + lựa chọn chỉ ở localStorage (khóa `jpdic-kana-v1`, dữ liệu hỏng / chữ lạ bị loại, trình duyệt chặn lưu vẫn học được), không đồng bộ, schema vẫn 23. Test e2e `kana.spec.mjs` (36 kiểm tra: dữ liệu, bảng, học, luyện 3 kiểu, viết, lưu / tải lại, xóa tiến độ, điện thoại 390px, dữ liệu hỏng). sw.js jpdic-v3.95.
- v3.94: Tab Cộng đồng có tìm kiếm, sắp xếp và phân trang. Ô tìm (tên đề / người đăng / mô tả, không phân biệt hoa thường, chờ 0,35 giây sau khi dừng gõ, chỉ vẽ lại danh sách nên không mất con trỏ / bộ gõ); sắp xếp Mới nhất / Cũ nhất / Tên A–Z / Nhiều câu nhất; lọc mức độ — tất cả chạy ở máy chủ (`ilike` + `order` + `range`), mỗi lần 20 đề (lấy 21 hàng để biết còn trang sau), nút Tải thêm nối tiếp, loại trùng; kết quả của lần tìm cũ bị bỏ nếu đổi từ khóa giữa chừng; ký tự đặc biệt trong từ khóa (, ( ) % _ * …) được làm sạch. Tab không còn hiện số đề (không biết tổng). Không đổi schema (vẫn 23). Fake Supabase hỗ trợ `.is()` và `.or(...ilike...)`; tests/e2e/examcommunity.spec.mjs thêm phiên `cx-search` (45 đề: phân trang 20/40/45, tìm, debounce chỉ 1 lần gọi, giữ con trỏ, ký tự đặc biệt, sắp xếp, lọc mức); sw.js → jpdic-v3.94.
- v3.93.1: sửa bố cục hộp Tải ứng dụng Windows — hai nút tải (bộ cài, bản mang đi) bị chồng lên nhau và tràn ngang trên điện thoại vì thẻ <a> không nhận chiều rộng; nay mỗi nút chiếm cả hàng, tên file + dung lượng xuống dòng nhỏ bên dưới. Thêm kiểm tra 390px vào tests/e2e/desktopdl.spec.mjs (13 kiểm tra); sw.js → jpdic-v3.93.1.
- v3.93: Khác → Tải ứng dụng Windows. Thêm js/desktopdl.js: hộp thoại hỏi GitHub Releases mới nhất của repo desktop PeDrKi/japanese-dictionary-pdk (DESKTOP.repo), chọn đúng file bộ cài (*Setup*.exe), bản mang đi (*portable*.zip) và SHA256SUMS.txt (chỉ nhận link https từ GitHub, bỏ qua file lạ), hiện phiên bản, ngày, dung lượng, hướng dẫn cài (SmartScreen, đăng nhập Đồng bộ cùng tài khoản, vị trí dữ liệu). Kết quả được nhớ 10 phút để không vượt giới hạn 60 lượt/giờ của API GitHub; chưa có bản phát hành / lỗi mạng → thông báo + Thử lại + link trang Releases; điện thoại → nhắc dùng chính trang web. Không đổi schema (vẫn 23). Thêm tests/e2e/desktopdl.spec.mjs (12 kiểm tra: có bản, điện thoại, 404, release thiếu file, lỗi + thử lại); sw.js → jpdic-v3.93, thêm desktopdl.js vào SHELL; index.html nạp js/desktopdl.js.
- v3.92: Phòng thi thử — đăng đề lên cộng đồng (schema 23). Nút 🌐 ở mỗi đề đăng / cập nhật / gỡ; tab Cộng đồng liệt kê đề đã đăng (lọc theo mức, hiện người đăng, số câu, giờ), người khác CHỈ XEM VÀ THI (không có nút sao chép), đáp án đúng + giải thích hiện sau khi nộp. Bản đăng là bản chụp lúc đăng (sửa/xóa đề gốc không đổi bản đã đăng; đăng lại để cập nhật); tối đa 30 đề/người; tên hiển thị tự nhớ (trống = phần đầu email). Kết quả người thi vào Lịch sử riêng của họ, người đăng không nhận gì. ⚑ Báo cáo: đủ 3 người báo thì tự ẩn; quản trị viên (chỉ web) xem số báo cáo + lý do, ẩn / hiện lại / gỡ. Đề ẩn chỉ chủ đề và quản trị thấy. Cần chạy lại TOÀN BỘ `schema.sql` (bản 23: bảng `community_exams` + `community_exam_reports` có RLS, ghi trực tiếp bị chặn, 5 hàm security definer `publish_community_exam`, `unpublish_community_exam`, `report_community_exam`, `admin_set_community_exam`, `admin_community_exam_reports`). Danh sách không tải cột câu hỏi, chỉ tải đủ khi bấm Thi. Desktop: tab Cộng đồng, hộp Đăng lên cộng đồng, báo cáo, gỡ (không có giao diện quản trị). Thêm `js/examcommunity.js`, `tests/e2e/examcommunity.spec.mjs`; mở rộng `tests/sql/exams.sql` (172 kiểm tra) và fake Supabase; `sw.js` → jpdic-v3.92.
- v3.91: Phòng thi thử — nhãn, nhập file, chia sẻ bằng link (schema 22). (1) Nhãn: câu trong Ngân hàng có nhiều nhãn (≤ 10 nhãn, mỗi nhãn 1–30 ký tự, không trùng không phân biệt hoa thường); lọc theo nhãn ở Ngân hàng / chọn câu / bốc ngẫu nhiên / thi ngẫu nhiên; Gắn nhãn hàng loạt (thêm + gỡ). Nhãn chỉ nằm ở câu ngân hàng, câu trong đề không mang nhãn. (2) Nhập từ file .xlsx / .csv với file mẫu tải về (`templates/`): cột Đề thi | Câu hỏi | A–D | Đáp án đúng | Giải thích | Mức độ | Nhãn, nhận tên cột không phân biệt hoa thường/dấu, đáp án dạng B / A,C / 1,3, csv tự nhận dấu , ; Tab và BOM; đọc .xlsx bằng DecompressionStream (không thêm thư viện); xem trước, lỗi theo dòng, bỏ câu trùng, hai chế độ (vào ngân hàng / tạo đề gom theo cột Đề thi, tùy chọn lưu thêm vào ngân hàng); giới hạn 5 MB, 5000 dòng. (3) Chia sẻ đề: nút 🔗 tạo link `?thi=<mã 24 hex>` công khai, ai mở cũng làm được không cần tài khoản (trang riêng, kết quả người lạ không lưu); link hiển thị nội dung hiện tại, mỗi đề 1 link, thu hồi = xóa link (tạo lại ra mã mới); người đã đăng nhập lưu kết quả vào Lịch sử và có thể 'Lưu bản sao đề'. Người lạ chỉ gọi được đúng một hàm `get_shared_exam` (không đọc bảng nào). Cần chạy lại TOÀN BỘ `schema.sql` (bản 22: cột `exam_bank.tags` + ràng buộc `exam_tags_ok`, bảng `exam_shares` có RLS, hàm `share_exam`, `get_shared_exam`, `import_shared_exam`). Desktop: cùng tính năng (nhập file bằng zipfile + xml, nhận đề từ link/mã). Thêm `js/eximport.js`, `js/examshare.js`, `templates/`, `tests/unit/eximport.test.mjs`, `tests/e2e/examshare.spec.mjs`; mở rộng `tests/sql/exams.sql` (121 kiểm tra); `sw.js` → jpdic-v3.91.
- v3.90: Phòng thi thử — mức độ + ngân hàng câu hỏi. Mỗi câu và mỗi đề có mức Dễ / Trung bình / Khó / Rất khó (hoặc chưa gán); mức của đề tự tính từ các câu (trung bình, làm tròn lên) hoặc chọn tay. Tab Ngân hàng (kho dùng chung, tối đa 2000 câu): thêm nhiều câu một lượt, sửa, xóa, lọc theo mức, chọn nhiều câu để Tạo đề hoặc Xóa; "Lưu vào ngân hàng" từ đề (bỏ qua câu trùng). Soạn đề: Thêm từ ngân hàng (tìm kiếm, lọc mức, đánh dấu câu đã có) và Bốc ngẫu nhiên theo mức (không bốc trùng câu đã có). Khi thi: chọn chỉ làm một hoặc vài mức; huy hiệu mức trên câu hỏi; kết quả + lịch sử có thống kê đúng/tổng theo mức; Thi ngẫu nhiên từ ngân hàng (chọn số câu mỗi mức + thời gian, lưu lịch sử, không gắn đề nào). Câu được SAO CHÉP vào đề, sửa ngân hàng sau đó không làm đổi đề đã soạn. Cần chạy lại TOÀN BỘ `schema.sql` (bản 21: cột `difficulty` ở `exams` + `exam_questions`, bảng `exam_bank` có RLS và giới hạn, `save_exam` nhận mức độ). Bài thi cũ giữ nguyên (không có thống kê mức). Thêm `js/exambank.js`, `tests/e2e/exambank.spec.mjs`; mở rộng `tests/sql/exams.sql` (75 kiểm tra), `tests/unit/exam.test.mjs`; `sw.js` → jpdic-v3.90.
- v3.89: Phòng thi thử (Khác → Phòng thi thử): soạn đề trắc nghiệm của riêng bạn (mỗi câu 2–4 lựa chọn, 1–2 đáp án đúng, chấm đủ-và-đúng, không cộng điểm một phần) rồi thi thử. Tùy chọn mỗi đề: đồng hồ đếm ngược 1–300 phút (để trống = không giới hạn, hết giờ tự nộp), hiện “Chọn 1 / Chọn 2”, trộn câu, trộn lựa chọn, giải thích từng câu (hiện sau khi nộp). Làm bài quay lại sửa đáp án được, bảng số câu, đúng/sai chỉ hiện khi nộp; bài làm dở được giữ lại để tiếp tục (kể cả khi đóng app; quá giờ thì tự nộp khi mở lại). Kết quả lưu từng câu đã chọn vào Lịch sử (xem lại, lọc câu sai, xóa); xóa đề vẫn giữ lịch sử. Giới hạn: 50 đề/tài khoản, 200 câu/đề, 500 bài thi/tài khoản. Cần chạy lại TOÀN BỘ `schema.sql` (bản 20: bảng `exams`, `exam_questions`, `exam_attempts`, hàm `save_exam` lưu đề nguyên khối). Chưa có: tạo câu hỏi từ thẻ từ vựng, chia sẻ đề, đưa đề vào file sao lưu JSON. Thêm `js/exam.js`, `tests/unit/exam.test.mjs`, `tests/e2e/exam.spec.mjs`, `tests/sql/exams.sql`; `sw.js` → jpdic-v3.89.
- v3.88: Xoay ngang trên điện thoại và máy tính bảng. Điện thoại nằm ngang (màn hình thấp): thanh tab dưới thu gọn, Luyện viết / Flashcard / Quiz / Luyện gõ chia hai cột (thẻ hoặc khung viết bên trái, đáp án và nút bên phải) nên không phải cuộn khi đang làm bài; Ghép thẻ vừa 5 hàng; thanh bên 9 mục vừa màn hình ≥ 900px nằm ngang; chừa lề an toàn cho tai thỏ (`safe-area-inset-left/right`). Máy tính bảng: khung viết to hơn (tối đa 520px, vẫn vừa chiều cao). Điện thoại dọc không đổi. Thêm test `landscape.spec.mjs`. Không đổi schema.
- v3.87: Cài PWA không còn khóa màn hình dọc (`orientation: any`) nên luyện viết xoay ngang được trên máy tính bảng. Thêm header bảo mật cho mọi trang (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`) trong `vercel.json`. Luyện viết: chạm ngắn được tính là dấu chấm khi chữ có nét ngắn (vd. 犬, dấu ゛ của が); sau khi chấm, hoàn tác/viết lại có nhắc "kết quả đã được tính" (lượt ôn chỉ ghi theo lần chấm đầu). Không đổi schema.
- v3.86: Dấu ✍ cạnh thẻ có thể luyện viết + bộ lọc "✍ Luyện viết được" (Thư viện → Bộ lọc). "Viết được" nay tính chính xác theo dữ liệu nét thật (kanji trong `kanji_strokes.txt`, kana có file KanjiVG) thay vì theo phạm vi ký tự. Vá khung viết: bỏ qua con trỏ thứ hai (lòng bàn tay), `getCoalescedEvents` rỗng, lỗi khi tải nét một chữ, bố cục độ khó trên màn hình nhỏ, giảm giật khi vẽ. Không đổi schema.
- v3.85: Luyện viết (kiểu ôn thứ 5): viết chữ bằng chuột / ngón tay / bút, chấm từng nét theo thứ tự, hướng và hình của KanjiVG; 3 độ khó Dễ / Trung bình / Khó và 3 mức chính xác; thẻ nhiều chữ viết lần lượt từng chữ; kết quả ghi vào SRS. Không đổi schema.
- v3.84: Hộp thoại thứ tự nét có chọn tốc độ phát 0.5× / 1× / 1.5× / 2× (đổi tốc độ thì viết lại từ đầu; lựa chọn được ghi nhớ).
- v3.83: Số nét lấy từ KanjiVG thay vì nhập tay: thêm thẻ kanji (1 chữ) thì ô Số nét tự điền (ô đã sửa tay thì giữ nguyên); chi tiết thẻ hiện số nét cho cả thẻ cũ chưa nhập, từ ghép nhiều kanji hiện từng chữ kiểu "4 - 5" (không cộng tổng, kana không tính, chữ ngoài KanjiVG để trống / "?" trong từ ghép). Bảng số nét `data/kanji_strokes.txt` (~20 KB, 6.614 kanji) tạo cùng `tools/build-kanjivg.mjs`.
- v3.82: Thứ tự nét hiển thị kiểu Mazii: mỗi nét một màu (bảng 7 màu xoay vòng, ô màu đen đổi thành màu chữ để rõ trên nền tối), số thứ tự nét cùng màu và hiện sẵn, nét dày 3, nút ↻ viết lại ở góc hình. Hai ô "Số thứ tự nét" / "Tô màu từng nét" được ghi nhớ. dmak dùng bản chưa nén `vendor/dmak.js` có vá nhỏ (đánh dấu `jpdic:`): tùy chọn `stroke.colors`, và sửa `assign()` làm mất tùy chọn dạng mảng.
- v3.81: Thứ tự nét kanji (dmak + KanjiVG, không cần chạy lại schema.sql): chi tiết thẻ kanji có nút "筆 Thứ tự nét" (phát / dừng, từng nét tới/lui, về đầu, hiện số thứ tự nét). Nét của mọi thẻ kanji trong tài khoản tự tải về máy ở nền (thêm/nhập thẻ mới cũng tự tải); Khác → "Tải toàn bộ nét cho thẻ" lọc thẻ đã có nét và chỉ tải các thẻ còn thiếu. Dữ liệu lưu trong kho riêng `jpdic-kanjivg-v1` của trình duyệt (cập nhật app không làm mất), xem được khi không có mạng. Dữ liệu ở `data/kanjivg/` (6.798 file, ~11 MB, tạo lại bằng `node tools/build-kanjivg.mjs <kanjivg/kanji>`).
- v3.80: Danh mục cho ngữ pháp (schema 19): tab Ngữ pháp có chip danh mục (⚙ quản lý: tạo/sửa/xóa, chọn biểu tượng), chọn danh mục trong form mẫu câu, danh sách chia nhóm theo danh mục, lọc "Chưa phân loại", ôn ngữ pháp lọc theo danh mục, có trong sao lưu/khôi phục. Xóa danh mục không xóa mẫu. Desktop chưa có giao diện ngữ pháp nên không đổi (vẫn đồng bộ bình thường).
- v3.79: Đóng góp cho bộ công khai (schema 18): ở Cộng đồng bấm "Xem" để xem thẻ trong bộ của người khác, "+ Đề xuất thêm thẻ" hoặc ✎ đề xuất sửa; chủ bộ thấy "Duyệt (n)" và Chấp nhận/Từ chối. Chấp nhận cập nhật cả bộ công khai lẫn bộ thẻ gốc của chủ bộ (nên đăng lại không làm mất đóng góp). Không ai sửa trực tiếp bộ người khác. Giới hạn: 10 đề xuất chờ/người/bộ, 50 tổng/người, 200 chờ/bộ. Có kịch bản chạy thật trên Postgres: sh tests/sql/run.sh.
- v3.78: Rà soát ôn ngữ pháp: lựa chọn nhiễu không còn hợp lý ngang đáp án (〜て vs 〜てから; mẫu khác cũng có trong câu), từ toàn kana ngắn (から, ここ) không còn khớp mọi câu.
- v3.77: Ôn ngữ pháp (nút "🎯 Ôn" ở tab Ngữ pháp, hoặc "📘 Ôn ngữ pháp" ở tab Ôn tập): lật thẻ, mẫu↔nghĩa, điền chỗ trống (câu ví dụ bị che mẫu), ghép thẻ ↔ mẫu (từ trong thẻ của bạn nằm trong câu ví dụ — chọn mẫu đúng). Xem một mẫu sẽ hiện các thẻ từ xuất hiện trong ví dụ. Chưa có lịch ôn SRS cho ngữ pháp.
- v3.76: Đăng cả danh mục bộ thẻ lên cộng đồng (nút 🌐 trong Khác → Danh mục bộ thẻ); bộ cộng đồng mang nhãn danh mục, người khác bấm "Cả danh mục" để thêm tất cả bộ và tự tạo lại danh mục cùng tên (cần chạy lại schema.sql).
- v3.75: Thanh bên (màn hình rộng): Bộ thủ và Kho chuyển vào Khác; thêm mục 🌐 Cộng đồng (mở thẳng tab Cộng đồng).
- v3.74: Chế độ cộng đồng (schema 17): trong form sửa bộ thẻ có nút "🌐 Đăng lên cộng đồng" (chỉ đăng chữ, cách đọc, nghĩa, ví dụ — không ghi chú/nguồn/tiến độ/thẻ kho riêng; tối đa 2000 thẻ/bộ, 30 bộ/người; đăng lại để cập nhật). Người dùng đăng nhập xem ở Khác → "Bộ thẻ mẫu & cộng đồng" (tab Cộng đồng), Thêm = nhập bản sao, ⚑ báo cáo (≥3 báo cáo tự ẩn), chủ bộ/quản trị gỡ được. Đăng riêng thẻ: bật chế độ chọn thẻ → nút "🌐 Đăng" tạo một bộ cộng đồng mới từ các thẻ đã chọn.
- v3.73: Thẻ động từ mặc định CHỈ ở tab Thẻ. Chi tiết thẻ động từ có nút "活 Chuyển sang Chia động từ" (kiểm tra nhóm rồi thêm + điền thể); cũng có "Lấy từ thẻ" / chọn nhiều thẻ. Ô tích "Tự thêm thẻ động từ mới khi lưu" ở màn Chia động từ (mặc định TẮT) nếu muốn tự động.
- v3.71: Nhóm từ riêng — nhóm có sẵn (Họ, Tên, Địa danh, Tổ chức) cũng xóa được (thẻ thành thẻ thường); nhóm đã xóa hiện ở cuối danh sách để khôi phục. Schema 16 có thêm cột card_groups.hidden — chạy lại schema.sql.
- v3.70: Sửa test e2e "ime" hay lỗi ngẫu nhiên trên CI (đợi form xong autofocus rồi mới gõ). Không đổi chức năng.
- v3.69: Bộ lọc theo Nguồn — Thư viện → Bộ lọc → Nguồn (chọn từ danh sách nguồn đang có, kèm số thẻ, có mục "Chưa có nguồn") và trong Tùy chỉnh bài ôn ở tab Ôn tập.
- v3.68: Kiểu chữ gõ thống nhất toàn web: mặc định Abc (không đổi); Ctrl+~ (phím dưới Esc) hoặc nút nhỏ cạnh ô đang gõ đổi Abc → あ → ア ở MỌI ô nhập. Các ô kana (Cách đọc / Âm On / Âm Kun / ô gõ ở Ôn tập) theo kiểu chữ chung này thay vì tự đổi riêng; màn Ôn Gõ có 3 nút Hiragana / Katakana / Abc đồng bộ với phím tắt.
- v3.67: Ôn Gõ (cách đọc / âm On / âm Kun): thêm nút chọn kiểu chữ gõ vào — あ Hiragana (mặc định) / ア Katakana / Abc không đổi (dùng bàn phím tiếng Nhật riêng); nhớ lựa chọn.
- v3.66 (schema 16): Nhóm từ riêng tự tạo — Khác → Nhóm từ riêng: tạo/sửa/xóa nhóm, chọn màu, đặt tối đa 6 trường riêng (vd. Họ: kanji, nguồn gốc); 4 nhóm có sẵn đổi được tên/màu. Mỗi nhóm có nút Xem (lọc ở tab Thẻ) và ＋ Thẻ (mở form thẻ đã chọn sẵn nhóm). Giá trị trường riêng lưu ở cards.extra, hiện ở chi tiết thẻ. Chưa làm: CSV và sao lưu chưa gồm bảng nhóm.
- v3.65: Ôn tập Gõ: âm On và âm Kun đều nhận cả hiragana lẫn katakana (gõ romaji chữ thường → ひらがな, CHỮ HOA → カタカナ; ô cố định theo loại cũ đã bỏ).
- v3.64: Ôn tập (Gõ): kanji có nhiều âm on/kun chỉ hỏi 1 lần, gõ bất kỳ âm nào cũng đúng (hiragana/katakana đều được), sau đó hiện các âm còn lại; bỏ kiểu (1/3), (2/3), (3/3) và ô "tách riêng từng âm".
- v3.63: Làm bộ test giao diện bền hơn trên máy chậm (CI GitHub): mỗi bài chạy lại 1 lần nếu lỗi, thay thời gian chờ cố định bằng chờ điều kiện. Không đổi chức năng. Sửa thêm các bài kiểm tra con trỏ (focus) tự nhảy sau khi mở form.
- v3.62: Gõ romaji trên điện thoại tự đổi sang kana ở Cách đọc (chữ thường = ひらがな, CHỮ HOA = カタカナ), Âm Kun (ひらがな), Âm On (カタカナ) và ô nhập của chế độ Gõ (Kana / Kun / On); bỏ dòng ví dụ ở mục Nghĩa / từ loại khác.
- v3.61 (schema 15): thẻ tên riêng (Họ / Tên / Địa danh / Tổ chức-khác: nhãn màu, viền, bộ lọc ở Thư viện và Ôn tập) và một từ nhiều nghĩa / từ loại (cột senses). CẦN chạy lại schema.sql (v15); chưa chạy thì app vẫn dùng bình thường, chỉ ẩn hai tính năng mới.
- v3.60: Sắp xếp tên bộ thẻ/kho theo số (Lession_2 trước Lession_10).
- v3.59: Ghép kanji cho phép gõ thêm chữ chưa có thẻ trong thư viện.
- v3.58: Ghép kanji: thẻ kanji hiện mục "Từ ghép" (các từ đã có chứa chữ đó); Khác → Ghép kanji để chọn kanji theo thứ tự, gợi ý Hán Việt / cách đọc từ thẻ kanji đã có rồi tạo thẻ từ vựng mới (không cần chạy lại schema).
- v3.57: Giảm icon mặc định: bảng chọn icon gọn (4 nhóm ~30 icon); bộ thẻ/danh mục/kho mới không tự gán icon (danh sách bộ thẻ hiện chữ cái đầu); bỏ emoji trang trí trong nhãn nút/menu. Icon đã đặt trước đó giữ nguyên, không cần chạy lại schema.
- v3.56: Luyện gõ nghĩa: nghĩa có nhiều vế ngăn bởi , ; / chỉ cần nhập 1 vế (vd. "Tháng / Mặt trăng"). Sửa trùng id form gõ với form bản dịch (gây lỗi JS khi bấm Enter).
- v3.55: Ghép thẻ hiển thị bảng 2 cột × 5 hàng cố định.

## Từ v3.54 trở xuống (nhóm theo đợt phát hành, bản mới ở trên)

## v3.54 — Ghép thẻ (kiểu ôn thứ 4)
- Ôn tập → "Ghép thẻ": nối chữ với nghĩa / Hán Việt / Âm Kun / Âm On / Romaji, hoặc Hán Việt với Âm Kun / On / Romaji. Chọn kiểu cặp và số cặp (5–25) trước khi bắt đầu; mỗi lượt 5 cặp, nối đúng thì biến mất.
- Tính vào tiến độ như ôn thường: ghép đúng ngay lần đầu = đúng; nối nhầm = cả hai thẻ bị ghi sai (mỗi thẻ tối đa 1 lần/phiên).
- Chỉ lấy thẻ có đủ dữ liệu cả hai vế; trong một lượt không có hai thẻ trùng vế (tránh đáp án mơ hồ). Không có nút "cất vào kho" trong màn ghép.

## v3.51 — Chuyển CẢ BỘ THẺ vào kho (cần chạy lại schema.sql bản 14)
- Form sửa bộ thẻ (⋯) → "📦 Chuyển cả bộ thẻ này vào kho": bộ thẻ biến khỏi tab Bộ thẻ / danh mục, nằm trong tab Kho cùng các thẻ của nó (thẻ cũng bị ẩn như thẻ cất lẻ).
- Trong Kho: mục bộ thẻ có "Đưa ra" (bộ + thẻ trở lại như cũ) và "Chuyển kho". Xóa kho đưa cả bộ thẻ và thẻ ra.
- Sao lưu/khôi phục có kèm kho của bộ thẻ. (Thay cho nút "cất các thẻ của bộ" ở v3.50.)
- v3.52: Âm Kun hiển thị trước Âm On (chi tiết thẻ, form, danh sách, ôn tập).
- v3.53: sửa thanh "N thẻ phù hợp / Bắt đầu ôn" trên điện thoại bị lơ lửng cách thanh tab ~92px (nay nằm sát thanh tab).

## v3.48 — Kho thẻ (cần chạy lại schema.sql bản 13)
- Tab 蔵 Kho: nhiều kho có tên; thẻ trong kho bị ẩn khỏi mọi nơi (danh sách, tìm kiếm, bộ thẻ, ôn tập, thống kê), giữ nguyên bộ thẻ + tiến độ.
- Cất thẻ: nút "Cất vào kho" ở chi tiết thẻ; chọn nhiều thẻ → "📦 Kho"; nút 📦 trong màn ôn tập (luôn hỏi chọn kho, thẻ rời khỏi phiên).
- Trong Kho: tìm, chọn nhiều, đưa ra, chuyển kho; đổi tên / xóa kho (xóa kho = trả hết thẻ ra).
- Cảnh báo trùng (thẻ mới, import CSV, ghi từ vào thẻ) tính cả thẻ trong kho và nêu tên kho. Sao lưu/khôi phục có kèm kho.
- Schema cũ (chưa có bảng vaults): tính năng tự tắt, app vẫn chạy.
- v3.50: form sửa bộ thẻ có nút "📦 Cất cả bộ thẻ vào kho" (bộ thẻ vẫn còn, thẻ bị ẩn). v3.49: danh sách thẻ xếp cũ → mới.

## v3.47 — Hán Việt trong ôn tập
- Flashcard: mặt sau hiện thêm "Hán Việt" (nếu thẻ có). Quiz ("Âm Hán Việt") và Luyện gõ ("Hán Việt") đã có từ trước.

## v3.46 — Bản dịch chia đôi + dịch từng câu
- Thêm/Sửa bản dịch là một trang (không còn popup): màn rộng chia đôi — trái "Văn bản gốc" (原文, viền vàng), phải "Bản dịch" (VI, viền xanh); điện thoại xếp dọc.
- Chế độ "Dịch từng câu": mỗi câu tiếng Nhật (tách theo 。！？) có một ô dịch riêng. Lưu mỗi câu một dòng trong cột `vi`; câu chưa dịch lưu là "…". Không đổi schema.
- Ghép cặp tự động: số dòng dịch = số đoạn → đối chiếu theo đoạn; = số câu → đối chiếu theo câu.
- Trang đọc: gốc và dịch khác màu viền, phông, nền.

## v3.43–v3.45 — Giao diện thẻ
- v3.43: ô Từ loại không có mục con vẫn rộng bằng 1 ô.
- v3.44: lưới tập viết (đường chéo liền, đường giữa và ¼ nét đứt) sau chữ trên thẻ.
- v3.45: từ nhiều chữ → mỗi chữ một ô có lưới, trải ngang, tự thu nhỏ và xuống dòng khi dài.

## v3.42 — Từ loại 2 cấp
- Động từ → Chưa rõ nhóm / Nhóm 1 / Nhóm 2 / Nhóm 3; Tính từ → Đuôi い / Đuôi な.
- Áp dụng ở form thẻ, bộ lọc, cấu hình học và trang chi tiết (hiển thị "Động từ › Nhóm 1").
- Chọn cha (vd. Động từ) trong bộ lọc = lọc mọi con. Tính từ phải chọn đuôi い/な mới lưu từ loại.
- Không đổi schema, không cần chạy lại schema.sql.

## v3.41 — Công tắc bật/tắt hiệu ứng chuyển động
- **Khác → Cài đặt → Hiệu ứng chuyển động**: bấm để đổi vòng **Theo hệ thống → Tắt (tĩnh) → Bật**. "Tắt" làm toàn bộ app đứng yên (không còn hiệu ứng GSAP lẫn hoạt ảnh CSS), "Bật" luôn chạy hiệu ứng dù hệ điều hành đang xin giảm chuyển động, "Theo hệ thống" nghe theo cài đặt của máy (mặc định).
- Trang **Đăng nhập / Đăng ký** có liên kết nhỏ "Tắt hiệu ứng chuyển động" ngay dưới thẻ, để tắt được từ trước khi vào app (trang dựng lại tĩnh, giữ nguyên email đã gõ).
- Lựa chọn lưu trên từng thiết bị. Không cần chạy lại schema.sql.

## v3.40 — Hiệu ứng GSAP trong toàn app
Mã ở `js/fx.js`. Mọi hiệu ứng ngắn (≤ 0.5 giây), chỉ dùng transform/opacity, không chặn thao tác; chỉ chạy khi **đổi màn hình** chứ không chạy lại mỗi lần dữ liệu vẽ lại.
- **Chuyển tab / vào màn phụ**: các khối nội dung hiện lần lượt (vào màn phụ trượt từ phải, quay lại trượt từ trái); biểu tượng tab nảy nhẹ.
- **Hôm nay**: con dấu "cần ôn" đóng xuống, số thẻ đếm lên. **Thống kê**: 4 số đếm lên, biểu đồ cột mọc từ đáy, các thanh dài ra.
- **Hộp thoại**: nền mờ dần, hộp trượt lên (điện thoại) hoặc phóng nhẹ ra (máy tính); lúc đóng mờ đi êm. **Toast** nảy lên rồi mờ đi. **Thanh chọn nhiều thẻ** trượt lên; **huy hiệu số thẻ đến hạn** nảy khi đổi số; nút ＋ bật ra.
- **Ôn tập**: thẻ lật 3D khi bấm; thẻ kế tiếp bay vào từ phải (nhớ) hoặc từ trái (không nhớ); Quiz/Gõ: đúng thì thẻ nhấp nhẹ, sai thì thẻ rung; màn kết quả: điểm đếm lên.
- Bật "Giảm chuyển động" của hệ điều hành (hoặc không có GSAP) → tắt toàn bộ, app chạy như trước. Test giao diện mặc định chạy ở chế độ giảm chuyển động cho ổn định; `tests/e2e/fx.spec.mjs` bật hiệu ứng để kiểm tra không để lại style thừa, không trùng id, không lỗi JS.
- Không cần chạy lại schema.sql.

## v3.39 — Đổi chỗ hai nửa giữa Đăng nhập và Đăng ký
- Trang **Đăng nhập**: thẻ ở bên trái, sân khấu 日本語 ở bên phải. Trang **Đăng ký**: sân khấu bên trái, thẻ bên phải.
- Khi chuyển trang, hai nửa trượt qua nhau để đổi chỗ (thẻ vẫn lật nhẹ). Quên mật khẩu giữ bố cục của trang đăng nhập; trang "Kiểm tra email" giữ bố cục của trang đăng ký. Điện thoại xếp dọc nên không đổi chỗ.
- Không cần chạy lại schema.sql.

## v3.38 — Trang Đăng nhập / Đăng ký có hiệu ứng (GSAP)
- Bố cục hai nửa: bên trái là "sân khấu" 日本語 — các chữ hiện dần như mực loang, nét cọ vàng được vẽ ra, rồi con dấu đỏ 学 đóng xuống kèm gợn sóng; kana trôi chậm theo 3 lớp sâu và lệch nhẹ theo con trỏ chuột; các câu tục ngữ Nhật đổi dần bên dưới. Bên phải là thẻ đăng nhập. Điện thoại: sân khấu thu gọn ở trên, thẻ nằm đè lên.
- Chuyển giữa **Đăng nhập ⇄ Đăng ký ⇄ Quên mật khẩu**: thẻ lật như mặt sau của flashcard, con dấu nhấn lại; sân khấu giữ nguyên nên mượt. Địa chỉ vẫn riêng (`#/dang-ky`).
- Sai mật khẩu / nhập lỗi → thẻ rung nhẹ. Đăng nhập xong → thẻ bay lên rồi vào app. Đăng ký xong → dấu tick được vẽ ra ở trang "Kiểm tra email".
- Nút chính có vệt sáng khi rê chuột và hút nhẹ theo con trỏ; ô nhập sáng viền vàng khi chọn.
- Máy bật "Giảm chuyển động" (hoặc không tải được GSAP) → trang tĩnh, vẫn dùng bình thường.
- GSAP 3.12.5 đặt tại `vendor/gsap.min.js` (giấy phép chuẩn của GreenSock, dùng miễn phí). Mã hiệu ứng: `js/auth-fx.js`; kiểu dáng: cuối `styles.css`. Không cần chạy lại schema.sql.

## v3.37 — Đăng nhập và Đăng ký thành hai trang riêng
- **Đăng nhập** (trang chính) chỉ có email, mật khẩu, "Quên mật khẩu?" và liên kết **Đăng ký**. Không còn nút tạo tài khoản nằm chung trong form đăng nhập.
- **Đăng ký** là trang riêng (địa chỉ `#/dang-ky`): email, mật khẩu (từ 8 ký tự), nhập lại mật khẩu, nút Hiện/Ẩn. Hai mật khẩu phải giống nhau mới gửi đi. Nút Quay lại của trình duyệt và tải lại trang đều hoạt động đúng.
- Đăng ký xong mà cần xác nhận email → trang "Kiểm tra email của bạn" rồi nút **Đến trang đăng nhập** (email được điền sẵn). Nếu Supabase tắt xác nhận email thì vào app luôn.
- Email đã gõ được giữ khi chuyển qua lại giữa hai trang. Không cần chạy lại schema.sql.

## v3.36 — Đưa động từ từ tab Thẻ sang Chia động từ
- Tab Thẻ → **☑ Chọn** → tick các thẻ → nút **Chia ĐT**. Hiện danh sách các động từ tìm thấy kèm nhóm (1/2/3); đổi nhóm nếu app đoán sai (thể ます đổi theo), bỏ tick từ không muốn thêm, rồi bấm **Thêm vào bảng**. Các ô được tự điền theo cột đang có.
- Thẻ đã đặt "từ loại" Động từ nhóm 1/2/3 thì dùng đúng nhóm đó; thẻ chưa đặt thì app đoán từ cách đọc (có danh sách ngoại lệ như 帰る, 切る, 入る…). Thẻ không giống động từ bị bỏ qua; động từ đã có trong bảng hiện "đã có trong bảng".
- Không cần chạy lại schema.sql.

## v3.35 — Sắp xếp lại trang Khác
- Chia thành 4 nhóm có tiêu đề: **Học và tra cứu** (Thống kê, Chia động từ; điện thoại thêm Ngữ pháp, Bản dịch, Bộ thủ), **Thêm thẻ** (Nhập nhanh, Bộ thẻ mẫu, Nhập / xuất CSV, Nhập từ desktop), **Dữ liệu** (Sao lưu, Thùng rác, Tải lại, Quản trị), **Cài đặt** (Giao diện, Gõ tiếng Nhật, Phím tắt, Đổi mật khẩu, Máy chủ).
- Máy tính: 2 cột. Điện thoại: 1 cột. Dòng cài đặt gọn, hiện giá trị hiện tại bên phải (vd Giao diện: Theo hệ thống).
- Tài khoản và trạng thái đồng bộ lên đầu trang; Đăng xuất ở cuối.
- Không cần chạy lại schema.sql.

## v3.34 — Chọn cả câu / cả đoạn làm ví dụ ngữ pháp; thêm từ hàng loạt vào bộ thẻ
- **＋ Ví dụ ngữ pháp:** hộp chọn có thêm 3 lựa chọn **Phần đã chọn / Cả câu / Cả đoạn** (hiện ví dụ ngay khi đổi). Chỉ cần bôi đen một chữ bất kỳ rồi chọn "Cả câu" hoặc "Cả đoạn" — không cần kéo chọn dài trên điện thoại. Chọn cả đoạn thì kèm bản dịch của đoạn (khi bài ghép cặp).
- **＋ Thêm vào bộ thẻ…** (tab Từ vựng bên phải): liệt kê các từ trong cột từ vựng, tick những từ muốn thêm, chọn một hoặc nhiều bộ thẻ (mặc định bộ dùng gần nhất) rồi bấm **Thêm n thẻ**. Mỗi thẻ có sẵn nghĩa, câu ví dụ lấy từ bài, nguồn = tên bài. Từ đã có thẻ hoặc chưa có nghĩa thì bị khóa.
- Không cần chạy lại schema.sql (đã chạy bản 12 là đủ).

## v3.33 — Bản dịch chia hai bên (kiểu bài đọc có cột từ vựng)
- Trang đọc mặc định **Hai bên**: bên trái là bài tiếng Nhật, bên phải là bảng cố định có 2 tab **Từ vựng** và **Bản dịch**. Điện thoại thì xếp dọc.
- **Cột từ vựng:** mỗi dòng dạng `từ = nghĩa`. Các từ trong bài được **gạch chân đỏ**; bấm một dòng để sửa / xóa / **Lưu thành thẻ từ vựng**; nút **+ Thêm từ** để thêm.
- Bôi đen trong bài → nút mới **＋ Ghi vào từ vựng** (cạnh Thẻ từ vựng và Ví dụ ngữ pháp).
- Form bài có thêm ô **Từ vựng** (mỗi dòng một từ). Các chế độ cũ (Đối chiếu, Che bản dịch, Chỉ tiếng Nhật) vẫn còn.
- **Cần chạy lại toàn bộ `schema.sql`** (thêm cột `translations.glossary`, bản 12). Chưa chạy thì phần từ vựng báo lỗi rõ ràng, các phần khác vẫn dùng bình thường.

## v3.32 — Gọn thanh bên
- **Thống kê** và **Chia động từ** chuyển vào mục **Khác** (cả máy tính lẫn điện thoại). Thanh bên máy tính còn 8 mục: Hôm nay, Thư viện, Ôn tập, Bộ thẻ, Ngữ pháp, Bộ thủ, Bản dịch, Khác.
- Phím tắt giữ nguyên: **8** = Thống kê, **9** hoặc **v** = Chia động từ (tự mở qua Khác). Bấm ← để quay lại Khác.
- Không cần chạy lại schema.sql.

## v3.31 — Ghi lại từ mới khi đang đọc Bản dịch
- Ở trang đọc một bài trong **Bản dịch**, **bôi đen** một từ / cụm từ / câu tiếng Nhật → hiện thanh nhỏ với 2 nút:
  - **＋ Thẻ từ vựng:** mở form thêm thẻ đã điền sẵn chữ vừa bôi đen, **câu chứa từ đó làm câu ví dụ**, bản dịch của câu (khi bài đang ghép cặp đoạn và đoạn chỉ có 1 câu) và **nguồn = tên bài**. Hệ thống tự tra Jisho để gợi ý cách đọc / nghĩa, con trỏ nhảy sẵn tới ô nghĩa tiếng Việt (Ctrl + . dùng nghĩa gợi ý, Ctrl + Enter lưu). Từ đã có trong thư viện thì báo và mở thẻ cũ, không tạo trùng.
  - **＋ Ví dụ ngữ pháp:** chọn một mẫu ngữ pháp có sẵn (có ô tìm) để **nối vào phần ví dụ** (câu tiếng Nhật | nghĩa); hoặc **tạo mẫu ngữ pháp mới** với câu đó đã điền sẵn. Ví dụ trùng không bị thêm 2 lần. Bôi đen ngắn (dưới 8 chữ) thì lấy cả câu chứa nó; bôi đen cả câu / cụm dài thì lấy đúng đoạn đã bôi.
- Không cần chạy lại schema.sql.

## v3.30 — Bản dịch (schema phiên bản 11)
- Mục mới **Bản dịch** (thanh bên trên máy tính, phím **0** hoặc **d**; trên điện thoại: Khác → Bản dịch). Dán **một câu hoặc cả đoạn văn tiếng Nhật** (tới ~30.000 chữ, thừa cho một trang A4) rồi tự ghi **nghĩa tiếng Việt** (tới 40.000 chữ). Có tiêu đề, JLPT, ghi chú; ô tìm tìm cả trong tiếng Nhật lẫn tiếng Việt; lọc theo JLPT.
- **Trang đọc đối chiếu từng đoạn:** nếu mỗi dòng / đoạn tiếng Nhật ứng với một dòng / đoạn tiếng Việt (cùng số đoạn) thì hiện từng cặp Nhật – Việt. Khác số đoạn thì hiện hai khối riêng và báo rõ. Khi gõ, form cho biết số chữ và có khớp đoạn hay chưa.
- **Tự kiểm tra:** nút **Che bản dịch** làm mờ bản dịch từng đoạn, bấm vào đoạn để hiện — dịch thử trong đầu trước rồi đối chiếu. **Chỉ tiếng Nhật** để đọc thuần.
- Ctrl+Enter lưu như các form khác; xung đột nhiều thiết bị được gộp giống các mục khác. Sao lưu / khôi phục toàn bộ đã gồm bản dịch.
- **Cần chạy lại toàn bộ `schema.sql`** (thêm bảng `translations`; không ảnh hưởng dữ liệu cũ).

## v3.29 — Bảng chia động từ (schema phiên bản 10)
- Mục mới **Chia động từ** (thanh bên trên máy tính, phím **9** hoặc **v**; trên điện thoại: Khác → Chia động từ).
- **Bảng:** cột đầu là thể **ます** (kèm nhóm 1 / 2 / 3 và nghĩa), các cột sau là các thể khác. **Sửa nội dung bất kỳ ô nào ngay trên bảng** (rời ô hoặc Enter là lưu; Enter nhảy xuống ô dưới; Esc hoàn tác; xóa chữ = xóa ô). Bấm tên động từ để sửa / xóa; bấm tên cột để sửa / xóa; nút **+** cuối hàng tiêu đề thêm cột.
- **Cột:** thêm / sửa / xóa, **ẩn / hiện** (👁), đổi thứ tự (↑ ↓) trong **Cột…**; trạng thái ẩn lưu trên máy chủ nên đồng bộ mọi thiết bị. "Thêm thể thông dụng" tạo sẵn 11 cột: 辞書形, ない形, て形, た形, 可能形, 意向形, 命令形, 受身形, 使役形, ば形, 禁止形 (ngoài ra có thêm ません形, ました形, なかった形). Cột chọn "Cột tự đặt" thì tự nhập nội dung.
- **Tự điền theo quy tắc chia** (nhóm 1 五段, nhóm 2 一段, nhóm 3 します・来ます, kể cả ngoại lệ 行く → 行って, ある → ない): khi thêm động từ, khi thêm cột có loại thể, hoặc nút **Tự điền ô trống**. Không bao giờ ghi đè ô đã có chữ (trừ khi bạn chọn "Điền lại TOÀN BỘ"). Bạn luôn sửa lại được từng ô.
- **Lấy từ thẻ:** thêm nhanh các thẻ có từ loại Động từ nhóm 1 / 2 / 3 trong thư viện (tự đổi sang thể ます).
- Có lọc theo nhóm và ô tìm (tìm cả trong các thể đã chia). Sao lưu / khôi phục toàn bộ đã bao gồm bảng này.
- **Cần chạy lại toàn bộ `schema.sql`** (thêm 3 bảng conj_forms, conj_verbs, conj_cells; không ảnh hưởng dữ liệu cũ).

## v3.28 — Điểm học đúng +1 / sai −1, thêm nhiều biểu tượng (schema phiên bản 9, cập nhật)
- **Cách đếm mới** (thay cho v3.27): mỗi lần trả lời **đúng +1**, **sai −1**; đã về 0 thì giữ 0, không âm. **Chưa học** = 0 · **Đang học** = 1–19 · **Đã nhớ** = từ 20 trở lên. Thẻ đã nhớ (20) trả lời sai một lần sẽ tụt về 19 = Đang học.
- **Chạy lại toàn bộ `schema.sql`** (an toàn, không mất dữ liệu): điểm học của thẻ cũ được tính lại bằng cách phát lại lịch sử ôn theo thời gian với đúng quy tắc trên.
- **Biểu tượng** của Bộ thẻ và Danh mục: hơn 300 emoji chia 11 nhóm (Học tập, Nhật Bản, Đồ ăn, Thiên nhiên, Động vật, Con người, Nhà & đời sống, Du lịch, Công việc, Giải trí, Biểu tượng). Bấm tab nhóm rồi bấm biểu tượng; hoặc gõ / dán emoji khác vào ô lớn ở trên.

## v3.27 — Trạng thái thẻ theo số lần học (schema phiên bản 9)
- **Chưa học** = 0 lần · **Đang học** = 1–19 lần · **Đã nhớ** = từ 20 lần trở lên. Mỗi lượt ôn (đúng hay sai) đều tính là 1 lần học; trả lời sai không làm tụt trạng thái nữa. (Mốc 20 tính là Đã nhớ.)
- Số lần học lưu ở cột mới `cards.study_count`; server tự tính `status` từ cột này (trigger), nên mọi thiết bị luôn khớp nhau. Vì vậy **đã bỏ** ô chọn Trạng thái trong form thẻ và nút "Trạng thái" ở thao tác hàng loạt. Chi tiết thẻ hiện "Đang học · 7 lần học".
- **Cần chạy lại toàn bộ `schema.sql`** trong Supabase SQL Editor (an toàn, không mất dữ liệu): tự đếm lại số lần học của thẻ cũ từ lịch sử ôn đã có và cập nhật trạng thái theo quy tắc mới — thẻ nào từng được đặt tay "Đã nhớ" nhưng chưa đủ 20 lượt sẽ chuyển về "Đang học" / "Chưa học".
- Bản desktop chưa theo quy tắc này (vẫn tự đổi trạng thái theo đúng/sai).

## v3.26 — Mỗi âm đọc một ô (kanji)
- Form thêm/sửa thẻ kanji: **Âm On** và **Âm Kun** mỗi âm nằm trong một ô riêng. **Enter** ở ô cuối (đã có chữ) tạo ô mới và nhảy sang; hoặc bấm **+ Thêm âm On / Kun**; **×** xóa ô; **Tab** đi qua các ô; **Ctrl+Enter** vẫn là Lưu.
- Dữ liệu vẫn lưu thành một chuỗi cách nhau bằng "、" (ví dụ `げつ、がつ`) nên thẻ cũ, CSV, bản desktop, chế độ ôn tập đều không đổi. Thẻ cũ tự tách thành từng ô khi mở sửa. Không cần chạy lại schema.sql.

## v3.25 — Sao lưu & khôi phục toàn bộ
- **Khác → Sao lưu & khôi phục → Sao lưu toàn bộ** tải về 1 file `jpdic_backup_NGÀY.json` gồm: thẻ (cả thẻ trong thùng rác), bộ thẻ, danh mục, liên kết bộ–thẻ, bộ thủ, tách bộ tự định nghĩa, ngữ pháp và toàn bộ lịch sử ôn tập. File đọc mới từ máy chủ nên luôn đầy đủ; không chứa email hay mật khẩu.
- **Khôi phục từ file sao lưu** chỉ **thêm phần còn thiếu**, không ghi đè dữ liệu đang có (khôi phục 2 lần không bị nhân đôi). Bộ thẻ / danh mục / bộ thủ trùng tên với cái đang có thì gộp vào cái đang có. Dùng được để chuyển sang tài khoản mới.
- **Nhắc sao lưu:** khi có từ 20 thẻ trở lên mà chưa sao lưu hoặc đã quá 30 ngày, trang Hôm nay hiện thẻ nhắc (có nút "Để sau 7 ngày").
- Nên lưu file sao lưu ở nơi khác máy (Drive, email cho chính mình). Bản sao lưu của Supabase miễn phí không tự động tải về được.
- Không cần chạy lại schema.sql.

## v3.24 — Bảo mật
- **Mật khẩu:** app KHÔNG tự lưu hay băm mật khẩu. Đăng nhập do Supabase Auth xử lý (mật khẩu được băm bằng bcrypt ở phía Supabase, app không bao giờ thấy mật khẩu đã lưu). Không nên tự viết lại phần này.
- **Giới hạn đăng nhập sai / gửi email:** do Supabase Auth giới hạn theo IP ở phía máy chủ (app đã hiển thị thông báo "thao tác quá nhanh"). Chỉnh trong Supabase → Authentication → Rate Limits. Nên đặt độ dài mật khẩu tối thiểu ở Authentication → Sign In / Providers (Email).
- **Proxy `/api/jisho`:** giới hạn 30 yêu cầu/phút/IP, chỉ nhận GET, lọc ký tự lạ trong từ khóa, có timeout 8 giây. (Giới hạn nằm trong bộ nhớ từng instance của Vercel nên chỉ là lớp chặn cơ bản; muốn chặt hơn hãy bật Rate Limiting/WAF của Vercel.)
- **Hết hạn phiên:** không dùng quá **30 ngày** hoặc đăng nhập quá **90 ngày** thì phải đăng nhập lại (kể cả tab mở sẵn rồi bỏ quên). Đổi bằng `idleDays` / `maxDays` trong `js/config.js`. Token truy cập của Supabase vẫn tự làm mới ngắn hạn như bình thường.
- **Kiểm tra dữ liệu ở server (schema.sql, phiên bản 8):** giới hạn độ dài các trường, số lần SRS, cấp JLPT, số nét… bằng ràng buộc CHECK. Dữ liệu cũ đang có không bị kiểm tra lại (`not valid`), chỉ dữ liệu ghi/sửa từ nay. Cần chạy lại toàn bộ `schema.sql` một lần để bật.

## v3.23 — Chỉ báo bàn phím tiếng Nhật ở thanh bên
- Cuối thanh bên (màn hình rộng) luôn hiện trạng thái gõ tiếng Nhật: **A** (tắt) · **あ** (hiragana) · **ア** (katakana). Đổi bằng `Ctrl + `` ` `` hoặc bấm thẳng vào chỉ báo.

## v3.22 — Chọn bộ thẻ gọn hơn (form thêm/sửa thẻ)
- Form không còn bày ra mọi bộ thẻ thành hàng chip. Chỉ hiện các bộ **đã chọn** (bấm chip để bỏ), tối đa 4 bộ **dùng gần đây** (thẻ mới, chạm 1 lần để chọn) và nút **＋ Chọn bộ thẻ**.
- Hộp chọn: có ô tìm, nhóm theo danh mục, ô tích; gõ tên rồi **Enter** để chọn bộ khớp đầu tiên; **Xong** để đóng.

## v3.21 — Thanh bên 8 mục
- Trên màn hình rộng (≥ 900px, máy tính), **Ngữ pháp, Bộ thủ, Thống kê** nằm ngay trên thanh bên, ngang hàng với Thư viện, Ôn tập, Bộ thẻ. Phím tắt: `1–8` (Khác là `5`, Ngữ pháp `6`, Bộ thủ `7`, Thống kê `8`).
- Trên điện thoại thanh dưới vẫn 5 mục cho khỏi chật; ba mục này vẫn nằm trong **Khác**.

## v3.20 — Bộ thẻ gọn hơn, lọc theo danh mục
- **Bộ thẻ:** ô tìm, chip lọc theo danh mục (có số bộ), sắp xếp (tên / cần ôn nhiều nhất / nhiều thẻ nhất / mới tạo), thu gọn từng danh mục (được nhớ), nút ▶ ôn nhanh các thẻ đến hạn của một bộ (dùng kiểu ôn đang chọn ở tab Ôn tập), liên kết "Xem thẻ ›" của danh mục.
- **Thư viện:** Bộ lọc có thêm **Danh mục** (thẻ thuộc bất kỳ bộ nào trong danh mục), kết hợp được với các lọc khác; có liên kết "bỏ lọc".

## v3.19 — Trang Ngữ pháp (cần nâng cấp schema)
- **Khác → Ngữ pháp** (hoặc phím `g`): lưu mẫu câu (vd 〜てから), nghĩa, cấu tạo, giải thích, ví dụ (mỗi dòng `câu tiếng Nhật | nghĩa`), cấp JLPT. Có tìm kiếm, lọc N5–N1, sửa/xóa. Sửa từ 2 thiết bị cùng lúc được gộp giống thẻ.
- **Bắt buộc một lần:** vào Supabase → SQL Editor → dán lại TOÀN BỘ `schema.sql` → Run (chạy lại nhiều lần vẫn an toàn). Nếu chưa chạy, mọi tính năng cũ vẫn dùng bình thường; trang Ngữ pháp chỉ báo cần nâng cấp.
- Dữ liệu ngữ pháp thuộc riêng từng tài khoản (RLS) và bị xóa cùng tài khoản. Chưa có trong bản desktop, chưa có trong nhập/xuất CSV.

## v3.18 — Phân trang và nhập thẻ bằng bàn phím
- Thư viện có 2 kiểu xem, đổi bằng liên kết dưới danh sách (chỉ hiện khi hơn 50 thẻ) và được nhớ lại: **Xem thêm** (như cũ) hoặc **Phân trang** (50 thẻ/trang, « ‹ Trang x/y › »).
- Form thêm thẻ: gõ chữ → **Enter** (hoặc Tab tới nút rồi Enter) để tra Jisho → **↑ ↓ / 1–8** chọn, **Enter** chốt → con trỏ tự nhảy sang ô nghĩa tiếng Việt → **Tab** đi tiếp → **Ctrl + .** dùng bản dịch tiếng Việt gợi ý → **Ctrl + Enter** lưu.

## Đợt chỉnh UX (v3.16)
- **Thêm thẻ nhanh:** gõ chữ Nhật xong, app tự tra Jisho và điền cách đọc, nghĩa, từ loại, JLPT (nghĩa tiếng Việt là dịch máy — có nhãn nhắc kiểm tra). Ô bạn đã sửa tay không bị ghi đè. Từ loại/JLPT/trạng thái/ví dụ… nằm trong mục "Tùy chọn thêm" (gập sẵn, dòng tóm tắt cho thấy cái đã điền). Link "Thêm nhiều thẻ một lúc" ngay đầu form. *Tự điền cần chạy trên Vercel (có `/api/jisho`); chạy ngoài Vercel thì im lặng, vẫn nhập tay được.*
- **Ôn tập:** màn chọn chỉ còn kiểu ôn + tóm tắt "Lần này sẽ ôn" + nút Bắt đầu; câu hỏi/số thẻ/bộ lọc gập trong "Tùy chỉnh bài ôn". Cài đặt được nhớ cho lần mở sau.
- **Hôm nay:** chưa có dữ liệu thì không vẽ biểu đồ rỗng. **Thư viện:** đổi tên tab; có chú thích màu trạng thái; nhãn từ loại viết đủ ("Động từ 2", "Tính từ い"); nút + không che thẻ cuối; chữ nghĩa to hơn.

## Bản 3.10 — Sẵn sàng cho người dùng tự đăng ký
Nội dung đã chuyển thành mục "Cho người dùng tự đăng ký" trong README (hướng dẫn cấu hình).

## Bản 3.8 – 3.9 — Phân quyền user / admin
Nội dung đã chuyển thành mục "Phân quyền" trong README (vì là hướng dẫn cấu hình, không chỉ là lịch sử).

## Bản 3.7 — xử lý các giới hạn đã biết
- Nút Back (điện thoại/trình duyệt) không còn "kẹt" sau khi vào Thống kê/Bộ thủ rồi đổi tab hoặc xóa bộ thủ.
- Hộp thoại giữ phím Tab bên trong nó và trả focus về nút đã mở khi đóng.
- `schema.sql`: `log_study` chặn giờ ôn ở tương lai (đồng hồ máy nhanh) — **chạy lại schema.sql một lần** để áp dụng (vẫn là bản 5, an toàn).

## Bản 3.5–3.6 — giao diện thân thiện hơn (3.6: nút chạm lớn hơn trên điện thoại)
- **Hôm nay**: nút lớn "Ôn N thẻ ngay"; 3 kiểu ôn khác có chú thích ngắn; biểu đồ trống thành lời nhắc.
- **Ôn tập**: chọn kiểu ôn bằng thẻ có mô tả; bộ lọc nâng cao thu gọn (hiện số bộ lọc đang bật); thanh "Bắt đầu ôn" luôn nằm sát đáy kèm số thẻ.
- **Thẻ**: nút "Chọn" và "Lọc" có chữ (thay cho biểu tượng khó hiểu); máy tính hiển thị 2 cột.
- **Form thẻ**: đưa trường chính lên đầu (chữ, cách đọc, nghĩa, từ loại, JLPT, bộ thẻ), phần còn lại dưới "Thông tin thêm"; nút Lưu/Hủy luôn hiện.
- **Đăng nhập**: nút Hiện/Ẩn mật khẩu, "Tạo tài khoản" thành liên kết phụ, sửa chữ chồng lên logo.
- Không đổi schema (vẫn v5). Cần tải lại trang 1–2 lần để service worker lấy bản v3.5.

## Bản 3.2/3.3 — Từ loại
Mọi thẻ (từ vựng, kanji, ...) có thêm trường *Từ loại*: Danh từ · Động từ (hoặc nhóm 1 / 2 / 3) · Tính từ đuôi い / な · Đại từ · Trợ từ · Trạng từ · Liên từ · Thán từ. Hiện trong form sửa thẻ, chi tiết thẻ, danh sách (nhãn nhỏ), bộ lọc, cấu hình ôn tập, CSV (cột `pos`, nhận cả mã `noun/verb1/verb2/verb3/adj_i/adj_na` lẫn tên tiếng Việt) và tự điền khi tra Jisho. **Bắt buộc chạy lại toàn bộ `schema.sql`** (schema phiên bản 5, cột `cards.pos`).

## Bản 3.1 — vá sau rà soát
- Bảo mật: `jlpt_level` chỉ nhận N1–N5 (trước đây giá trị lạ từ CSV/.db có thể chèn mã vào trang).
- Hàng đợi ôn tập: giữ lại khi lỗi tạm thời của máy chủ (5xx/timeout/deadlock), xoá theo id (nhiều tab không làm mất lượt).
- Chống tạo thẻ trùng khi bấm Lưu 2 lần / mất mạng giữa chừng; nhập lỗi giữa chừng báo rõ đã thêm bao nhiêu.
- Nhập .db: gộp danh mục trùng tên; loại thẻ lạ → vocab. Nhập CSV: bỏ dòng trùng ngay trong file.
- Sửa thẻ: trường không đụng tới giữ nguyên (không bị cắt độ dài/chuẩn hoá → không sinh xung đột giả).
- Form thẻ không đóng khi chạm ra ngoài; ô nhập 16px (iOS không tự phóng to); gợi ý dịch bỏ khi MyMemory hết hạn mức.
