import { SEED } from './seed.mjs';
// Chế độ cộng đồng: đăng bộ thẻ, thấy trong tab Cộng đồng, báo cáo, nhập bản sao, gỡ
const DECK = 'd0000000-0000-4000-8000-000000000001', ME = '11111111-1111-4111-8111-111111111111';
export default async ({ session }) => {
  await session(SEED, async ({ page, check, errors }) => {
    await page.waitForSelector('#view');
    await page.click('#tabs [data-tab=starters]'); await page.waitForSelector('#st-q');
    check('🌐 Cộng đồng ở thanh bên mở màn cộng đồng, không có nút ←', (await page.locator('#tabs [data-tab=starters]').innerText()).includes('🌐') && (await page.locator('.topbar [data-act=back]').count()) === 0);
    await page.evaluate(id => openDeckForm(id), DECK); await page.waitForSelector('[data-act=pubDeck]');
    await page.click('[data-act=pubDeck]'); await page.waitForSelector('#pubf');
    await page.fill('#pubf [name=title]', 'Bộ thử cộng đồng'); await page.fill('#pubf [name=who]', 'Người thử');
    await page.evaluate(() => document.querySelector('#pubf').requestSubmit());
    await page.waitForTimeout(400);
    check('chưa tích xác nhận → chưa đăng', await page.evaluate(() => !__DB.starter_decks.some(d => d.kind === 'community')));
    await page.check('#pubf [name=ok]');
    await page.evaluate(() => document.querySelector('#pubf').requestSubmit());
    await page.waitForFunction(() => __DB.starter_decks.some(d => d.kind === 'community'));
    const sd = await page.evaluate(() => ({ d: __DB.starter_decks.find(x => x.kind === 'community'), n: __DB.starter_cards.length }));
    check('đăng: có bộ cộng đồng đúng tiêu đề + tên hiển thị + thẻ', sd.d.name === 'Bộ thử cộng đồng' && sd.d.owner_name === 'Người thử' && sd.n === 1, JSON.stringify(sd));
    // mở tab Cộng đồng
    await page.evaluate(() => { ST.tab = 'community'; ST.list = null; ACT.sub({ dataset: { name: 'starters' } }); });
    await page.waitForSelector('[data-act=commUnpublish]');
    check('bộ của mình: nhãn "Của bạn", có nút Gỡ, không có Báo cáo', /Của bạn/.test(await page.locator('#view').innerText()) && (await page.locator('[data-act=commReport]').count()) === 0);
    // bộ của người khác
    await page.evaluate(() => { __DB.starter_decks.push({ id: 'sd-other', name: 'Bộ người khác', icon: '📘', color: '#4A90D9', kind: 'community', owner_name: 'Bạn B', created_by: '22222222-2222-4222-8222-222222222222', published: true, created_at: new Date().toISOString() });
      __DB.starter_cards.push({ id: 'sc-o1', deck_id: 'sd-other', type: 'vocab', character: '新単語', meaning_vi: 'từ mới', sort_order: 0 }); ST.list = null; softRender(); });
    await page.waitForSelector('[data-act=commReport]');
    await page.click('[data-act=commReport]'); await page.waitForSelector('#repf');
    await page.evaluate(() => document.querySelector('#repf').requestSubmit());
    await page.waitForFunction(() => (__DB.reports || []).length === 1);
    check('báo cáo gửi lên máy chủ', true);
    await page.click('[data-act=addStarter][data-id=sd-other]');
    await page.waitForFunction(() => S.cards.some(c => c.character === '新単語'), null, { timeout: 8000 });
    check('Thêm: tạo bản sao bộ + thẻ vào tài khoản mình', await page.evaluate(() => S.decks.some(x => x.name === 'Bộ người khác')));
    // gỡ bộ của mình
    await page.click('[data-act=commUnpublish]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok');
    await page.waitForFunction(m => !__DB.starter_decks.some(x => x.kind === 'community' && x.created_by === m), ME);
    check('gỡ: bộ của mình biến mất, bộ người khác còn', await page.evaluate(() => __DB.starter_decks.some(x => x.id === 'sd-other')));
    // đăng riêng vài thẻ đã chọn
    await page.evaluate(() => { NAV.sub = null; NAV.tab = 'cards'; FILT.select = true; FILT.sel = new Set(S.cards.filter(c => c.type === 'vocab').map(c => c.id)); render(); });
    await page.waitForSelector('[data-act=pubCards]:not([disabled])');
    await page.click('[data-act=pubCards]'); await page.waitForSelector('#pubf');
    await page.fill('#pubf [name=title]', 'Gói thẻ lẻ'); await page.check('#pubf [name=ok]');
    await page.evaluate(() => document.querySelector('#pubf').requestSubmit());
    await page.waitForFunction(() => __DB.starter_decks.some(x => x.name === 'Gói thẻ lẻ'));
    check('đăng thẻ đã chọn: tạo bộ cộng đồng mới chứa đúng các thẻ', await page.evaluate(() => { const d = __DB.starter_decks.find(x => x.name === 'Gói thẻ lẻ'); return d.kind === 'community' && __DB.starter_cards.filter(c => c.deck_id === d.id).length === S.cards.filter(c => c.type === 'vocab').length; }));
    // đăng cả danh mục → người khác thêm cả danh mục (tạo lại danh mục)
    await page.evaluate(() => { S.cats = [{ id: 'cat-x', user_id: __DB.me && '11111111-1111-4111-8111-111111111111', name: 'Danh mục thử', icon: '📚', sort_order: 0, deleted_at: null, version: 1 }]; __DB.deck_categories.push(S.cats[0]); S.decks.find(d => d.id === 'd0000000-0000-4000-8000-000000000001').category_id = 'cat-x'; __DB.decks.find(d => d.id === 'd0000000-0000-4000-8000-000000000001').category_id = 'cat-x'; });
    await page.evaluate(() => ACT.pubCat({ dataset: { id: 'cat-x' } })); await page.waitForSelector('#pubf'); await page.check('#pubf [name=ok]');
    await page.evaluate(() => document.querySelector('#pubf').requestSubmit());
    await page.waitForFunction(() => __DB.starter_decks.some(x => x.category_name === 'Danh mục thử'));
    check('đăng cả danh mục: bộ cộng đồng mang tên danh mục', await page.evaluate(() => __DB.starter_decks.filter(x => x.category_name === 'Danh mục thử' && x.kind === 'community').length === 1));
    await page.evaluate(() => { const o = '22222222-2222-4222-8222-222222222222'; ['A', 'B'].forEach((n, i) => { __DB.starter_decks.push({ id: 'sd-cat' + i, name: 'Bộ ' + n, icon: '📘', color: '#4A90D9', kind: 'community', owner_name: 'Bạn C', created_by: o, published: true, category_name: 'Từ vựng bài 1', category_icon: '📖', created_at: new Date().toISOString() }); __DB.starter_cards.push({ id: 'sc-cat' + i, deck_id: 'sd-cat' + i, type: 'vocab', character: '猫' + i, meaning_vi: 'mèo', sort_order: 0 }); }); ST.list = null; });
    await page.click('#tabs [data-tab=starters]'); await page.waitForSelector('[data-act=addStarterCat]');
    await page.click('[data-act=addStarterCat]'); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok');
    await page.waitForFunction(() => S.cards.some(c => c.character === '猫1'), null, { timeout: 8000 });
    check('Thêm cả danh mục: tạo 2 bộ + danh mục mới "Từ vựng bài 1" chứa chúng', await page.evaluate(() => { const c = __DB.deck_categories.find(x => x.name === 'Từ vựng bài 1'); return !!c && __DB.decks.filter(d => d.category_id === c.id).length === 2; }));
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'chế độ cộng đồng: đăng / báo cáo / nhập / gỡ' });
};
