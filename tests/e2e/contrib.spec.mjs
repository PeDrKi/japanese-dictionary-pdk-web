import { SEED } from './seed.mjs';
// Đóng góp cho bộ công khai: đề xuất thêm/sửa → chủ bộ duyệt (schema 18)
const ME = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222';
export default async ({ session }) => {
  await session(SEED, async ({ page, check, errors }) => {
    await page.waitForSelector('#view');
    const reload = () => page.evaluate(async () => { await loadStarters(true); softRender(); });
    // ── A. Mình là người đóng góp cho bộ của người khác ──
    await page.evaluate(() => {
      __DB.starter_decks.push({ id: 'sd-o', name: 'Bộ của B', icon: '📘', color: '#4A90D9', kind: 'community', owner_name: 'Bạn B', created_by: '22222222-2222-4222-8222-222222222222', published: true, created_at: new Date().toISOString() });
      __DB.starter_cards.push({ id: 'sc-1', deck_id: 'sd-o', type: 'vocab', character: '猫', meaning_vi: 'mèo', reading_kana: 'ねこ', sort_order: 0 });
    });
    await page.click('#tabs [data-tab=starters]'); await page.waitForSelector('[data-act=stView][data-id=sd-o]');
    await page.click('[data-act=stView][data-id=sd-o]'); await page.waitForSelector('[data-act=sugForm]');
    check('xem bộ người khác: thấy thẻ và nút "+ Đề xuất thêm thẻ" + ✎ sửa', (await page.locator('#sv-list .item').count()) === 1 && (await page.locator('[data-act=sugForm][data-cid]').count()) === 1);
    // thêm
    await page.click('button[data-act=sugForm]:not([data-cid])'); await page.waitForSelector('#sugf');
    await page.fill('#sugf [name=character]', '犬'); await page.fill('#sugf [name=meaning_vi]', 'chó');
    await page.evaluate(() => document.querySelector('#sugf').requestSubmit()); await page.waitForTimeout(300);
    check('chưa tích xác nhận → chưa gửi', await page.evaluate(() => __DB.starter_suggestions.length === 0));
    await page.check('#sugf [name=ok]'); await page.evaluate(() => document.querySelector('#sugf').requestSubmit());
    await page.waitForFunction(() => __DB.starter_suggestions.length === 1);
    check('gửi đề xuất thêm: lưu đúng loại + chữ + trạng thái chờ', await page.evaluate(() => { const s = __DB.starter_suggestions[0]; return s.kind === 'add' && s.character === '犬' && s.status === 'pending' && s.author === '11111111-1111-4111-8111-111111111111'; }));
    await page.waitForSelector('#sv-mine [data-act=sugWithdraw]');
    check('hiện "Đề xuất của bạn" với trạng thái Chờ duyệt', /Chờ duyệt/.test(await page.locator('#sv-mine').innerText()));
    // sửa: không đổi gì → báo; đổi nghĩa → gửi
    await page.click('[data-act=sugForm][data-cid]'); await page.waitForSelector('#sugf');
    await page.check('#sugf [name=ok]'); await page.evaluate(() => document.querySelector('#sugf').requestSubmit()); await page.waitForTimeout(300);
    check('đề xuất sửa mà không đổi gì → không gửi', await page.evaluate(() => __DB.starter_suggestions.length === 1));
    await page.fill('#sugf [name=meaning_vi]', 'con mèo'); await page.evaluate(() => document.querySelector('#sugf').requestSubmit());
    await page.waitForFunction(() => __DB.starter_suggestions.length === 2);
    check('đề xuất sửa: nhắm đúng thẻ gốc (loại + chữ)', await page.evaluate(() => { const s = __DB.starter_suggestions[1]; return s.kind === 'edit' && s.target_character === '猫' && s.target_type === 'vocab' && s.meaning_vi === 'con mèo'; }));
    // rút đề xuất thêm
    await page.click('#sv-mine [data-act=sugWithdraw][data-id=sg-1]'); await page.waitForFunction(() => __DB.starter_suggestions[0].status === 'withdrawn');
    check('rút đề xuất → trạng thái withdrawn', true);
    await page.click('.sheet [data-close]');
    // bộ của người khác không có nút Duyệt
    check('không phải chủ bộ → không có nút Duyệt', (await page.locator('[data-act=sugReview]').count()) === 0);

    // ── B. Mình là chủ bộ, người khác đề xuất ──
    await page.evaluate(() => {
      __DB.starter_decks.push({ id: 'sd-m', name: 'Bộ của tôi', icon: '📗', color: '#4A90D9', kind: 'community', owner_name: 'Tôi', created_by: '11111111-1111-4111-8111-111111111111', source_deck: 'd0000000-0000-4000-8000-000000000001', published: true, created_at: new Date().toISOString() });
      __DB.starter_cards.push({ id: 'sc-m1', deck_id: 'sd-m', type: 'vocab', character: '水', meaning_vi: 'nước', sort_order: 0 });
      const o = '22222222-2222-4222-8222-222222222222', base = { starter_id: 'sd-m', author: o, author_name: 'Bạn B', status: 'pending', created_at: new Date().toISOString() };
      __DB.starter_suggestions.push(
        { ...base, id: 'sg-a', kind: 'add', type: 'vocab', character: '魚', meaning_vi: 'cá', reading_kana: 'さかな', note: 'thiếu từ này' },
        { ...base, id: 'sg-e', kind: 'edit', target_type: 'vocab', target_character: '水', type: 'vocab', character: '水', meaning_vi: 'nước uống' },
        { ...base, id: 'sg-r', kind: 'add', type: 'vocab', character: '空', meaning_vi: 'bầu trời' });
    });
    await reload(); await page.waitForSelector('[data-act=sugReview][data-id=sd-m]');
    check('chủ bộ thấy "Duyệt (3)"', /Duyệt \(3\)/.test(await page.locator('[data-act=sugReview][data-id=sd-m]').innerText()));
    await page.click('[data-act=sugReview][data-id=sd-m]'); await page.waitForSelector('[data-act=sugDecide]');
    const txt = await page.locator('.sheet').last().innerText();
    check('màn duyệt hiện ghi chú, tên người đề xuất, và so sánh cũ → mới của thẻ sửa', /thiếu từ này/.test(txt) && /Bạn B/.test(txt) && /nước/.test(txt) && /nước uống/.test(txt));
    const before = await page.evaluate(() => S.cards.length);
    await page.click('[data-act=sugDecide][data-id=sg-a][data-ok="1"]');
    await page.waitForFunction(() => __DB.starter_suggestions.find(x => x.id === 'sg-a').status === 'accepted');
    check('chấp nhận thêm: bộ công khai có thẻ mới VÀ thẻ về thư viện của chủ bộ', await page.evaluate(b => __DB.starter_cards.some(c => c.deck_id === 'sd-m' && c.character === '魚') && S.cards.some(c => c.character === '魚') && S.cards.length === b + 1, before));
    await page.click('[data-act=sugDecide][data-id=sg-e][data-ok="1"]');
    await page.waitForFunction(() => __DB.starter_suggestions.find(x => x.id === 'sg-e').status === 'accepted');
    check('chấp nhận sửa: nghĩa thẻ công khai đổi', await page.evaluate(() => __DB.starter_cards.find(c => c.deck_id === 'sd-m' && c.character === '水').meaning_vi === 'nước uống'));
    check('chấp nhận sửa: thẻ trong thư viện của chủ bộ cũng đổi', await page.evaluate(() => S.cards.find(c => c.character === '水').meaning_vi === 'nước uống'));
    await page.click('[data-act=sugDecide][data-id=sg-r][data-ok="0"]');
    await page.waitForFunction(() => __DB.starter_suggestions.find(x => x.id === 'sg-r').status === 'rejected');
    check('từ chối: không thêm thẻ nào', await page.evaluate(() => !__DB.starter_cards.some(c => c.character === '空')));
    check('hết đề xuất chờ → màn duyệt báo trống', /Không còn đề xuất/.test(await page.locator('.sheet').last().innerText()));
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'đóng góp bộ công khai: đề xuất thêm/sửa, rút, chủ bộ duyệt' });
};
