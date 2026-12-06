import { SEED } from './seed.mjs';
// Phòng thi thử: soạn đề (kiểm tra hợp lệ) → thi (quay lại sửa, "Chọn N") → nộp → hết giờ tự nộp khi tiếp tục → lịch sử → xóa
export default async ({ session }) => {
  await session(SEED, async ({ page, check, db, errors }) => {
    await page.waitForSelector('#view'); await page.click('#tabs [data-tab=more]');
    await page.click('[data-act=examOpen]'); await page.waitForSelector('[data-act=exNew]');
    check('Phòng thi thử mở được từ mục Khác, ban đầu trống', (await page.locator('#view').innerText()).includes('Chưa có đề thi nào'));
    // 1) soạn đề
    await page.click('[data-act=exNew]'); await page.waitForSelector('[data-ea=save]');
    await page.click('[data-ea=save]');
    check('thiếu tên đề → báo lỗi, chưa lưu', (await page.locator('.toast').innerText()).includes('tên đề') && (await db()).exams.length === 0);
    await page.fill('[data-f=title]', 'Đề thử N5'); await page.fill('[data-f=time_limit_min]', '5');
    await page.fill('[data-f=question][data-qi="0"]', 'Nước trong tiếng Nhật là gì?');
    await page.fill('[data-f=opt][data-qi="0"][data-oi="0"]', '火'); await page.fill('[data-f=opt][data-qi="0"][data-oi="1"]', '水');
    await page.click('[data-ea=optadd][data-qi="0"]');
    await page.fill('[data-f=opt][data-qi="0"][data-oi="2"]', '木');
    await page.click('[data-ea=save]');
    check('câu chưa chọn đáp án đúng → báo lỗi đúng câu', (await page.locator('.toast').innerText()).includes('Câu 1') && (await db()).exams.length === 0, await page.locator('.toast').innerText());
    await page.check('input[data-ea=tick][data-qi="0"][data-oi="1"]');
    await page.click('[data-ea=qadd]'); await page.fill('[data-f=question][data-qi="1"]', 'Chọn hai từ chỉ thời tiết');
    await page.click('[data-ea=optadd][data-qi="1"]'); await page.click('[data-ea=optadd][data-qi="1"]');
    for (const [i, t] of ['雨', '山', '雪', '川'].entries()) await page.fill(`[data-f=opt][data-qi="1"][data-oi="${i}"]`, t);
    await page.check('input[data-ea=tick][data-qi="1"][data-oi="0"]'); await page.check('input[data-ea=tick][data-qi="1"][data-oi="2"]');
    await page.click('input[data-ea=tick][data-qi="1"][data-oi="1"]');
    check('không tick được đáp án đúng thứ 3', !(await page.locator('input[data-ea=tick][data-qi="1"][data-oi="1"]').isChecked()) && (await page.locator('.toast').innerText()).includes('tối đa 2'));
    await page.fill('[data-f=explanation][data-qi="1"]', '雨 = mưa, 雪 = tuyết');
    await page.click('[data-ea=save]'); await page.waitForSelector('[data-act=exStart]');
    let d = await db(); const ex = d.exams[0], qs = d.exam_questions.filter(q => q.exam_id === ex.id).sort((a, b) => a.position - b.position);
    check('lưu đề: 1 đề, 2 câu, đúng thứ tự + đáp án + giờ', d.exams.length === 1 && ex.title === 'Đề thử N5' && ex.time_limit_min === 5 && qs.length === 2 && JSON.stringify(qs[0].correct) === '[1]' && JSON.stringify(qs[1].correct) === '[0,2]' && qs[1].explanation.startsWith('雨'), JSON.stringify([ex, qs]));
    check('danh sách đề hiện 2 câu · 5 phút', /2 câu · 5 phút/.test(await page.locator('#view').innerText()));
    // 2) sửa đề: lưu lại không nhân đôi câu
    await page.click('[data-act=exEdit]'); await page.waitForSelector('[data-ea=save]');
    check('mở sửa: nạp đủ dữ liệu', (await page.inputValue('[data-f=title]')) === 'Đề thử N5' && (await page.locator('.ex-q').count()) === 2 && (await page.locator('input[data-ea=tick]:checked').count()) === 3);
    await page.click('[data-ea=save]'); await page.waitForSelector('[data-act=exStart]'); d = await db();
    check('sửa + lưu lại: vẫn 1 đề, 2 câu', d.exams.length === 1 && d.exam_questions.length === 2);
    // 3) thi: chọn sai, quay lại sửa, nộp
    await page.click('[data-act=exStart]'); await page.waitForSelector('#ex-go'); await page.click('#ex-go'); await page.waitForSelector('.ex-opt');
    check('đồng hồ đếm ngược + gợi ý "Chọn 1 đáp án"', /^[0-5]:\d\d$/.test(await page.locator('#ex-time').innerText()) && (await page.locator('.full').innerText()).includes('Chọn 1 đáp án'));
    await page.click('.ex-opt[data-k="0"]'); await page.click('[data-ea=next]');
    check('câu 2 gợi ý "Chọn 2 đáp án"', (await page.locator('.full').innerText()).includes('Chọn 2 đáp án'));
    await page.click('.ex-opt[data-k="0"]');   // chỉ chọn 1/2 đáp án đúng → sẽ bị tính sai
    check('không báo đúng/sai khi đang làm', !(await page.locator('.full').innerText()).includes('Giải thích'));
    await page.click('[data-ea=goto][data-k="0"]'); await page.click('.ex-opt[data-k="1"]');
    check('quay lại đổi đáp án: chỉ còn 1 lựa chọn (radio)', (await page.locator('.ex-opt.on').count()) === 1 && (await page.locator('.ex-opt.on').getAttribute('data-k')) === '1');
    await page.click('[data-ea=submit]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForSelector('.result .score');
    check('kết quả 1/2 (câu 2 chỉ chọn thiếu → sai)', (await page.locator('.result .score').innerText()) === '1/2');
    check('xem lại: có ✔/✘ và giải thích', (await page.locator('.ex-rv.ok').count()) === 1 && (await page.locator('.ex-rv.bad').count()) === 1 && (await page.locator('.ex-rv.bad').innerText()).includes('雨 = mưa'));
    d = await db(); let a = d.exam_attempts[0];
    check('lịch sử lưu từng câu đã chọn', d.exam_attempts.length === 1 && a.score === 1 && a.total === 2 && a.exam_id === ex.id && a.timed_out === false && a.detail.length === 2 && JSON.stringify(a.detail[0].a) === '[1]' && JSON.stringify(a.detail[1].a) === '[0]' && JSON.stringify(a.detail[1].c) === '[0,2]', JSON.stringify(a));
    await page.click('.chip:has-text("Chỉ câu sai")'); check('lọc chỉ câu sai', (await page.locator('.ex-rv').count()) === 1);
    // 4) tạm thoát → hết giờ → tiếp tục thì tự nộp
    await page.click('.full [data-close]'); await page.waitForSelector('[data-act=exStart]');
    await page.click('[data-act=exStart]'); await page.click('#ex-go'); await page.waitForSelector('.ex-opt'); await page.click('.ex-opt[data-k="1"]');
    await page.click('[data-ea=leave]'); await page.waitForSelector('[data-act=exResume]');
    check('thoát giữa chừng: có banner "Bài đang làm dở" (1/2 câu)', (await page.locator('#view').innerText()).includes('đã trả lời 1/2'));
    await page.evaluate(() => { const r = LS.get('jp_exam_run'); r.deadline = Date.now() - 5000; r.started = Date.now() - 400000; LS.set('jp_exam_run', r); });
    await page.click('[data-act=exResume]'); await page.waitForSelector('.result .score');
    check('hết giờ → tự nộp, ghi "hết giờ"', (await page.locator('.result').innerText()).includes('hết giờ') && (await page.locator('.result .score').innerText()) === '1/2');
    d = await db(); a = d.exam_attempts[1];
    check('lưu timed_out + thời gian không vượt giới hạn 5 phút', d.exam_attempts.length === 2 && a.timed_out === true && a.duration_sec === 300 && a.limit_min === 5, JSON.stringify([a && a.timed_out, a && a.duration_sec]));
    check('xong bài thì không còn bài dở trong máy', await page.evaluate(() => LS.get('jp_exam_run', null) === null));
    // 5) lịch sử
    await page.click('.full [data-close]'); await page.waitForSelector('[data-act=exTab]'); await page.click('[data-act=exTab][data-tab=hist]');
    check('tab Lịch sử có 2 bài', (await page.locator('[data-act=exAttempt]').count()) === 2);
    await page.click('[data-act=exAttempt] >> nth=0'); await page.waitForSelector('.ex-rv');
    check('mở một bài cũ: thấy chi tiết từng câu', (await page.locator('.ex-rv').count()) === 2);
    await page.click('[data-ea=delattempt]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForTimeout(400);
    check('xóa một bài khỏi lịch sử', (await db()).exam_attempts.length === 1 && (await page.locator('[data-act=exAttempt]').count()) === 1);
    // 6) xóa đề: câu hỏi mất, lịch sử giữ lại
    await page.click('[data-act=exTab][data-tab=exams]'); await page.click('[data-act=exDel]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok'); await page.waitForTimeout(400);
    d = await db();
    check('xóa đề: bỏ câu hỏi, giữ lịch sử (exam_id = null, còn tên đề)', d.exams.length === 0 && d.exam_questions.length === 0 && d.exam_attempts.length === 1 && d.exam_attempts[0].exam_id === null && d.exam_attempts[0].exam_title === 'Đề thử N5');
    check('không có lỗi JS', errors.length === 0, errors.join(' | '));
  }, { name: 'exam' });
};
