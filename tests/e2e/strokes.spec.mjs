import { SEED } from './seed.mjs';
// Thứ tự nét kanji (KanjiVG + dmak): tự tải ở nền, nút "Tải toàn bộ nét cho thẻ" chỉ tải thẻ còn thiếu, hoạt ảnh, offline
const KANJI = ['本', '語', '校'];                                       // 0672c, 08a9e, 06821
const addKanji = (page, chars) => page.evaluate(cs => { for (const ch of cs) S.cards.push({ ...S.cards[2], id: uuid7(), character: ch, meaning_vi: ch }); reindex(); }, chars);
const have = (page, code) => page.evaluate(c => KVG.have.has(c), code);

export default async ({ session }) => {
  await session(SEED, async ({ page, check, errors, wait }) => {
    const reqs = []; page.on('request', r => { const m = /\/data\/kanjivg\/([0-9a-f]{5})\.svg/.exec(r.url()); if (m) reqs.push(m[1]); });
    await page.waitForSelector('#view');

    // 1) Thẻ kanji có sẵn trong tài khoản (日) được tải trước ở nền, không cần bấm gì
    await page.waitForFunction(() => KVG.have.has('065e5'), null, { timeout: 8000 });
    check('tự tải nét của thẻ kanji có sẵn (日) ở nền', await have(page, '065e5'));
    check('chỉ tải đúng chữ kanji trong tài khoản (không tải thẻ từ vựng/hiragana)', reqs.length === 1 && reqs[0] === '065e5', reqs.join(','));
    check('dữ liệu nằm trong kho riêng (không gắn với phiên bản app)', await page.evaluate(async () => { const c = await caches.open(KVG.CACHE); return !!(await c.match('data/kanjivg/065e5.svg')) && (await caches.keys()).includes('jpdic-kanjivg-v1'); }));

    // 2) Thêm thẻ kanji mới nhưng mạng lỗi → không tải được; sau đó nút "Tải toàn bộ nét" chỉ tải 3 thẻ còn thiếu, không tải lại 日
    await page.route('**/data/kanjivg/**', r => r.abort());
    await addKanji(page, KANJI); await wait(2600);
    check('mạng lỗi: thẻ mới chưa có nét, app vẫn chạy', !(await have(page, '0672c')) && errors.length === 0, errors.join('|'));
    await page.unroute('**/data/kanjivg/**');
    reqs.length = 0;
    await page.click('#tabs [data-tab=more]'); await page.waitForSelector('#kvgsub');
    const sub1 = await page.locator('#kvgsub').innerText();
    check('dòng "Tải toàn bộ nét cho thẻ" cho biết còn thiếu 3 thẻ', /1\/4/.test(sub1) && /còn 3 thẻ/.test(sub1), sub1);
    await page.click('[data-act=kvgAll]'); await page.waitForSelector('#kvg-msg');
    await page.waitForFunction(() => /^Đã tải 3 chữ/.test(document.querySelector('#kvg-msg')?.textContent || ''), null, { timeout: 8000 });
    check('bấm nút: tải đúng 3 chữ còn thiếu, bỏ qua thẻ đã tải (日)', reqs.slice().sort().join(',') === '06821,0672c,08a9e'.split(',').sort().join(','), reqs.join(','));
    check('đã tải đủ 4 thẻ', (await Promise.all(['065e5', '0672c', '08a9e', '06821'].map(c => have(page, c)))).every(Boolean));
    await page.click('#kvg-x');
    check('dòng trạng thái cập nhật: đã đủ nét cho 4 thẻ', /Đã đủ nét cho 4 thẻ/.test(await page.locator('#kvgsub').innerText()));
    reqs.length = 0; await page.click('[data-act=kvgAll]'); await wait(300);
    check('bấm lại khi đã đủ: không tải gì thêm', reqs.length === 0 && !(await page.$('#kvg-msg')));

    // 3) Chữ KanjiVG không có (U+9FFF): ghi nhận "không có dữ liệu", không hỏi lại
    await addKanji(page, ['鿿']); await page.waitForFunction(() => KVG.missing.has('09fff'), null, { timeout: 8000 });
    reqs.length = 0; await page.evaluate(() => { reindex(); }); await wait(2200);
    check('chữ không có trong KanjiVG chỉ hỏi máy chủ một lần', reqs.length === 0, reqs.join(','));
    check('tóm tắt nêu rõ thẻ không có dữ liệu', /1 thẻ không có dữ liệu/.test(await page.evaluate(() => kvgSummary())));

    // 4) Hộp thoại xem thứ tự nét (dmak)
    await page.evaluate(() => openCardDetail(S.cards[2].id));
    await page.click('[data-act=kvgView]'); await page.waitForSelector('.kvg-stage svg.dmak-svg', { timeout: 8000 });
    const strokes = () => page.locator('.kvg-stage svg path').count().then(n => n - 2);                 // trừ 2 đường kẻ lưới
    await page.waitForFunction(() => /Nét 4\/4/.test(document.querySelector('.kvg-wrap + p')?.textContent || ''), null, { timeout: 10000 });
    check('日 vẽ đủ 4 nét', await strokes() === 4, String(await strokes()));
    await page.click('[id$="-r"]'); check('⏮ về đầu: xóa hết nét', await strokes() === 0, String(await strokes()));
    await page.click('[id$="-n"]'); await page.click('[id$="-n"]'); await wait(300);
    check('"1 nét ▶" thêm từng nét một', await strokes() === 2, String(await strokes()));
    await page.click('[id$="-p"]'); check('"◀ 1 nét" lùi một nét', await strokes() === 1, String(await strokes()));
    check('mặc định hiện số thứ tự nét (như Mazii)', (await page.locator('.kvg-stage svg text').count()) === 1);
    // Tô màu từng nét kiểu Mazii: bảng màu xoay vòng, số cùng màu với nét
    await page.click('[id$="-a"]');
    await page.waitForFunction(() => document.querySelectorAll('.kvg-stage svg path').length === 6 && document.querySelectorAll('.kvg-stage svg text').length === 4, null, { timeout: 10000 });
    const look = () => page.evaluate(() => { const ps = [...document.querySelectorAll('.kvg-stage svg path')].slice(2), ts = [...document.querySelectorAll('.kvg-stage svg text')];
      return { s: ps.map(p => getComputedStyle(p).stroke), t: ts.map(t => getComputedStyle(t).fill), w: ps.map(p => p.getAttribute('stroke-width')) }; });
    let L = await look();
    check('↻ viết lại đủ 4 nét', L.s.length === 4, JSON.stringify(L));
    check('mỗi nét một màu theo bảng của Mazii (xanh, đỏ, …, xanh lá)', L.s[0] === 'rgb(19, 113, 226)' && L.s[1] === 'rgb(230, 95, 80)' && L.s[3] === 'rgb(49, 204, 102)' && new Set(L.s).size === 4, L.s.join(' | '));
    check('số thứ tự nét cùng màu với nét', L.t.length === 4 && L.t.every((c, i) => c === L.s[i]), L.t.join(' | '));
    check('nét dày 3 như Mazii', L.w.every(w => w === '3'), L.w.join(','));
    await page.uncheck('[id$="-m"]');
    // chờ nét cuối vẽ xong và đổi từ màu nhấn (đang vẽ) sang màu nét — máy bận có thể mất vài giây
    await page.waitForFunction(() => { const ps = [...document.querySelectorAll('.kvg-stage svg path')].slice(2); return ps.length === 4 && new Set(ps.map(p => getComputedStyle(p).stroke)).size === 1; }, null, { timeout: 15000 }).catch(() => { });
    L = await look();
    check('tắt "Tô màu từng nét": mọi nét một màu', L.s.length === 4 && new Set(L.s).size === 1, L.s.join(' | '));
    check('nhớ lựa chọn hiển thị', JSON.stringify(await page.evaluate(() => kvgOpt())) === '{"num":true,"color":false,"speed":1}');
    // Tốc độ phát: đo thời gian tới khi bắt đầu nét 4 ở 0.5× và 2× (lý thuyết chậm gấp 4)
    const timeTo4 = async v => { await page.click(`.kvg-speed [data-v="${v}"]`); const t = Date.now();
      await page.waitForFunction(() => /Nét 4\/4/.test(document.querySelector('.kvg-wrap + p')?.textContent || ''), null, { timeout: 20000 }); return Date.now() - t; };
    const fast = await timeTo4('2'), slow = await timeTo4('0.5');
    check('tốc độ 0.5× chậm hơn rõ so với 2×', slow > fast * 2.5, `${slow}ms / ${fast}ms`);
    check('nút tốc độ đang chọn được đánh dấu, lựa chọn được nhớ', await page.locator('.kvg-speed .chip.on').innerText() === '0.5×' && (await page.evaluate(() => kvgOpt().speed)) === 0.5);
    await page.evaluate(() => LS.set('jp_kvg_opt', { speed: 99 }));
    check('tốc độ lạ trong bộ nhớ → về 1×', await page.evaluate(() => kvgOpt().speed) === 1);
    await page.click('.kvg-speed [data-v="1"]');
    await page.check('[id$="-m"]');
    await page.click('.scrim [data-close], .scrim', { position: { x: 5, y: 5 } }).catch(() => { });

    // 5) Offline: chữ đã tải vẫn xem được; chữ chưa tải báo rõ cần mạng
    await page.evaluate(() => { document.querySelectorAll('.scrim').forEach(e => e.remove()); });
    await page.context().setOffline(true);
    await addKanji(page, ['水']);                                                                      // 水 (06c34) chưa tải
    await page.evaluate(() => openCardDetail(S.cards[S.cards.length - 1].id)); await page.click('[data-act=kvgView]'); await page.waitForSelector('.kvg-wrap + p');
    await page.waitForFunction(() => /cần mạng/.test(document.querySelector('.kvg-wrap + p')?.textContent || ''), null, { timeout: 5000 });
    check('offline + chưa tải: báo "cần mạng để tải lần đầu"', true);
    await page.evaluate(() => { document.querySelectorAll('.scrim').forEach(e => e.remove()); openCardDetail(S.cards[2].id); });
    await page.click('[data-act=kvgView]'); await page.waitForSelector('.kvg-stage svg.dmak-svg', { timeout: 8000 });
    check('offline + đã tải: vẫn xem được nét 日', await page.locator('.kvg-stage svg path').count() >= 3);
    await page.context().setOffline(false);
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'thứ tự nét kanji' });

  // Số nét lấy từ KanjiVG thay vì nhập tay
  await session(SEED, async ({ page, check, errors }) => {
    await page.waitForSelector('#view'); await page.waitForFunction(() => KSTROKES && KSTROKES.size > 6000, null, { timeout: 8000 });
    const sc = () => page.$eval('#cf [name=stroke_count]', e => e.value);
    await page.click('#tabs [data-tab=cards]'); await page.click('.fab'); await page.waitForSelector('#cf');
    await page.fill('#cf [name=character]', '曜'); await page.waitForFunction(() => document.querySelector('#cf [name=stroke_count]').value === '18', null, { timeout: 5000 }).catch(() => { });
    check('thêm thẻ: gõ 曜 → ô Số nét tự điền 18', await sc() === '18', await sc());
    await page.fill('#cf [name=character]', '日本'); await page.waitForTimeout(300);
    check('đổi thành từ ghép 日本 → bỏ số tự điền (cột chỉ lưu 1 số)', await sc() === '', await sc());
    await page.fill('#cf [name=character]', '鿿'); await page.waitForTimeout(300);
    check('chữ ngoài KanjiVG → để trống', await sc() === '', await sc());
    await page.evaluate(() => { const e = document.querySelector('#cf [name=stroke_count]'); e.value = '7'; e.dispatchEvent(new Event('input', { bubbles: true })); });   // ô chỉ hiện ở loại kanji — gõ tay trực tiếp await page.fill('#cf [name=character]', '日'); await page.waitForTimeout(300);
    check('ô Số nét đã nhập tay thì giữ nguyên', await sc() === '7', await sc());
    await page.evaluate(() => document.querySelectorAll('.scrim').forEach(e => e.remove()));
    const row = async ch => { await page.evaluate(ch => { document.querySelectorAll('.scrim').forEach(e => e.remove()); const c = { ...S.cards[2], id: uuid7(), type: 'vocab', character: ch, stroke_count: null, meaning_vi: ch }; S.cards.push(c); reindex(); openCardDetail(c.id); }, ch);
      await page.waitForSelector('.sheet'); const t = await page.locator('.scrim:last-child .sheet').innerText(); const m = /Số nét\s*\n?\s*([^\n]+)/.exec(t); return m ? m[1].trim() : ''; };
    check('chi tiết từ ghép 日本: "4 - 5" (không cộng tổng)', await row('日本') === '4 - 5', await row('日本'));
    check('chi tiết 曜日: "18 - 4"', await row('曜日') === '18 - 4');
    check('chi tiết 食べる: chỉ tính kanji → "9"', await row('食べる') === '9');
    check('thẻ cũ chưa nhập số nét vẫn hiện số từ KanjiVG', await page.evaluate(() => strokeText({ ...S.cards[2], stroke_count: null })) === 4);
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'số nét từ KanjiVG' });
};
