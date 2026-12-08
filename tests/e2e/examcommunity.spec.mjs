import { SEED } from './seed.mjs';
// Phòng thi thử v3.92: đăng đề lên cộng đồng (chỉ xem + thi), báo cáo, quản trị
const U = '11111111-1111-4111-8111-111111111111', O = '22222222-2222-4222-8222-222222222222';
const exam = { id: 'e1', user_id: U, title: 'Đề của tôi', description: 'Mô tả', time_limit_min: null, show_count: true, shuffle_questions: false, shuffle_options: false, difficulty: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' };
const empty = { ...exam, id: 'e2', title: 'Đề trống', updated_at: '2026-11-01T00:00:00Z' };
const EQ = (i, q, o, c, d) => ({ id: 'q' + i, exam_id: 'e1', user_id: U, position: i, question: q, options: o, correct: c, explanation: 'gt' + i, difficulty: d });
const MINE = { exams: [exam, empty], exam_questions: [EQ(1, 'Một?', ['a', 'b'], [0], 1), EQ(2, 'Hai?', ['a', 'b', 'c'], [1, 2], 3)] };
const CX = (id, by, title, extra = {}) => ({ id, created_by: by, source_exam: null, title, description: 'mô tả ' + id, time_limit_min: null, show_count: true, shuffle_questions: false, shuffle_options: false, difficulty: 2, owner_name: by === U ? 'Tôi' : 'Cô Lan', n_questions: 2,
  questions: [{ question: 'Hỏi A?', options: ['x', 'y'], correct: [1], explanation: 'giải thích A', difficulty: 2 }, { question: 'Hỏi B?', options: ['x', 'y', 'z'], correct: [0, 2], explanation: '', difficulty: null }], published: true, created_at: '2026-12-02T00:00:00Z', updated_at: '2026-12-0' + (id.length) + 'T00:00:00Z', ...extra });
const OTHERS = [CX('c1', O, 'Đề N5 của Lan'), CX('c22', O, 'Đề đã ẩn', { published: false })];

const open = async (page) => { await page.waitForSelector('#view'); await page.click('#tabs [data-tab=more]'); await page.click('[data-act=examOpen]'); await page.waitForSelector('[data-act=exTab]'); };

export default async ({ session }) => {
  // ── chủ đề: đăng / cập nhật / gỡ ──
  await session({ ...SEED, ...MINE }, async ({ page, check, db }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await open(page);
    check('có tab Cộng đồng', (await page.locator('[data-act=exTab][data-tab=cx]').count()) === 1);
    await page.click('[data-act=exPublish][data-id="e2"]'); await page.waitForTimeout(200);
    check('đề không có câu: không đăng được', (await txt('.toast')).includes('chưa có câu hỏi'));
    await page.click('[data-act=exPublish][data-id="e1"]'); await page.waitForSelector('#pb-go');
    const sheet = await txt('.sheet');
    check('nội dung hộp đăng đúng', sheet.includes('đáp án đúng') && sheet.includes('không có nút sao chép') && sheet.includes('bản chụp'), sheet);
    await page.fill('#pb-name', 'Thầy Nam'); await page.click('#pb-go'); await page.waitForSelector('#pb-stop');
    let d = await db(); const cx = d.community_exams[0];
    check('đăng: 1 dòng, tên hiển thị, 2 câu, đáp án + giải thích có trong bản chụp, mức tự tính', d.community_exams.length === 1 && cx.owner_name === 'Thầy Nam' && cx.n_questions === 2 && cx.questions[0].explanation === 'gt1' && JSON.stringify(cx.questions[1].correct) === '[1,2]' && cx.difficulty === 2 && cx.created_by === U, JSON.stringify(cx));
    check('hộp chuyển sang trạng thái "đã đăng" (Cập nhật / Gỡ)', (await page.locator('#pb-stop').count()) === 1 && (await txt('.sheet')).includes('đã đăng lên cộng đồng'));
    // sửa đề gốc rồi cập nhật bản đăng
    await page.click('.sheet [data-close]'); await page.waitForSelector('[data-act=exEdit]');
    check('danh sách đánh dấu "đã đăng cộng đồng"', (await txt('#view')).includes('đã đăng cộng đồng') && (await page.locator('.ex-shared').count()) >= 1);
    await page.evaluate(() => { const e = window.__DB.exams.find(x => x.id === 'e1'); e.title = 'Đề đã sửa'; });
    check('sửa đề gốc không đổi bản đã đăng', (await db()).community_exams[0].title === 'Đề của tôi');
    await page.click('[data-act=exPublish][data-id="e1"]'); await page.waitForSelector('#pb-go');
    check('mở lại hộp: tên hiển thị được nhớ', (await page.inputValue('#pb-name')) === 'Thầy Nam');
    await page.click('#pb-go'); await page.waitForSelector('#pb-stop'); d = await db();
    check('cập nhật: vẫn 1 dòng, tiêu đề mới', d.community_exams.length === 1 && d.community_exams[0].title === 'Đề đã sửa');
    // tab Cộng đồng thấy đề của mình, có nút Gỡ, không có ⚑
    await page.click('.sheet [data-close]'); await page.click('[data-act=exTab][data-tab=cx]'); await page.waitForSelector('[data-act=excTake]');
    check('tab Cộng đồng: thấy đề của mình (bạn), có Gỡ, không có Báo cáo', (await txt('#view')).includes('(bạn)') && (await page.locator('[data-act=excUnpub]').count()) === 1 && (await page.locator('[data-act=excReport]').count()) === 0);
    await page.click('[data-act=excUnpub]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForTimeout(400);
    check('gỡ: xóa khỏi cộng đồng, đề gốc còn', (await db()).community_exams.length === 0 && (await db()).exams.length === 2);
    await page.click('[data-act=exTab][data-tab=exams]'); await page.waitForSelector('[data-act=exPublish]');
    check('danh sách hết dấu "đã đăng cộng đồng"', !(await txt('#view')).includes('đã đăng cộng đồng'));
  }, { name: 'cx-owner' });

  // ── người dùng khác: xem, thi, báo cáo ──
  await session({ ...SEED, ...MINE, community_exams: OTHERS }, async ({ page, check, db, errors }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await open(page); await page.click('[data-act=exTab][data-tab=cx]'); await page.waitForSelector('[data-act=excTake]');
    check('thấy đề đang hiện, KHÔNG thấy đề bị ẩn', (await txt('#view')).includes('Đề N5 của Lan') && !(await txt('#view')).includes('Đề đã ẩn') && (await page.locator('[data-act=excTake]').count()) === 1);
    check('hiện tên người đăng + số câu; không có nút sao chép / lưu về', (await txt('#view')).includes('bởi Cô Lan') && (await txt('#view')).includes('2 câu') && (await page.locator('[data-act*=Copy], [data-act*=copy], [data-act*=Import]').count()) === 0);
    await page.click('[data-act=excLv][data-v="4"]'); await page.waitForSelector('#cxbody .empty b:has-text("Không có đề nào ở mức này")'); check('lọc mức Rất khó → không có đề', (await page.locator('[data-act=excTake]').count()) === 0);
    await page.click('[data-act=excLv][data-v="2"]'); await page.waitForSelector('[data-act=excTake]');
    check('lọc mức Trung bình → có đề', (await page.locator('[data-act=excTake]').count()) === 1);
    await page.click('[data-act=excTake]'); await page.waitForSelector('#ex-go');
    check('hộp bắt đầu hiện tên đề', (await txt('.sheet')).includes('Đề N5 của Lan')); await page.click('#ex-go'); await page.waitForSelector('.ex-opt');
    await page.click('.ex-opt[data-k="1"]'); await page.click('[data-ea=next]'); await page.click('.ex-opt[data-k="0"]'); await page.click('.ex-opt[data-k="2"]');
    await page.click('[data-ea=submit]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForSelector('.result .score'); await page.waitForTimeout(300);
    check('chấm đúng 2/2, có giải thích', (await txt('.result .score')).trim() === '2/2' && (await txt('.full')).includes('giải thích A'));
    let d = await db();
    check('kết quả vào lịch sử của người thi (không gắn đề nào), không đụng bài làm dở', d.exam_attempts.length === 1 && d.exam_attempts[0].exam_id === null && d.exam_attempts[0].exam_title === 'Đề N5 của Lan' && (await page.evaluate(() => localStorage.getItem('jp_exam_run'))) === null);
    await page.click('.full [data-close]'); await page.waitForSelector('[data-act=excTake]');
    check('quay lại đúng tab Cộng đồng', (await page.locator('[data-act=exTab][data-tab=cx].on').count()) === 1);
    // báo cáo
    await page.click('[data-act=excReport]'); await page.waitForSelector('#rp-why'); await page.click('#rp-go'); await page.waitForTimeout(200);
    check('báo cáo không có lý do → nhắc nhập', (await txt('.toast')).includes('lý do'));
    await page.fill('#rp-why', 'Sai đáp án'); await page.click('#rp-go'); await page.waitForTimeout(400);
    d = await db(); check('báo cáo: ghi 1 báo cáo; đề vẫn hiện (mới 1 báo cáo)', d.community_exam_reports.length === 1 && d.community_exams.find(x => x.id === 'c1').published);
    check('ghi trực tiếp vào bảng cộng đồng bị chặn', await page.evaluate(async () => { const r = await window.supabase.createClient().from('community_exams').update({ title: 'hack' }).eq('id', 'c1'); return !!r.error; }));
    check('không có lỗi JS', errors.length === 0, errors.join(' | '));
  }, { name: 'cx-visitor' });

  // ── đủ 3 báo cáo → tự ẩn; admin xử lý ──
  await session({ ...SEED, ...MINE, me: { role: 'admin', status: 'active' }, community_exams: OTHERS, community_exam_reports: [{ exam_id: 'c22', reporter: 'r1', reason: 'spam' }, { exam_id: 'c22', reporter: 'r2', reason: 'rác' }, { exam_id: 'c22', reporter: 'r3', reason: 'sai' }] }, async ({ page, check, db }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await open(page); await page.click('[data-act=exTab][data-tab=cx]'); await page.waitForSelector('[data-act=excAdminSet]');
    check('admin thấy cả đề bị ẩn, nhãn "đang bị ẩn" + 3 báo cáo + lý do', (await txt('#view')).includes('đang bị ẩn') && (await txt('#view')).includes('3 báo cáo') && (await txt('#view')).includes('spam'));
    await page.click('[data-act=excAdminSet][data-id="c22"]'); await page.waitForTimeout(400);
    let d = await db(); check('admin hiện lại: đề hiện, báo cáo bị xóa', d.community_exams.find(x => x.id === 'c22').published && d.community_exam_reports.length === 0);
    await page.click('[data-act=excAdminSet][data-id="c22"]'); await page.waitForTimeout(300);
    check('admin ẩn lại', !(await db()).community_exams.find(x => x.id === 'c22').published);
    await page.click('[data-act=excUnpub][data-id="c22"]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForTimeout(400);
    check('admin gỡ hẳn đề của người khác', (await db()).community_exams.length === 1);
  }, { name: 'cx-admin' });

  // ── máy chủ chưa lên schema 23 ──
  await session({ ...SEED, ...MINE }, async ({ page, check }) => {
    await open(page);
    await page.evaluate(() => { delete window.__DB.community_exams; });
    await page.click('[data-act=exTab][data-tab=cx]'); await page.waitForSelector('[data-act=excRetry]');
    check('thiếu bảng: hướng dẫn chạy lại schema (bản 23), không treo', (await page.locator('#view').innerText()).includes('bản 23'));
  }, { name: 'cx-noschema' });

  // ── tìm kiếm / sắp xếp / tải thêm (v3.94) ──
  const MANY = Array.from({ length: 45 }, (_, i) => CX('m' + String(i).padStart(2, '0'), O, (i % 5 === 0 ? 'Kanji ' : 'Ngữ pháp ') + String(i).padStart(2, '0'), { updated_at: `2026-11-${String(10 + (i % 18)).padStart(2, '0')}T${String(i % 24).padStart(2, '0')}:00:00Z`, n_questions: 1 + (i % 7), difficulty: i % 4 === 3 ? null : 1 + (i % 3), owner_name: i === 7 ? 'Thầy Hùng' : 'Cô Lan', description: i === 9 ? 'chuyên về trợ từ' : '' }));
  await session({ ...SEED, ...MINE, community_exams: MANY }, async ({ page, check, db, errors }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    const n = () => page.locator('[data-act=excTake]').count();
    const calls = async () => (await page.evaluate(() => window.__DB.calls.filter(c => c[1] === 'community_exams').length));
    await open(page); await page.click('[data-act=exTab][data-tab=cx]'); await page.waitForSelector('[data-act=excTake]');
    check('trang đầu: đúng 20 đề + nút Tải thêm', (await n()) === 20 && (await page.locator('[data-act=excMore]').count()) === 1, String(await n()));
    await page.click('[data-act=excMore]'); await page.waitForFunction(() => document.querySelectorAll('[data-act=excTake]').length === 40);
    check('Tải thêm: 40 đề, vẫn còn nút', (await page.locator('[data-act=excMore]').count()) === 1);
    await page.click('[data-act=excMore]'); await page.waitForFunction(() => document.querySelectorAll('[data-act=excTake]').length === 45);
    const ids = await page.locator('[data-act=excTake]').evaluateAll(a => a.map(x => x.dataset.id));
    check('trang cuối: đủ 45 đề, không trùng, hết nút Tải thêm', new Set(ids).size === 45 && (await page.locator('[data-act=excMore]').count()) === 0);
    // tìm kiếm (gõ liên tục chỉ gọi máy chủ khi dừng gõ; ô nhập giữ nguyên con trỏ)
    const c0 = await calls(); await page.click('#cxq'); await page.keyboard.type('kanji', { delay: 30 }); await page.waitForTimeout(700);
    check('tìm "kanji": 9 đề, tất cả tên có Kanji', (await n()) === 9 && (await page.locator('.item .t').allInnerTexts()).every(t => /kanji/i.test(t)), String(await n()));
    check('gõ 5 ký tự chỉ gọi máy chủ 1 lần (đã chờ dừng gõ)', (await calls()) - c0 === 1, String((await calls()) - c0));
    check('ô tìm vẫn đang được chọn (không mất con trỏ)', await page.evaluate(() => document.activeElement && document.activeElement.id === 'cxq'));
    await page.fill('#cxq', 'hùng'); await page.waitForTimeout(600);
    check('tìm theo tên người đăng (không phân biệt hoa thường)', (await n()) === 1 && (await txt('#cxbody')).includes('Thầy Hùng'));
    await page.fill('#cxq', 'TRỢ TỪ'); await page.waitForTimeout(600);
    check('tìm trong mô tả', (await n()) === 1);
    await page.fill('#cxq', 'zzzkhongco'); await page.waitForTimeout(600);
    check('không có kết quả: báo rõ từ khóa, không có nút Tải thêm', (await txt('#cxbody')).includes('Không tìm thấy đề nào cho “zzzkhongco”') && (await n()) === 0);
    await page.fill('#cxq', '50%_(),"\\*'); await page.waitForTimeout(600);
    check('ký tự đặc biệt không làm hỏng truy vấn (không có nút Thử lại)', (await page.locator('[data-act=excRetry]').count()) === 0);
    await page.fill('#cxq', ''); await page.waitForTimeout(600);
    check('xóa từ khóa → về 20 đề đầu', (await n()) === 20);
    // sắp xếp
    await page.selectOption('#cxsort', 'name'); await page.waitForTimeout(500);
    let t = await page.locator('.item .t').allInnerTexts();
    check('sắp theo tên A–Z (Kanji trước Ngữ pháp)', t[0].startsWith('Kanji 00') && t.slice(0, 9).every(x => x.startsWith('Kanji')), t.slice(0, 3).join(' | '));
    await page.selectOption('#cxsort', 'size'); await page.waitForTimeout(500);
    const sizes = (await page.locator('.item .s').allInnerTexts()).filter(x => /câu ·/.test(x)).map(x => Number(x.match(/(\d+) câu/)[1]));
    check('sắp theo số câu giảm dần', sizes.length === 20 && sizes.every((v, i) => i === 0 || sizes[i - 1] >= v) && sizes[0] === 7, sizes.join(','));
    await page.selectOption('#cxsort', 'new'); await page.waitForTimeout(500);
    // lọc mức chạy ở máy chủ
    await page.click('[data-act=excLv][data-v="0"]'); await page.waitForSelector('#cxbody'); await page.waitForTimeout(500);
    const none = (await page.locator('.item .s').allInnerTexts()).length;
    check('lọc "Chưa có mức": chỉ đề chưa có mức (11 đề)', none === 11 && (await page.locator('[data-act=excMore]').count()) === 0, String(none));
    await page.click('[data-act=excLv][data-v=""]'); await page.waitForTimeout(500);
    check('bỏ lọc → 20 đề đầu, có nút Tải thêm', (await n()) === 20 && (await page.locator('[data-act=excMore]').count()) === 1);
    check('không lỗi JS', errors.length === 0, errors.join(' | '));
  }, { name: 'cx-search' });
};
