import { SEED } from './seed.mjs';
// v3.93: Khác → Tải ứng dụng Windows (bộ cài lấy từ GitHub Releases mới nhất)
const REL = { tag_name: 'v3.92', name: 'v3.92', published_at: '2026-12-07T10:00:00Z', html_url: 'https://github.com/PeDrKi/japanese-dictionary-pdk/releases/tag/v3.92',
  assets: [
    { name: 'SHA256SUMS.txt', size: 300, browser_download_url: 'https://github.com/PeDrKi/japanese-dictionary-pdk/releases/download/v3.92/SHA256SUMS.txt' },
    { name: 'JapaneseDictionary-portable.zip', size: 52428800, browser_download_url: 'https://github.com/PeDrKi/japanese-dictionary-pdk/releases/download/v3.92/JapaneseDictionary-portable.zip' },
    { name: 'JapaneseDictionary-Setup-3.92.exe', size: 73400320, browser_download_url: 'https://github.com/PeDrKi/japanese-dictionary-pdk/releases/download/v3.92/JapaneseDictionary-Setup-3.92.exe' },
    { name: 'evil.exe', size: 1, browser_download_url: 'http://evil.test/x.exe' }] };
const API = /^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+\/releases\/latest/;
const CORS = { 'access-control-allow-origin': '*' };
const open = async page => { await page.waitForSelector('#view'); await page.click('#tabs [data-tab=more]'); await page.click('[data-act=desktopDl]'); await page.waitForSelector('.sheet'); };

export default async ({ session }) => {
  // ── có bản phát hành ──
  await session(SEED, async ({ page, check, errors }) => {
    let calls = 0; await page.route(API, r => { calls++; r.fulfill({ contentType: 'application/json', headers: CORS, body: JSON.stringify(REL) }); });
    await page.evaluate(() => Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }));
    await open(page); await page.waitForSelector('a[data-dk=primary]');
    const t = await page.locator('.sheet').innerText();
    check('hiện phiên bản + dung lượng, không còn "đang kiểm tra"', t.includes('Phiên bản 3.92') && t.includes('70 MB') && t.includes('50 MB') && !t.includes('Đang kiểm tra'), t);
    const hrefs = await page.locator('.sheet a[href]').evaluateAll(a => a.map(x => x.getAttribute('href')));
    check('nút bộ cài trỏ đúng file Setup (không phải evil.exe)', hrefs.includes('https://github.com/PeDrKi/japanese-dictionary-pdk/releases/download/v3.92/JapaneseDictionary-Setup-3.92.exe') && !hrefs.some(h => h.includes('evil')), hrefs.join(' '));
    check('có bản mang đi + mã SHA-256 + ghi chú phát hành', hrefs.some(h => h.endsWith('portable.zip')) && hrefs.some(h => h.endsWith('SHA256SUMS.txt')) && hrefs.some(h => h.includes('/releases/tag/v3.92')));
    check('hướng dẫn cài (SmartScreen) + email đăng nhập đồng bộ', t.includes('Run anyway') && t.includes('LOCALAPPDATA') && t.includes('@'), t);
    check('máy Windows: không có ghi chú "chỉ dành cho Windows"', !t.includes('chỉ dành cho Windows') && !t.includes('chỉ chạy trên máy tính Windows'));
    await page.click('.sheet [data-close]'); await page.waitForTimeout(200);
    await page.click('[data-act=desktopDl]'); await page.waitForSelector('a[data-dk=primary]');
    check('mở lại trong 10 phút: dùng kết quả đã có, không gọi API lần nữa', calls === 1, String(calls));
    check('không lỗi JS', errors.length === 0, errors.join('|'));
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
    const bx = await page.locator('a[data-dk]').evaluateAll(a => a.map(x => { const r = x.getBoundingClientRect(); return [r.top, r.bottom, r.right, x.scrollWidth, x.clientWidth]; }));
    check('390px: hai nút không chồng nhau, không tràn ngang', bx.length === 2 && bx[0][1] <= bx[1][0] && bx.every(r => r[3] <= r[4] + 1 && r[2] <= 390), JSON.stringify(bx));
  }, { name: 'dl-ok' });

  // ── điện thoại ──
  await session(SEED, async ({ page, check }) => {
    await page.route(API, r => r.fulfill({ contentType: 'application/json', headers: CORS, body: JSON.stringify(REL) }));
    await page.evaluate(() => Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile' }));
    await open(page); await page.waitForSelector('a[data-dk=primary]');
    check('điện thoại: nhắc dùng trang web / thêm vào màn hình chính', (await page.locator('.sheet').innerText()).includes('Thêm vào màn hình chính'));
  }, { name: 'dl-mobile' });

  // ── chưa có bản phát hành (404) ──
  await session(SEED, async ({ page, check }) => {
    await page.route(API, r => r.fulfill({ status: 404, contentType: 'application/json', headers: CORS, body: '{"message":"Not Found"}' }));
    await open(page); await page.waitForSelector('text=Chưa có bản cài đặt');
    check('404: báo chưa có bản cài đặt, không có nút tải', (await page.locator('a[data-dk]').count()) === 0);
  }, { name: 'dl-none' });

  // ── repo có release nhưng chưa có file .exe / .zip ──
  await session(SEED, async ({ page, check }) => {
    await page.route(API, r => r.fulfill({ contentType: 'application/json', headers: CORS, body: JSON.stringify({ ...REL, assets: [{ name: 'notes.txt', size: 5, browser_download_url: 'https://github.com/x/y/releases/download/v1/notes.txt' }] }) }));
    await open(page); await page.waitForSelector('text=Chưa có bản cài đặt');
    check('release không có file cài: coi như chưa có', (await page.locator('a[data-dk]').count()) === 0);
  }, { name: 'dl-noasset' });

  // ── lỗi mạng / bị giới hạn → thử lại được ──
  await session(SEED, async ({ page, check }) => {
    let fail = true;
    await page.route(API, r => fail ? r.fulfill({ status: 403, contentType: 'application/json', headers: CORS, body: '{"message":"rate limit"}' }) : r.fulfill({ contentType: 'application/json', headers: CORS, body: JSON.stringify(REL) }));
    await open(page); await page.waitForSelector('[data-dk-retry]');
    const t = await page.locator('.sheet').innerText();
    check('lỗi: báo không kiểm tra được + nút Thử lại + link trang Releases', t.includes('Không kiểm tra được') && (await page.locator('.sheet a[href$="/releases/latest"]').count()) === 1, t);
    fail = false; await page.click('[data-dk-retry]'); await page.waitForSelector('a[data-dk=primary]');
    check('thử lại → hiện nút tải', (await page.locator('a[data-dk=primary]').count()) === 1);
  }, { name: 'dl-error' });
};
