import { SEED } from './seed.mjs';
// v3.95: Khác → Học bảng chữ cái (bảng, học theo hàng, thẻ ôn, luyện chọn / gõ, viết nét). Tiến độ chỉ ở localStorage.
const KEY = 'jpdic-kana-v1';
const open = async page => { await page.waitForSelector('#view'); await page.click('#tabs [data-tab=more]'); await page.click('[data-act=kana]'); await page.waitForSelector('.kn'); };
const tab = async (page, k) => { await page.click(`.kn-tabs [data-v=${k}]`); await page.waitForTimeout(60); };
const cur = page => page.evaluate(() => [...document.querySelectorAll('#paper .ch')].map(e => e.textContent).join(''));
const prog = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);

export default async ({ session }) => {
  await session(SEED, async ({ page, check, errors }) => {
    await open(page);
    // ── dữ liệu ──
    const d = await page.evaluate(() => ({
      n: KN_ITEMS.length, uniq: new Set(KN_ITEMS.map(i => i.ch)).size,
      dups: KN_ITEMS.filter(i => i.dup).map(i => i.ch).join(''),
      noStroke: KN_ITEMS.filter(i => ![...i.ch].every(c => WR_KANA.includes(c))).map(i => i.ch),
      kya: KN_BY.get('キャ')?.ro, wo: KN_BY.get('を').alt.join(), shi: KN_BY.get('シ').alt.join(),
      grp: ['basic', 'dak', 'yoon'].map(g => KN_ITEMS.filter(i => i.sc === 'hira' && i.grp === g).length).join('/') }));
    check('208 chữ (104 hiragana + 104 katakana), không trùng', d.n === 208 && d.uniq === 208, JSON.stringify(d));
    check('cơ bản 46 · đục 25 · ghép 33', d.grp === '46/25/33', d.grp);
    check('chỉ ぢ づ ヂ ヅ bị coi là trùng cách đọc', [...d.dups].sort().join('') === [...'ぢづヂヅ'].sort().join(''), d.dups);
    check('mọi chữ đều có dữ liệu nét (WR_KANA) để tập viết', d.noStroke.length === 0, d.noStroke.join(' '));
    check('katakana suy đúng: キャ=kya · シ gõ được si · を gõ được o', d.kya === 'kya' && d.shi === 'si' && d.wo === 'o', JSON.stringify(d));

    // ── tab Bảng ──
    check('bảng hiragana: 104 ô, 9 ô trống (ya·wa·n)', await page.locator('.kn-cell').count() === 104 && await page.locator('.kn-gap').count() === 9, `${await page.locator('.kn-cell').count()} / ${await page.locator('.kn-gap').count()}`);
    await page.click('[data-act=knSc][data-v=kata]');
    check('chuyển katakana: ô đầu là ア', (await page.locator('.kn-cell b').first().textContent()) === 'ア' && await page.locator('.kn-cell').count() === 104);
    await page.click('[data-act=knSc][data-v=hira]');
    await page.click('[data-act=knHide]');
    check('Ẩn romaji: chữ nhỏ bị ẩn', await page.evaluate(() => getComputedStyle(document.querySelector('.kn-cell small')).visibility === 'hidden'));
    await page.click('[data-act=knHide]');
    await page.click('.kn-cell[data-ch="を"]'); await page.waitForSelector('.sheet');
    const sh = await page.locator('.sheet').innerText();
    check('chạm を → hiện wo, ヲ, gõ được o', sh.includes('wo') && sh.includes('ヲ') && /gõ được: o/.test(sh), sh);
    await page.click('.sheet [data-close]'); await page.waitForTimeout(250);

    // ── tab Học: thẻ lật theo hàng ──
    await tab(page, 'learn');
    check('danh sách hàng: 11 + 5 + 11 = 27', await page.locator('[data-act=knRow]').count() === 27, String(await page.locator('[data-act=knRow]').count()));
    await page.click('[data-act=knRow][data-row=ka]'); await page.waitForSelector('#paper');
    let seen = [];
    for (let i = 0; i < 5; i++) { seen.push(await cur(page)); await page.click('#paper'); await page.waitForSelector('#yes'); await page.click('#yes'); await page.waitForTimeout(40); }
    await page.waitForSelector('.result');
    check('học hàng か: đủ 5 thẻ か き く け こ, kết thúc 100%', [...seen].sort().join('') === [...'かきくけこ'].sort().join('') && (await page.locator('.score').innerText()) === '100%', seen.join());
    let p = await prog(page);
    check('tiến độ lưu localStorage: か = [1 đúng, 0 sai, chuỗi 1]', p && JSON.stringify(p.st['か']) === '[1,0,1]', JSON.stringify(p));
    await page.click('.result [data-close]'); await page.waitForTimeout(300);
    // thẻ không nhớ: sai → xếp lại → đúng
    await page.click('[data-act=knRow][data-row=sa]'); await page.waitForSelector('#paper');
    const first = await cur(page); await page.click('#paper'); await page.click('#no'); await page.waitForTimeout(60);
    p = await prog(page);
    check('bấm Chưa nhớ → ghi 1 sai', JSON.stringify(p.st[first]) === '[0,1,0]', JSON.stringify(p.st[first]));
    for (let g = 0; g < 20 && !(await page.$('.result')); g++) { await page.click('#paper'); await page.waitForSelector('#yes'); await page.click('#yes'); await page.waitForTimeout(40); }
    check('thẻ sai được đưa lại: phiên có 5 thẻ gốc nhưng hỏi thêm ≥ 1 lần', (await page.locator('.result').innerText()).includes('Sai 1'));
    check('kết thúc có gợi ý chữ cần ôn + nút trắc nghiệm hàng', (await page.locator('.result').innerText()).includes(first) && await page.locator('#nxt').count() === 1);
    await page.click('.result [data-close]'); await page.waitForTimeout(300);
    check('chữ sai hiện "Ôn thẻ chữ khó" ở tab Học', (await page.locator('[data-act=knReview]').innerText()).includes('Ôn thẻ chữ đang học'));
    await tab(page, 'chart');
    check('ô か xanh (đang học), ô vừa sai đỏ (hay nhầm)', await page.locator('.kn-cell[data-ch="か"].st-learn').count() === 1 && await page.locator(`.kn-cell[data-ch="${first}"]`).evaluate(e => e.className.includes('st-learn') || e.className.includes('st-hard')));

    // ── tab Luyện ──
    await tab(page, 'drill');
    const ask = async mode => {   // trả lời đúng mọi câu bằng cách tra bảng; trả về số câu đã làm
      let n = 0;
      for (let g = 0; g < 100 && !(await page.$('.result')); g++) {
        await page.waitForSelector('#paper');
        const info = await page.evaluate(() => ({ q: [...document.querySelectorAll('#paper .ch')].map(e => e.textContent).join(''), sc: document.querySelector('.corner').textContent }));
        if (mode === 'type') {
          const a = await page.evaluate(([q, alt]) => { const it = KN_BY.get(q); return alt && it.alt.length ? it.alt[0] : it.ro; }, [info.q, n % 2 === 0]);
          await page.fill('#ti', a); await page.keyboard.press('Enter');
        } else {
          const ans = await page.evaluate(([q, rev, sc]) => rev ? KN_ITEMS.find(i => i.ro === q && !i.dup && i.sc === (sc === 'Hiragana' ? 'hira' : 'kata')).ch : KN_BY.get(q).ro, [info.q, mode === 'rpick', info.sc]);
          const opts = await page.locator('.opt').allInnerTexts();
          if (new Set(opts).size !== 4 || !opts.includes(ans)) throw new Error(`đáp án sai: ${info.q} → ${opts} / ${ans}`);
          await page.locator('.opt', { hasText: ans }).evaluateAll((els, a) => els.find(e => e.textContent === a).click(), ans);
        }
        n++; await page.waitForTimeout(30);
        const go = await page.$('#go'); if (go) await go.click();
      }
      return n;
    };
    check('tab Luyện có chọn giới hạn thời gian (mặc định Không giới hạn)', await page.locator('[data-act=knLim].on').innerText() === 'Không giới hạn');
    await page.click('[data-act=knMode][data-v=pick]'); await page.click('[data-act=knN][data-v="10"]'); await page.click('[data-act=knStart]');
    await page.waitForSelector('#tm'); await page.waitForTimeout(450);
    const tmTxt = await page.locator('#tm').innerText();
    check('có đồng hồ chạy từng câu (không có thanh giới hạn khi "Không giới hạn")', /^\d\.\ds$/.test(tmTxt) && tmTxt !== '0.0s' && await page.locator('#tmbar').count() === 0, tmTxt);
    let n = await ask('pick');
    check('Chữ → chọn romaji: 10 câu đúng hết = 100%', n === 10 && (await page.locator('.score').innerText()) === '100%', `${n}`);
    const sum = await page.locator('#tm-sum').innerText();
    p = await prog(page);
    const tms = Object.values(p.tm || {});
    check('kết quả hiện tốc độ trung bình + chữ chậm nhất; mỗi chữ đúng được ghi thời gian', /Tốc độ trung bình \d+\.\d giây mỗi chữ · chậm nhất/.test(sum) && tms.length === 10 && tms.every(t => t.length === 3 && t[0] === 1 && t[1] > 0 && t[2] === t[1]), sum + JSON.stringify(p.tm));
    const tmCh = Object.keys(p.tm)[0];
    await page.click('.result [data-close]'); await page.waitForTimeout(300);
    await tab(page, 'chart'); await page.click(`.kn-cell[data-ch="${tmCh}"]`); await page.waitForSelector('.sheet');
    check('chi tiết chữ hiện tốc độ nhận diện', /Tốc độ nhận diện: trung bình \d+\.\d giây · nhanh nhất \d+\.\d giây \(1 lần\)/.test(await page.locator('.sheet').innerText()));
    await page.click('.sheet [data-close]'); await page.waitForTimeout(250); await tab(page, 'drill');
    await page.click('[data-act=knMode][data-v=rpick]'); await page.click('[data-act=knStart]');
    n = await ask('rpick');
    check('Romaji → chọn chữ: 4 phương án khác nhau, có đáp án đúng; 10 câu 100%', n === 10 && (await page.locator('.score').innerText()) === '100%', `${n}`);
    await page.click('.result [data-close]'); await page.waitForTimeout(300);
    await page.click('[data-act=knMode][data-v=type]'); await page.click('[data-act=knDsc][data-v=both]'); await page.click('[data-act=knScope][data-v=all]'); await page.click('[data-act=knN][data-v="20"]');
    check('cả hai + tất cả: báo 208 chữ', (await page.locator('.kn').innerText()).includes('208 chữ'));
    await page.click('[data-act=knStart]');
    n = await ask('type');
    check('Gõ romaji (nhận cả cách gõ khác si/tu/hu…): 20 câu 100%', n === 20 && (await page.locator('.score').innerText()) === '100%', `${n}`);
    // gõ sai + bỏ qua
    await page.click('.result [data-close]'); await page.waitForTimeout(300);
    await page.click('[data-act=knStart]'); await page.waitForSelector('#ti');
    const q1 = await cur(page); await page.fill('#ti', 'zzz'); await page.keyboard.press('Enter');
    check('gõ sai → báo đáp án đúng', (await page.locator('#fb').innerText()).includes('Đáp án'), await page.locator('#fb').innerText());
    p = await prog(page); check('gõ sai được ghi vào tiến độ', p.st[q1] && p.st[q1][1] >= 1, JSON.stringify(p.st[q1]));
    await page.locator('.full').last().locator('.studybar [data-close]').click(); await page.waitForTimeout(300);
    check('đóng phiên → quay lại màn Bảng chữ cái, giữ tab Luyện', await page.locator('.kn-tabs .chip.on').innerText() === 'Luyện');

    // ── giới hạn thời gian: hết giờ tính sai, hiện đáp án, không ghi tốc độ ──
    await page.click('[data-act=knMode][data-v=pick]'); await page.click('[data-act=knDsc][data-v=hira]'); await page.click('[data-act=knScope][data-v=basic]'); await page.click('[data-act=knLim][data-v="3"]'); await page.click('[data-act=knStart]');
    await page.waitForSelector('#tmbar'); const lq = await cur(page); const tmBefore = JSON.stringify((await prog(page)).tm[lq] || null);
    await page.waitForTimeout(3600);
    check('hết 3 giây: báo Hết giờ + đáp án, ô đúng được tô, các ô khóa', (await page.locator('#fb').innerText()).includes('Hết giờ') && await page.locator('.opt.right').count() === 1 && await page.locator('.opt:not(:disabled)').count() === 0, await page.locator('#fb').innerText());
    p = await prog(page);
    check('hết giờ → ghi 1 sai, không ghi thêm thời gian cho chữ đó', p.st[lq] && p.st[lq][1] >= 1 && JSON.stringify(p.tm[lq] || null) === tmBefore, JSON.stringify(p.st[lq]));
    await page.locator('.full').last().locator('.studybar [data-close]').click(); await page.waitForTimeout(300);
    check('giới hạn thời gian được nhớ', await page.locator('[data-act=knLim].on').innerText() === '3 giây');
    await page.click('[data-act=knLim][data-v="0"]');

    // ── tab Viết (giả dữ liệu nét để không cần mạng) ──
    await page.evaluate(() => { wrLoadChar = async () => [[[20, 20], [80, 20], [80, 80]]]; });
    await tab(page, 'write');
    await page.click('[data-act=knWriteRow][data-row=a]'); await page.waitForSelector('.wr-cv');
    check('Viết hàng あ: có khung viết + gợi ý romaji "a"', (await page.locator('.wr-q').innerText()).includes('a') && await page.locator('.wr-cv').count() === 1);
    await page.locator('.full').last().locator('.studybar [data-close]').click(); await page.waitForTimeout(300);
    await tab(page, 'chart');
    await page.click('[data-act=knSc][data-v=kata]'); await page.click('.kn-cell[data-ch="キャ"]'); await page.waitForSelector('.sheet');
    await page.click('#kn-w'); await page.waitForSelector('.wr-cv');
    check('từ ô chữ → Tập viết nét: âm ghép キャ có 2 ô chữ', await page.locator('.wr-slots > *').count() === 2, String(await page.locator('.wr-slots > *').count()));
    await page.locator('.full').last().locator('.studybar [data-close]').click(); await page.waitForTimeout(300);

    // ── thiếu dữ liệu nét → cho bỏ qua ──
    await page.evaluate(() => { wrLoadChar = async () => ({ s: 'offline' }); });
    await tab(page, 'write'); await page.click('[data-act=knWriteRow][data-row=ka]'); await page.waitForSelector('#go');
    check('thiếu nét (offline): báo cần mạng + nút Bỏ qua', (await page.locator('#wr').innerText()).includes('cần mạng'));
    await page.locator('.full').last().locator('.studybar [data-close]').click(); await page.waitForTimeout(300);

    // ── lưu cấu hình, tải lại trang ──
    const before = await prog(page);
    await page.reload(); await open(page);
    check('tải lại trang: nhớ tab đang dùng (Viết) và tiến độ', (await page.locator('.kn-tabs .chip.on').innerText()) === 'Viết' && JSON.stringify((await prog(page)).st) === JSON.stringify(before.st));
    // ── xóa tiến độ ──
    await tab(page, 'chart'); await page.click('[data-act=knReset]'); await page.click('#cf-ok'); await page.waitForTimeout(250);
    p = await prog(page);
    check('Xóa tiến độ: không còn chữ nào có trạng thái', Object.keys(p.st).length === 0 && await page.locator('.kn-cell.st-learn, .kn-cell.st-hard, .kn-cell.st-known').count() === 0);
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'kana' });

  // ── giao diện điện thoại ──
  await session(SEED, async ({ page, check, errors }) => {
    await open(page);
    const m = await page.evaluate(() => { const k = document.querySelector('.kn'), cs = [...document.querySelectorAll('.kn-cell')].map(e => e.getBoundingClientRect()); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, minW: Math.min(...cs.map(r => r.width)), right: Math.max(...cs.map(r => r.right)) }; });
    check('390px: bảng không tràn ngang, ô đủ rộng để chạm (≥ 44px)', m.sw <= m.cw && m.right <= 390 && m.minW >= 44, JSON.stringify(m));
    await tab(page, 'drill'); await page.waitForTimeout(100);
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    check('390px: tab Luyện không tràn ngang', o.sw <= o.cw, JSON.stringify(o));
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'kana-mobile', viewport: { width: 390, height: 844 } });

  // ── localStorage hỏng / bị chặn ──
  await session(SEED, async ({ page, check, errors }) => {
    await page.evaluate(k => localStorage.setItem(k, '{hỏng'), KEY);
    await open(page);
    check('dữ liệu hỏng: vẫn mở được, mọi ô là "chưa học"', await page.locator('.kn-cell').count() === 104 && await page.locator('.kn-cell.st-known, .kn-cell.st-hard, .kn-cell.st-learn').count() === 0);
    await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ st: { 'あ': [1, 'x', 3], 'ZZ': [9, 9, 9], 'い': [5, 0, 5] }, cfg: { tab: 'hack', n: 7 } })), KEY);
    await page.reload(); await open(page);
    await page.evaluate(k => { const j = JSON.parse(localStorage.getItem(k)); j.tm = { 'あ': [1, 'x', 3], 'い': [2, 3000, 1000], 'ZZ': [1, 1, 1], 'う': [0, 0, 0], 'え': [1, -5, 1] }; j.cfg.lim = 7; localStorage.setItem(k, JSON.stringify(j)); }, KEY);
    await page.reload(); await open(page);
    const tmv = await page.evaluate(() => Object.keys(knP().tm).join() + '|' + KN.lim);
    check('thời gian hỏng bị loại (chỉ giữ い), giới hạn lạ (7) bị bỏ', tmv === 'い|0', tmv);
    check('giá trị lạ bị loại, giá trị hợp lệ giữ nguyên (い đã nhớ)', await page.locator('.kn-cell[data-ch="い"].st-known').count() === 1 && await page.locator('.kn-cell[data-ch="あ"].st-known').count() === 0);
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'kana-corrupt' });
};
