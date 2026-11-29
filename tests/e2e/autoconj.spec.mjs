import { SEED } from './seed.mjs';
// Thẻ đánh dấu động từ → tự thêm vào Chia động từ và tự điền các thể
export default async ({ session }) => {
  await session(SEED, async ({ page, check, db, errors }) => {
    await page.waitForSelector('#view');
    await page.evaluate(async () => { await addDefaultConjForms(); });
    check('mặc định tắt: thẻ động từ chỉ ở tab Thẻ', await page.evaluate(async () => { const s = await addCard(buildCardData({ type: 'vocab', character: '走る', reading_kana: 'はしる', meaning_vi: 'chạy', pos: 'verb1' })); return (await autoConjCards([s])) === 0 && !S.conj_verbs.length; }));
    await page.evaluate(() => localStorage.setItem('jp_autoconj', '1'));
    // thẻ mới có từ loại động từ nhóm 2 → tự vào bảng
    await page.evaluate(async () => {
      const d = buildCardData({ type: 'vocab', character: '見る', reading_kana: 'みる', meaning_vi: 'nhìn', pos: 'verb2' });
      const saved = await addCard(d); window._n = await autoConjCards([saved]);
    });
    let d = await db(); const v = d.conj_verbs.find(x => x.masu === 'みます' || x.masu === '見ます');
    check('thẻ động từ mới tự thêm vào bảng Chia động từ', !!v && v.grp === 2, JSON.stringify(d.conj_verbs.map(x => x.masu)));
    const te = d.conj_cells.find(c => v && c.verb_id === v.id && d.conj_forms.find(f => f.id === c.form_id)?.kind === 'te');
    check('các thể đã được tự điền (て形 = 見て)', !!te && /^(見て|みて)$/.test(te.value), te && te.value);
    // thẻ có nghĩa phụ là động từ (学: danh từ + động từ nhóm 1)
    await page.evaluate(async () => {
      const d = buildCardData({ type: 'vocab', character: '学ぶ', reading_kana: 'まなぶ', meaning_vi: 'học', pos: 'noun', senses: [{ pos: 'verb1', reading: 'まなぶ', meaning: 'học' }] });
      const saved = await addCard(d); await autoConjCards([saved]);
    });
    d = await db(); check('nghĩa phụ là động từ cũng được tự thêm (nhóm 1)', d.conj_verbs.some(x => /まなびます|学びます/.test(x.masu) && x.grp === 1), JSON.stringify(d.conj_verbs.map(x => x.masu)));
    // không thêm trùng, không thêm thẻ không phải động từ
    const n = await page.evaluate(async () => { const c = S.cards.find(x => x.character === '見る'); return autoConjCards([c, { ...S.cards.find(x => x.pos !== 'verb2'), id: 'x' }]); });
    check('không thêm trùng / không thêm thẻ không phải động từ', n === 0);
    // chuyển thủ công từ chi tiết thẻ
    await page.evaluate(() => localStorage.setItem('jp_autoconj', '0'));
    await page.evaluate(() => openCardDetail(S.cards.find(c => c.character === '走る').id)); await page.waitForSelector('[data-act=cardToConj]');
    await page.click('[data-act=cardToConj]'); await page.waitForSelector('#bcj-ok'); await page.click('#bcj-ok');
    await page.waitForFunction(() => S.conj_verbs.some(v => /はしります|走ります/.test(v.masu)));
    check('nút Chuyển sang Chia động từ trong chi tiết thẻ: thêm động từ + điền thể', (await db()).conj_cells.length > 0);
    // tắt tự thêm
    await page.evaluate(async () => { localStorage.setItem('jp_autoconj', '0'); const d = buildCardData({ type: 'vocab', character: '飲む', reading_kana: 'のむ', meaning_vi: 'uống', pos: 'verb1' }); const s = await addCard(d); window._n2 = await autoConjCards([s]); });
    check('tắt tuỳ chọn thì không tự thêm', (await page.evaluate(() => window._n2)) === 0);
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'tự thêm động từ vào Chia động từ' });
};
