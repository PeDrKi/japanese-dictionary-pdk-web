import { SEED } from './seed.mjs';
// Danh mục ngữ pháp (schema 19)
const G = (n, o) => ({ id: `g0000000-0000-4000-8000-${String(n).padStart(12, '0')}`, user_id: '11111111-1111-4111-8111-111111111111', version: 1, created_at: `2026-02-0${n}T00:00:00Z`, updated_at: `2026-02-0${n}T00:00:00Z`, ...o });
const GSEED = { ...SEED, grammar_points: [
  G(1, { title: '〜てから', meaning_vi: 'Sau khi', jlpt_level: 'N5', examples: '食べてから、寝ます。| Sau khi ăn thì ngủ.' }),
  G(2, { title: '〜ながら', meaning_vi: 'Vừa… vừa…', jlpt_level: 'N4', examples: '水を飲みながら、本を読みます。| Vừa uống vừa đọc.' }),
  G(3, { title: '〜ために', meaning_vi: 'Để', jlpt_level: 'N3', examples: '日本へ行くために、勉強します。| Học để đi Nhật.' }),
] };
export default async ({ session }) => {
  await session(GSEED, async ({ page, check, errors }) => {
    await page.waitForSelector('#view');
    await page.click('#tabs [data-tab=grammar]'); await page.waitForSelector('#gramlist');
    check('chưa có danh mục: chỉ có nút "+ Tạo danh mục", danh sách phẳng', (await page.locator('[data-act=manageGCats]').innerText()).includes('Tạo danh mục') && (await page.locator('#gramlist .item').count()) === 3);
    // tạo 2 danh mục
    for (const n of ['Bài 1', 'Bài 2']) {
      await page.click('[data-act=manageGCats]'); await page.waitForSelector('[data-act=gcatEdit]'); await page.click('[data-act=gcatEdit]:not([data-id])');
      await page.fill('#gcform [name=name]', n); await page.evaluate(() => document.querySelector('#gcform').requestSubmit());
      await page.waitForFunction(m => __DB.grammar_categories.some(c => c.name === m), n);
      await page.evaluate(() => window._gcat.s.close()); await page.waitForTimeout(250);
    }
    check('tạo danh mục: lưu lên máy chủ, hiện chip', (await page.locator('[data-act=gramCat]').count()) === 4);   // Mọi danh mục + 2 + Chưa phân loại
    // trùng tên bị chặn
    await page.click('[data-act=manageGCats]'); await page.waitForSelector('[data-act=gcatEdit]'); await page.click('[data-act=gcatEdit]:not([data-id])');
    await page.fill('#gcform [name=name]', 'Bài 1'); await page.evaluate(() => document.querySelector('#gcform').requestSubmit()); await page.waitForTimeout(300);
    check('trùng tên danh mục → không tạo thêm', await page.evaluate(() => __DB.grammar_categories.filter(c => c.name === 'Bài 1').length === 1));
    await page.click('#gcform [data-close]'); await page.evaluate(() => window._gcat.s.close()); await page.waitForTimeout(250);
    // gán mẫu vào danh mục qua form sửa
    const cid = await page.evaluate(() => S.gcats.find(c => c.name === 'Bài 1').id);
    for (const gid of ['g0000000-0000-4000-8000-000000000001', 'g0000000-0000-4000-8000-000000000002']) {
      await page.evaluate(id => openGrammarForm(id), gid); await page.waitForSelector('#gf [name=category_id]');
      await page.selectOption('#gf [name=category_id]', cid); await page.evaluate(() => document.querySelector('#gf').requestSubmit());
      await page.waitForFunction(g => __DB.grammar_points.find(x => x.id === g).category_id, gid);
    }
    check('gán danh mục: category_id được lưu trên máy chủ', await page.evaluate(c => __DB.grammar_points.filter(x => x.category_id === c).length === 2, cid));
    await page.waitForTimeout(300);
    const heads = await page.locator('#gramlist > .mute').allInnerTexts();
    check('xem "Mọi danh mục": chia nhóm có tiêu đề + số lượng, mẫu chưa gán nằm ở "Chưa phân loại"', heads.length === 2 && /Bài 1 · 2/.test(heads[0]) && /Chưa phân loại · 1/.test(heads[1]), heads.join('|'));
    // lọc
    await page.click(`[data-act=gramCat][data-v="${cid}"]`); await page.waitForTimeout(200);
    check('lọc theo danh mục: còn 2 mẫu, không tiêu đề nhóm', (await page.locator('#gramlist .item').count()) === 2 && (await page.locator('#gramlist > .mute').count()) === 0);
    await page.click('[data-act=gramCat][data-v=_none]'); await page.waitForTimeout(200);
    check('lọc "Chưa phân loại": còn 1 mẫu', (await page.locator('#gramlist .item').count()) === 1);
    await page.click('[data-act=gramCat][data-v=""]');
    // form thêm mới mặc định theo danh mục đang lọc
    await page.click(`[data-act=gramCat][data-v="${cid}"]`); await page.evaluate(() => openGrammarForm(null)); await page.waitForSelector('#gf [name=category_id]');
    check('thêm mẫu mới khi đang lọc danh mục: ô danh mục mặc định đúng', (await page.locator('#gf [name=category_id]').inputValue()) === cid);
    await page.click('#gf [data-close]'); await page.click('[data-act=gramCat][data-v=""]');
    // ôn theo danh mục
    await page.click('[data-act=gStudyOpen]'); await page.waitForSelector('[data-act=gsGo]');
    await page.click('[data-act=gsSet][data-k=mode][data-v=flash]'); await page.click(`[data-act=gsSet][data-k=cat][data-v="${cid}"]`);
    check('ôn ngữ pháp lọc theo danh mục: đếm 2 câu', /Bắt đầu \(2 câu\)/.test(await page.locator('[data-act=gsGo]').innerText()));
    await page.click('[data-act=gsSet][data-k=cat][data-v=_none]');
    check('ôn "Chưa phân loại": đếm 1 câu', /Bắt đầu \(1 câu\)/.test(await page.locator('[data-act=gsGo]').innerText()));
    await page.click('.sheet [data-close]'); await page.waitForTimeout(250);
    // xóa danh mục → mẫu về chưa phân loại
    await page.click('[data-act=manageGCats]'); await page.waitForSelector(`[data-act=gcatDel][data-id="${cid}"]`);
    await page.click(`[data-act=gcatDel][data-id="${cid}"]`); await page.waitForSelector('#cf-ok'); await page.click('#cf-ok');
    await page.waitForFunction(c => !__DB.grammar_categories.some(x => x.id === c), cid);
    check('xóa danh mục: các mẫu về chưa phân loại (không mất mẫu)', await page.evaluate(() => S.grammar_points.length === 3 && S.grammar_points.every(g => !gCatOf(g))));
    check('không lỗi JS', errors.length === 0, errors.join('|'));
  }, { name: 'danh mục ngữ pháp: tạo / gán / lọc / ôn / xóa' });
};
