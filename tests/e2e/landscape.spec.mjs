import { SEED } from './seed.mjs';
// Xoay ngang: điện thoại (thấp) và máy tính bảng. Khung viết, đáp án quiz, bảng ghép phải nằm trọn trong màn hình — không phải cuộn khi đang làm bài.
const inView = async (page, sel, w, h) => { const b = await page.locator(sel).first().boundingBox(); return !!b && b.x >= -1 && b.y >= -1 && b.x + b.width <= w + 1 && b.y + b.height <= h + 1; };
const start = async (page, mode, type = '') => {
  await page.click('#tabs [data-tab=study]'); await page.click(`[data-act=scSet][data-k=mode][data-v=${mode}]`);
  await page.evaluate(t => { SC.source = 'all'; SC.type = t; render(); }, type);
  await page.click('[data-act=scStart]'); await page.waitForTimeout(500);
};
const stop = async page => { await page.evaluate(() => document.querySelector('.full [data-close]')?.click()); await page.waitForTimeout(300); };
export default async ({ session }) => {
  for (const [name, w, h] of [['điện thoại 740×360', 740, 360], ['điện thoại 932×430', 932, 430], ['máy tính bảng 1024×768', 1024, 768]]) {
    await session(SEED, async ({ page, check, errors }) => {
      await page.waitForSelector('#view');
      for (const tab of ['today', 'cards', 'study', 'decks', 'more']) {
        await page.click(`#tabs [data-tab=${tab}]`); await page.waitForTimeout(150);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        check(`${name} · ${tab}: không tràn ngang`, over <= 0, 'tràn ' + over + 'px');
      }
      await start(page, 'write', 'kanji'); await page.waitForSelector('.wr-cv', { timeout: 8000 });
      check(`${name} · luyện viết: khung viết nằm trọn trong màn hình`, await inView(page, '.wr-cv', w, h), JSON.stringify(await page.locator('.wr-cv').boundingBox()));
      check(`${name} · luyện viết: nút Viết lại / Đáp án thấy được`, await inView(page, '[data-w=clear]', w, h) && await inView(page, '[data-w=ans]', w, h));
      if (w >= 1000) check(`${name} · luyện viết: khung viết to hơn 480px`, (await page.locator('.wr-cv').boundingBox()).width >= 480);
      await stop(page);
      await start(page, 'quiz');
      check(`${name} · quiz: đủ 4 đáp án trong màn hình`, (await page.locator('.answers .opt').count()) === 4 && await inView(page, '.answers .opt:nth-child(4)', w, h));
      await stop(page);
      await start(page, 'typing');
      check(`${name} · luyện gõ: ô nhập và nút Kiểm tra trong màn hình`, await inView(page, '#ti', w, h) && await inView(page, '#chk', w, h));
      await stop(page);
      await start(page, 'flash'); await page.click('#paper'); await page.waitForTimeout(300);
      check(`${name} · flashcard: nút Không nhớ / Đã nhớ trong màn hình`, await inView(page, '#no', w, h) && await inView(page, '#yes', w, h));
      await stop(page);
      check(`${name} · không có lỗi JS`, errors.length === 0, errors.join('|'));
    }, { viewport: { width: w, height: h }, name: 'ngang ' + name });
  }
  // Điện thoại dọc không đổi: khung viết vẫn ở trên, nút bên dưới
  await session(SEED, async ({ page, check }) => {
    await page.waitForSelector('#view'); await start(page, 'write', 'kanji'); await page.waitForSelector('.wr-cv', { timeout: 8000 });
    const cv = await page.locator('.wr-cv').boundingBox(), btn = await page.locator('[data-w=clear]').boundingBox();
    check('điện thoại dọc: nút Viết lại nằm dưới khung viết, khung vừa chiều ngang', btn.y > cv.y + cv.height - 2 && cv.x + cv.width <= 390);
  }, { viewport: { width: 390, height: 844 }, name: 'dọc 390×844' });
};
