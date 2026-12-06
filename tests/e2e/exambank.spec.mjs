import { SEED } from './seed.mjs';
// Phòng thi thử v3.90: mức độ, ngân hàng câu hỏi, ghép đề, bốc ngẫu nhiên, thi theo mức, thống kê theo mức
const B = (id, question, options, correct, difficulty, n) => ({ id, user_id: 'u1', question, options, correct, explanation: '', difficulty, created_at: `2026-12-0${1 + (n % 9)}T10:00:0${n % 10}Z`, updated_at: '2026-12-01T10:00:00Z' });
const BANK = [
  B('b1', 'Dễ 1', ['a', 'b'], [0], 1, 1), B('b2', 'Dễ 2', ['a', 'b'], [1], 1, 2), B('b3', 'Dễ 3', ['a', 'b', 'c'], [2], 1, 3),
  B('b4', 'Vừa 1', ['a', 'b'], [0], 2, 4), B('b5', 'Vừa 2', ['a', 'b'], [1], 2, 5),
  B('b6', 'Khó 1', ['a', 'b', 'c'], [0, 1], 3, 6), B('b7', 'Khó 2', ['a', 'b'], [0], 3, 7),
  B('b8', 'Rất khó 1', ['a', 'b', 'c', 'd'], [1, 3], 4, 8), B('b9', 'Chưa gán 1', ['a', 'b'], [1], null, 9),
];
export default async ({ session }) => {
  await session({ ...SEED, exam_bank: BANK }, async ({ page, check, db, errors }) => {
    const txt = async sel => (await page.locator(sel).innerText());
    await page.waitForSelector('#view'); await page.click('#tabs [data-tab=more]'); await page.click('[data-act=examOpen]'); await page.waitForSelector('[data-act=exNew]');
    await page.click('[data-act=exTab][data-tab=bank]'); await page.waitForSelector('[data-act=exBEdit]');
    check('tab Ngân hàng hiện đủ 9 câu + số câu theo mức', (await page.locator('[data-act=exBEdit]').count()) === 9 && /Dễ \(3\)/.test(await txt('#view')) && /Chưa gán \(1\)/.test(await txt('#view')));
    await page.click('[data-act=exBLv][data-v="3"]');
    check('lọc mức Khó → 2 câu', (await page.locator('[data-act=exBEdit]').count()) === 2);
    await page.click('[data-act=exBLv][data-v="0"]');
    check('lọc "Chưa gán" → 1 câu', (await page.locator('[data-act=exBEdit]').count()) === 1);
    await page.click('[data-act=exBLv][data-v=""]');
    // thêm câu mới vào ngân hàng (2 câu một lượt)
    await page.click('[data-act=exBNew]'); await page.waitForSelector('[data-ea=save]');
    check('trình soạn ở chế độ ngân hàng: không có tên đề / thời gian', (await page.locator('[data-f=title]').count()) === 0 && (await page.locator('[data-ea=pick]').count()) === 0);
    await page.fill('[data-f=question][data-qi="0"]', 'Câu mới A'); await page.fill('[data-f=opt][data-qi="0"][data-oi="0"]', 'x'); await page.fill('[data-f=opt][data-qi="0"][data-oi="1"]', 'y');
    await page.check('input[data-ea=tick][data-qi="0"][data-oi="0"]'); await page.selectOption('[data-f=difficulty][data-qi="0"]', '4');
    await page.click('[data-ea=qadd]'); await page.fill('[data-f=question][data-qi="1"]', 'Câu mới B'); await page.fill('[data-f=opt][data-qi="1"][data-oi="0"]', 'x'); await page.fill('[data-f=opt][data-qi="1"][data-oi="1"]', 'y');
    await page.click('[data-ea=save]');
    check('câu thứ 2 chưa chọn đáp án đúng → báo lỗi, chưa lưu gì', (await txt('.toast')).includes('Câu 2') && (await db()).exam_bank.length === 9);
    await page.check('input[data-ea=tick][data-qi="1"][data-oi="1"]'); await page.click('[data-ea=save]'); await page.waitForSelector('[data-act=exBEdit] >> nth=10');
    let d = await db(); const a = d.exam_bank.find(q => q.question === 'Câu mới A'), b = d.exam_bank.find(q => q.question === 'Câu mới B');
    check('lưu 2 câu mới vào ngân hàng với mức độ', d.exam_bank.length === 11 && a.difficulty === 4 && b.difficulty === null && JSON.stringify(a.correct) === '[0]');
    // sửa câu có sẵn: đổi mức
    await page.click('[data-act=exBEdit][data-id="b1"]'); await page.waitForSelector('[data-ea=save]');
    check('sửa câu ngân hàng: nạp đúng nội dung + mức, không có nút thêm/xóa câu', (await page.inputValue('[data-f=question][data-qi="0"]')) === 'Dễ 1' && (await page.inputValue('[data-f=difficulty][data-qi="0"]')) === '1' && (await page.locator('[data-ea=qadd]').count()) === 0);
    await page.selectOption('[data-f=difficulty][data-qi="0"]', '2'); await page.click('[data-ea=save]'); await page.waitForSelector('[data-act=exBEdit]'); await page.waitForTimeout(300);
    d = await db(); check('sửa câu: mức đổi 1→2, vẫn 11 câu', d.exam_bank.find(q => q.id === 'b1').difficulty === 2 && d.exam_bank.length === 11);
    // chọn nhiều câu → tạo đề
    for (const id of ['b2', 'b6', 'b8']) await page.click(`[data-act=exBSel][data-id="${id}"]`);
    check('thanh chọn: 3 câu đã chọn', (await txt('.ex-selbar')).includes('3 câu'));
    await page.click('[data-act=exBMake]'); await page.waitForSelector('[data-f=title]');
    check('tạo đề từ 3 câu chọn: có 3 câu đúng mức, đang tự tính mức đề', (await page.locator('.ex-q').count()) === 3 && (await txt('#ex-auto')).includes('Khó'), await txt('#ex-auto'));
    await page.fill('[data-f=title]', 'Đề từ ngân hàng'); await page.click('[data-ea=save]'); await page.waitForSelector('[data-act=exTab]');
    d = await db(); const ex = d.exams[0], qs = d.exam_questions.filter(q => q.exam_id === ex.id);
    check('đề lưu: 3 câu sao chép từ ngân hàng, giữ mức, mức đề null (tự tính)', d.exams.length === 1 && qs.length === 3 && qs.map(q => q.difficulty).sort().join() === '1,3,4' && ex.difficulty === null);
    // sửa ngân hàng không đổi đề đã ghép
    await page.click('[data-act=exTab][data-tab=bank]'); await page.waitForSelector('[data-act=exBEdit]');
    await page.click('[data-act=exBEdit][data-id="b2"]'); await page.waitForSelector('[data-ea=save]'); await page.fill('[data-f=question][data-qi="0"]', 'Dễ 2 (đã sửa)'); await page.click('[data-ea=save]'); await page.waitForSelector('[data-act=exBEdit]'); await page.waitForTimeout(300);
    d = await db(); check('sửa câu ngân hàng không làm đổi câu trong đề đã ghép', d.exam_bank.find(q => q.id === 'b2').question === 'Dễ 2 (đã sửa)' && d.exam_questions.some(q => q.question === 'Dễ 2') && !d.exam_questions.some(q => q.question.includes('đã sửa')));
    // danh sách đề: huy hiệu mức + lọc
    await page.click('[data-act=exTab][data-tab=exams]'); await page.waitForSelector('[data-act=exStart]');
    check('danh sách đề hiện mức tự tính (Khó: (1+3+4)/3 = 2,67 → 3)', (await txt('#view')).includes('Khó'));
    await page.click('[data-act=exLv][data-v="1"]'); check('lọc mức Dễ: không có đề', (await page.locator('[data-act=exStart]').count()) === 0);
    await page.click('[data-act=exLv][data-v="3"]'); check('lọc mức Khó: có đề', (await page.locator('[data-act=exStart]').count()) === 1);
    await page.click('[data-act=exLv][data-v=""]');
    // sửa đề: thêm từ ngân hàng, bốc ngẫu nhiên, chọn tay mức đề
    await page.click('[data-act=exEdit]'); await page.waitForSelector('[data-ea=pick]');
    await page.click('[data-ea=pick]'); await page.waitForSelector('[data-pk]');
    check('bộ chọn: có 11 câu, câu đã có trong đề được đánh dấu', (await page.locator('[data-pk]').count()) === 11 && (await txt('#pk-list')).includes('đã có trong đề'));
    await page.fill('#pk-q', 'Vừa'); check('tìm kiếm trong bộ chọn', (await page.locator('[data-pk]').count()) === 2);
    await page.check('[data-pk="b4"]'); await page.check('[data-pk="b5"]'); await page.click('[data-pk-add]'); await page.waitForSelector('.ex-q >> nth=4');
    check('thêm 2 câu từ ngân hàng → đề có 5 câu', (await page.locator('.ex-q').count()) === 5);
    await page.click('[data-ea=draw]'); await page.waitForSelector('[data-n="1"]');
    check('bốc ngẫu nhiên: không tính câu đã có trong đề (Dễ còn 2, vì "Dễ 2" đã ở trong đề)', (await txt('.sheet')).includes('có 2 câu') && (await page.locator('[data-n="4"]').isDisabled()) === false);
    await page.fill('[data-n="1"]', '2'); await page.fill('[data-n="3"]', '1'); await page.click('#dr-go'); await page.waitForSelector('.ex-q >> nth=7');
    check('bốc 2 Dễ + 1 Khó → đề có 8 câu', (await page.locator('.ex-q').count()) === 8);
    await page.selectOption('select[data-f=difficulty]:not([data-qi])', '4'); await page.click('[data-ea=save]'); await page.waitForSelector('[data-act=exStart]');
    d = await db(); check('lưu đề 8 câu, mức chọn tay = Rất khó', d.exams[0].difficulty === 4 && d.exam_questions.filter(q => q.exam_id === ex.id).length === 8);
    check('danh sách đề: huy hiệu Rất khó (chọn tay) thay cho mức tự tính', (await txt('.item')).includes('Rất khó'));
    // lưu câu của đề vào ngân hàng: bỏ qua câu trùng
    await page.click('[data-act=exEdit]'); await page.waitForSelector('[data-ea=allbank]'); await page.click('[data-ea=allbank]'); await page.waitForTimeout(500);
    check('lưu cả đề vào ngân hàng: bỏ qua 7 câu đã có, chỉ thêm câu "Dễ 2" (bản gốc trong đề khác bản đã sửa ở ngân hàng)', (await txt('.toast')).includes('bỏ qua 7 câu đã có') && (await db()).exam_bank.length === 12, await txt('.toast'));
    await page.click('[data-ea=close]'); await page.waitForSelector('[data-act=exStart]');
    // thi theo mức
    await page.click('[data-act=exStart]'); await page.waitForSelector('#ex-go');
    check('hộp bắt đầu: có chip chọn mức + tổng 8 câu', (await page.locator('[data-lv]').count()) >= 3 && (await txt('.sheet')).includes('8 câu'));
    const lvs = await page.locator('[data-lv]').evaluateAll(els => els.map(e => e.dataset.lv));
    for (const v of lvs) if (v !== '1') await page.click(`[data-lv="${v}"]`);
    const n1 = (await db()).exam_questions.filter(q => q.exam_id === ex.id && q.difficulty === 1).length;
    check('chỉ chọn mức Dễ → số câu khớp', (await txt('.sheet')).includes(`${n1} câu`), await txt('.sheet'));
    await page.click('#ex-go'); await page.waitForSelector('.ex-opt');
    check('câu hỏi hiện huy hiệu mức', (await txt('.full')).includes('Dễ'));
    await page.click('.ex-opt[data-k="0"]'); await page.click('[data-ea=submit]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForSelector('.result .score');
    check('kết quả có thống kê theo mức (chỉ mức Dễ)', (await page.locator('.ex-st').count()) === 1 && (await txt('.ex-stats')).includes('Dễ'));
    d = await db(); let at = d.exam_attempts[0];
    check('lịch sử: tên ghi rõ mức đã thi, chi tiết lưu mức từng câu', at.total === n1 && at.exam_title.includes('Dễ') && at.detail.every(x => x.d === 1) && at.exam_id === ex.id, at.exam_title);
    await page.click('.full [data-close]'); await page.waitForSelector('[data-act=exStart]');
    // thi ngẫu nhiên từ ngân hàng
    await page.click('[data-act=exTab][data-tab=bank]'); await page.waitForSelector('[data-act=exRandom]'); await page.click('[data-act=exRandom]'); await page.waitForSelector('[data-n="1"]');
    await page.fill('[data-n="1"]', '2'); await page.fill('[data-n="3"]', '2'); await page.fill('[data-n="2"]', '1'); await page.fill('#rd-min', '10');
    check('tổng số câu hiển thị', (await txt('#dr-sum')).includes('5 câu'));
    await page.click('#dr-go'); await page.waitForSelector('.ex-opt'); check('có đồng hồ 10 phút', /^([0-9]|10):\d\d$/.test(await txt('#ex-time')));
    await page.click('[data-ea=submit]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForSelector('.result .score');
    d = await db(); at = d.exam_attempts[1];
    check('thi ngẫu nhiên: 5 câu đúng cơ cấu mức, không gắn đề nào, giới hạn 10 phút', at.total === 5 && at.exam_id === null && at.limit_min === 10 && at.exam_title === 'Ngẫu nhiên từ ngân hàng'
      && [1, 2, 3].map(v => at.detail.filter(x => x.d === v).length).join() === '2,1,2');
    check('kết quả có thống kê 3 mức', (await page.locator('.ex-st').count()) === 3);
    await page.click('.full [data-close]');
    // xóa câu ngân hàng (không ảnh hưởng đề), xóa nhiều câu
    await page.waitForSelector('[data-act=exBEdit]');
    await page.click('[data-act=exBDel][data-id="b9"]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForTimeout(400);
    d = await db(); check('xóa 1 câu ngân hàng; đề giữ nguyên 8 câu', d.exam_bank.length === 11 && d.exam_questions.filter(q => q.exam_id === ex.id).length === 8);
    for (const id of ['b3', 'b4']) await page.click(`[data-act=exBSel][data-id="${id}"]`);
    await page.click('[data-act=exBDelSel]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForTimeout(400);
    check('xóa nhiều câu đã chọn', (await db()).exam_bank.length === 9 && (await page.locator('.ex-selbar').count()) === 0);
    check('không có lỗi JS', errors.length === 0, errors.join(' | '));
  }, { name: 'exambank' });
};
