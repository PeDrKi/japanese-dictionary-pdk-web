import { SEED } from './seed.mjs';
// Luyện viết (js/write.js): chọn độ khó trước khi ôn, chấm nét theo thứ tự KanjiVG, ghi lượt ôn vào SRS
const strokesOf = (page, ch) => page.evaluate(c => WR_MEM.get(c).map(r => r.filter((_, i) => i % 3 === 0 || i === r.length - 1)), ch);
async function stroke(page, s) {
  const b = await page.locator('.wr-cv').boundingBox(), X = q => [b.x + q[0] / 109 * b.width, b.y + q[1] / 109 * b.height];
  await page.mouse.move(...X(s[0])); await page.mouse.down();
  for (const q of s.slice(1)) await page.mouse.move(...X(q));
  await page.mouse.up();
}
// Mở Ôn tập → Luyện viết → chọn độ khó → bắt đầu với các thẻ thuộc loại `type`
async function start(page, level, type) {
  await page.click('#tabs [data-tab=study]'); await page.waitForSelector('[data-act=scSet][data-k=mode][data-v=write]');
  await page.click('[data-act=scSet][data-k=mode][data-v=write]');
  await page.evaluate(t => { SC.source = 'all'; SC.type = t; render(); }, type);
  await page.click(`[data-act=scSet][data-k=wlevel][data-v=${level}]`);
  await page.click('[data-act=scStart]'); await page.waitForSelector('.wr-cv', { timeout: 8000 });
}
const txt = (page, s) => page.locator(s).innerText();

