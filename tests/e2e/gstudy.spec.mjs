import { SEED } from './seed.mjs';
// Ôn ngữ pháp: 4 kiểu; ghép thẻ ↔ mẫu dùng chữ trong thẻ của thư viện
const G = (n, o) => ({ id: `g0000000-0000-4000-8000-${String(n).padStart(12, '0')}`, user_id: '11111111-1111-4111-8111-111111111111', version: 1, created_at: `2026-02-0${n}T00:00:00Z`, updated_at: `2026-02-0${n}T00:00:00Z`, ...o });
const GSEED = { ...SEED, grammar_points: [
  G(1, { title: '〜てから', meaning_vi: 'Sau khi làm A thì làm B', structure: 'V-て + から', jlpt_level: 'N5', examples: '食べてから、寝ます。| Sau khi ăn thì ngủ.\nお風呂に入ってから、水を飲みます。| Tắm xong rồi uống nước.' }),
  G(2, { title: '〜ながら', meaning_vi: 'Vừa… vừa…', structure: 'V-ます + ながら', jlpt_level: 'N4', examples: '水を飲みながら、本を読みます。| Vừa uống nước vừa đọc sách.' }),
  G(3, { title: '〜たり〜たり', meaning_vi: 'Lúc thì… lúc thì…', jlpt_level: 'N4', examples: '' }),
  G(4, { title: '〜ために', meaning_vi: 'Để (mục đích)', jlpt_level: 'N3', examples: '日本へ行くために、勉強します。| Học để đi Nhật.' }),
] };
export default async ({ session }) => {
  await session(GSEED, async ({ page, check, errors }) => {
    await page.waitForSelector('#view');
    check('grammarCards: mẫu ながら khớp thẻ 水 vì ví dụ chứa chữ 水', await page.evaluate(() => { const g = S.grammar_points.find(x => x.title === '〜ながら'); return grammarCards(g).some(c => c.character === '水'); }));
    // mở cấu hình từ tab Ngữ pháp
    await page.click('#tabs [data-tab=grammar]'); await page.waitForSelector('[data-act=gStudyOpen]'); await page.click('[data-act=gStudyOpen]');
    await page.waitForSelector('[data-act=gsGo]');
    // 1) trắc nghiệm mẫu↔nghĩa
    await page.click('[data-act=gsSet][data-v=quiz]'); await page.click('[data-act=gsGo]'); await page.waitForSelector('.gs-opt');
    check('quiz: 4 đáp án (3 mẫu khác + đáp án đúng)', (await page.locator('.gs-opt').count()) === 4);
    const rightText = await page.evaluate(() => { const t = document.querySelector('.full .jp').textContent.trim(); return S.grammar_points.find(g => g.title === t).meaning_vi; });
    await page.locator('.gs-opt', { hasText: rightText }).first().click();
    check('chọn đúng → báo ✓ Đúng', /✓ Đúng/.test(await page.locator('#gfb').innerText()));
    for (let i = 0; i < 3; i++) { await page.click('#gnext'); await page.waitForSelector('.gs-opt, .result'); if (await page.locator('.result').count()) break; await page.locator('.gs-opt').first().click(); }
    await page.evaluate(() => { while (document.querySelector('#gnext')) document.querySelector('#gnext').click(); });
    await page.waitForSelector('.result'); check('kết thúc hiện phần trăm', /%/.test(await page.locator('.result .score').innerText()));
    await page.click('.result [data-close]');
    // 2) điền chỗ trống: câu bị che mẫu
    await page.click('[data-act=gStudyOpen]'); await page.waitForSelector('[data-act=gsGo]');
    await page.click('[data-act=gsSet][data-v=cloze]'); await page.click('[data-act=gsGo]'); await page.waitForSelector('.gs-opt');
    check('cloze: câu có ＿＿＿ và đáp án đúng nằm trong lựa chọn', await page.evaluate(() => /＿＿＿/.test(document.querySelector('.full .card').textContent) && [...document.querySelectorAll('.gs-opt')].length >= 2));
    await page.click('.full [data-close]');
    // 3) ghép thẻ ↔ mẫu: từ trong thẻ được tô sáng trong câu
    await page.click('[data-act=gStudyOpen]'); await page.waitForSelector('[data-act=gsGo]');
    await page.click('[data-act=gsSet][data-v=link]'); await page.click('[data-act=gsGo]'); await page.waitForSelector('.gs-opt');
    const hl = await page.locator('.full mark').first().innerText();
    check('link: từ tô sáng thuộc một thẻ trong thư viện (kể cả động từ đã chia)', await page.evaluate(h => S.cards.some(c => c.character.startsWith(h) || h.includes(c.character)), hl), hl);
    const right = await page.evaluate(() => { const m = document.querySelector('.full mark').textContent, s = document.querySelector('.full .card div.jp').textContent; return S.grammar_points.find(g => parseExamples(g.examples).some(e => e.jp === s)).title.trim(); });
    await page.locator('.gs-opt', { hasText: right }).first().click();
    check('link: chọn đúng mẫu → ✓ và hiện thẻ liên quan', /✓ Đúng/.test(await page.locator('#gfb').innerText()) && /Từ trong thẻ của bạn/.test(await page.locator('#gfb').innerText()));
    await page.click('.full [data-close]');
    // 4) lật thẻ
    await page.click('[data-act=gStudyOpen]'); await page.waitForSelector('[data-act=gsGo]');
    await page.click('[data-act=gsSet][data-v=flash]'); await page.click('[data-act=gsGo]'); await page.waitForSelector('#gflip'); await page.click('#gflip');
    check('flash: lật ra nghĩa + nút Chưa nhớ / Nhớ rồi', (await page.locator('#gno').count()) === 1 && (await page.locator('#gyes').count()) === 1);
    await page.click('.full [data-close]');
    // lọc trình độ
    await page.click('[data-act=gStudyOpen]'); await page.waitForSelector('[data-act=gsGo]'); await page.click('[data-act=gsSet][data-k=jlpt][data-v=N3]');
    check('lọc N3 + lật thẻ: đếm đúng 1 câu', /Bắt đầu \(1 câu\)/.test(await page.locator('[data-act=gsGo]').innerText()));
    await page.click('[data-close]');
    // sheet xem mẫu hiện thẻ liên quan
    await page.evaluate(() => openGrammarSheet('g0000000-0000-4000-8000-000000000002'));
    check('xem mẫu ながら: có chip thẻ "水"', await page.locator('.sheet [data-act=openCard]', { hasText: '水' }).count() === 1);
    // kiểm tra tính chất trên nhiều lần ngẫu nhiên (mỗi lần dựng lại câu hỏi)
    const prop = await page.evaluate(() => {
      const bad = [];
      S.grammar_points.push(
        { id: 'gx1', title: '〜て', meaning_vi: 'Nối câu', jlpt_level: 'N5', examples: '食べて、寝ます。| ăn rồi ngủ' },
        { id: 'gx2', title: '〜から / 〜ので', meaning_vi: 'Vì', jlpt_level: 'N5', examples: '雨だから、行きません。| Vì mưa nên không đi' },
        { id: 'gx3', title: '〜(に)ついて', meaning_vi: 'Về', jlpt_level: 'N3', examples: '水について話します。| Nói về nước' });
      for (let r = 0; r < 60; r++) for (const mode of ['flash', 'quiz', 'cloze', 'link']) {
        let qs; try { qs = gsQuestions({ mode, jlpt: '', limit: 0 }); } catch (e) { bad.push(mode + ' lỗi ' + e.message); continue; }
        for (const q of qs) {
          if (q.kind === 'flash') continue;
          if (!q.options.includes(q.right)) bad.push(mode + ': đáp án đúng không có trong lựa chọn');
          if (new Set(q.options).size !== q.options.length) bad.push(mode + ': lựa chọn trùng');
          if (q.options.length < 2) bad.push(mode + ': <2 lựa chọn');
          if (mode === 'cloze') { if (!q.ex.jp.includes(q.core)) bad.push('cloze: lõi không nằm trong câu'); for (const o of q.options) if (o !== q.right && (q.core.includes(o) || o.includes(q.core) || q.ex.jp.includes(o))) bad.push('cloze: lựa chọn nhiễu cũng hợp lý ' + o + ' / ' + q.core); }
          if (mode === 'link') { if (!q.ex.jp.includes(gKey(q.card))) bad.push('link: từ khóa không nằm trong câu'); for (const o of q.options) if (o !== q.right) { const g2 = S.grammar_points.find(x => x.title.trim() === o); if (g2 && gFind(g2, q.ex.jp)) bad.push('link: mẫu nhiễu cũng có trong câu ' + o); } }
        }
      }
      return [...new Set(bad)];
    });
    check('tính chất: đáp án có trong lựa chọn, không trùng, nhiễu không hợp lý ngang đáp án (60 lượt × 4 kiểu)', prop.length === 0, prop.join(' | '));
    check('gCores xử lý nhiều dạng: 〜から / 〜ので, ngoặc, 〜たり〜たり', await page.evaluate(() => JSON.stringify(gCores('〜から / 〜ので')) === '["から","ので"]' && JSON.stringify(gCores('〜(に)ついて')) === '["ついて"]' && gCores('〜たり〜たり')[0] === 'たりたり' && gCores('〜').length === 0));
    check('từ toàn kana ≤2 ký tự không bị coi là khớp (tránh から/ここ khớp mọi câu)', await page.evaluate(() => gKey({ character: 'から', type: 'vocab' }) === '' && gKey({ character: 'たべもの', type: 'vocab' }) === 'たべもの' && gKey({ character: '食べる', pos: 'verb2' }) === '食べ' && gKey({ character: '水', type: 'vocab' }) === '水' && gKey({ character: 'あ', type: 'hiragana' }) === ''));
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'ôn ngữ pháp: lật thẻ / mẫu↔nghĩa / điền chỗ trống / ghép thẻ↔mẫu' });
};