export default async ({ session }) => {
  await session(SEED, async ({ page, check, db, errors, wait }) => {
    await page.waitForSelector('#view');
    await page.click('#tabs [data-tab=study]'); await page.click('[data-act=scSet][data-k=mode][data-v=write]');
    check('Ôn tập có kiểu "Luyện viết" và chọn được 3 độ khó trước khi bắt đầu',
      (await page.locator('[data-act=scSet][data-k=wlevel]').count()) === 3 && /Luyện viết · Dễ/.test(await txt(page, '.sumcard')), await txt(page, '.sumcard'));

    // Trung bình: viết đúng 4 nét của 日 → tự chấm khi đủ nét, ghi 1 lượt "đúng"
    await start(page, 'mid', 'kanji');
    check('đề hiện nghĩa + cách đọc, không lộ chữ', /ngày, mặt trời/.test(await txt(page, '.wr-q')) && !/日/.test(await txt(page, '.wr-q')));
    const S = await strokesOf(page, '日');
    for (const s of S) await stroke(page, s);
    await wait(400);
    check('Trung bình: đủ 4 nét thì tự chấm, báo đúng hết', /Đúng chữ/.test(await txt(page, '.wr-msg')), await txt(page, '.wr-msg'));
    check('thanh tiến độ cập nhật ✓ 1 ngay khi chấm', /✓ 1/.test(await txt(page, '.studybar')), await txt(page, '.studybar'));
    await page.keyboard.press('Enter'); await page.waitForSelector('.result'); await wait(600);
    let d = await db();
    check('ghi 1 lượt ôn "đúng" cho thẻ 日', d.study_sessions.length === 1 && d.study_sessions[0].result === 'correct', JSON.stringify(d.study_sessions));
    await page.click('.result [data-close]'); await wait(300);

    // Dễ: viết nét 3 khi đang cần nét 2 → bị chặn; viết đúng mới đi tiếp. Có lỗi → tính "chưa nhớ"
    await start(page, 'easy', 'kanji');
    await stroke(page, S[0]); await stroke(page, S[2]);
    check('Dễ: nét sai bị chặn, vẫn 1/4 và báo sai thứ tự', /1 \/ 4/.test(await txt(page, '.wr-prog')) && /sai thứ tự/.test(await txt(page, '.wr-msg')), await txt(page, '.wr-msg'));
    await page.keyboard.press('Control+z');
    await stroke(page, S[1]); await stroke(page, S[2]); await stroke(page, S[3]); await wait(400);
    check('Dễ: viết lại đúng thì đi tiếp đến hết chữ', /Đúng chữ/.test(await txt(page, '.wr-msg')));
    d = await db();
    check('Dễ: đã viết sai một lần → ghi "chưa nhớ"', d.study_sessions.length === 2 && d.study_sessions[1].result === 'incorrect', JSON.stringify(d.study_sessions.map(x => x.result)));
    // chọn 1 nét trong danh sách kết quả, rồi xem đáp án và chọn nét chuẩn
    await page.click('.wr-log button[data-i="1"]');
    check('chọn nét trong danh sách kết quả', (await page.locator('.wr-log button.on').count()) === 1);
    await page.click('[data-w=ans]'); await wait(200);
    check('Đáp án: danh sách đổi thành 4 nét chuẩn', (await page.locator('.wr-log button').count()) === 4 && /^Nét 1$/.test(await txt(page, '.wr-log button >> nth=0')));
    await page.click('[data-w=ans]');
    await page.keyboard.press('Escape'); await wait(300);

    // Khó: không lộ số nét, không tự chấm; Enter để chấm. Xem đáp án trước khi chấm → tính "chưa nhớ"
    await start(page, 'hard', 'kanji');
    for (const s of S) await stroke(page, s);
    check('Khó: không cho biết số nét và không tự chấm', (await txt(page, '.wr-prog')) === '4 nét' && !/Đúng/.test(await txt(page, '.wr-msg')), await txt(page, '.wr-prog'));
    await page.keyboard.press('Enter'); await wait(300);
    check('Khó: Enter để chấm', /Đúng chữ/.test(await txt(page, '.wr-msg')));
    await page.keyboard.press('Escape'); await wait(300);
    await start(page, 'hard', 'kanji');
    await page.click('[data-w=ans]'); await page.click('[data-w=ans]');
    for (const s of S) await stroke(page, s);
    await page.keyboard.press('Enter'); await wait(500);
    d = await db();
    check('xem đáp án trước khi chấm → ghi "chưa nhớ" dù viết đúng', d.study_sessions.at(-1).result === 'incorrect', JSON.stringify(d.study_sessions.map(x => x.result)));
    await page.keyboard.press('Escape'); await wait(300);

    // Từ nhiều chữ (食べる): viết lần lượt từng chữ, "Chữ tiếp ›"
    await start(page, 'mid', 'vocab');
    const first = await page.evaluate(() => document.querySelector('.wr-q .mn').textContent);
    if (first !== 'ăn') { for (const s of await strokesOf(page, '水')) await stroke(page, s); await wait(300); await page.keyboard.press('Enter'); await page.waitForSelector('.wr-slots', { timeout: 8000 }); }
    check('từ nhiều chữ: có ô cho từng chữ (食 べ る)', (await page.locator('.wr-slots span').count()) === 3);
    for (const s of await strokesOf(page, '食')) await stroke(page, s);
    await wait(300);
    check('chấm xong chữ đầu → nút "Chữ tiếp ›"', (await txt(page, '[data-w=next]')) === 'Chữ tiếp ›');
    await page.keyboard.press('Enter'); await wait(200);
    for (const ch of ['べ', 'る']) { for (const s of await strokesOf(page, ch)) await stroke(page, s); await wait(300); if (ch === 'べ') await page.keyboard.press('Enter'); }
    check('viết đủ 3 chữ → chấm cả từ', /Đúng chữ/.test(await txt(page, '.wr-msg')) && (await txt(page, '[data-w=next]')) === 'Tiếp ›');
    check('không có lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'luyện viết' });

  // Mất mạng, chưa từng tải nét → báo rõ, cho bỏ qua mà không tính sai
  await session(SEED, async ({ page, check, db, errors, wait }) => {
    await page.route('**/data/kanjivg/**', r => r.abort());
    await page.waitForSelector('#view');
    await page.click('#tabs [data-tab=study]'); await page.click('[data-act=scSet][data-k=mode][data-v=write]');
    await page.evaluate(() => { SC.source = 'all'; SC.type = 'kanji'; render(); });
    await page.click('[data-act=scStart]'); await page.waitForSelector('#wr .card', { timeout: 8000 });
    check('không tải được nét: báo rõ và có nút Bỏ qua', /Chưa có dữ liệu nét/.test(await page.locator('#wr').innerText()));
    await page.click('#go'); await wait(500);
    check('bỏ qua không ghi lượt ôn', (await db()).study_sessions.length === 0);
    check('không có lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'luyện viết offline' });
};
