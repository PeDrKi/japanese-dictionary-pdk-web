/* desktopdl.js — Khác → "Ứng dụng Windows": tải bộ cài bản desktop về máy.
   File cài đặt (.exe) nằm ở GitHub Releases của repo desktop (nặng, không đưa vào Vercel); trang này hỏi GitHub bản mới nhất
   rồi hiện nút tải (tên file, dung lượng, ngày). Chưa có bản phát hành / mất mạng → hiện thông báo và đường dẫn tới trang Releases.
   Đổi repo ở DESKTOP.repo. */
'use strict';

const DESKTOP = {
  repo: 'PeDrKi/japanese-dictionary-pdk',          // owner/repo trên GitHub chứa bản desktop (phải là repo Public)
  installerRe: /setup.*\.exe$/i,                           // JapaneseDictionary-Setup-3.92.exe
  portableRe: /portable.*\.zip$/i,                         // JapaneseDictionary-portable.zip
  sumsRe: /sha256.*\.txt$/i,                               // SHA256SUMS.txt
};
const DK = { state: 'idle', rel: null, at: 0 };            // idle | loading | ok | none | error

const dkMB = n => (n / 1048576 >= 10 ? Math.round(n / 1048576) : Math.round(n / 104857.6) / 10) + ' MB';
const dkPage = () => `https://github.com/${DESKTOP.repo}/releases/latest`;

async function dkLoad(force) {
  if (DK.state === 'loading') return;
  if (!force && DK.state === 'ok' && Date.now() - DK.at < 600000) return;    // 10 phút: tránh gọi API liên tục (giới hạn 60 lượt/giờ/IP)
  DK.state = 'loading';
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`https://api.github.com/repos/${DESKTOP.repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: ctl.signal });
    if (r.status === 404) { DK.state = 'none'; DK.rel = null; return; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(), assets = Array.isArray(j.assets) ? j.assets : [];
    const pick = re => assets.find(a => re.test(a.name || '') && /^https:\/\//.test(a.browser_download_url || ''));
    const rel = { tag: String(j.tag_name || ''), name: String(j.name || ''), date: j.published_at || '', url: /^https:\/\/github\.com\//.test(j.html_url || '') ? j.html_url : dkPage(),
      installer: pick(DESKTOP.installerRe), portable: pick(DESKTOP.portableRe), sums: pick(DESKTOP.sumsRe) };
    if (!rel.installer && !rel.portable) { DK.state = 'none'; DK.rel = null; return; }
    DK.rel = rel; DK.state = 'ok'; DK.at = Date.now();
  } catch (e) { console.warn('desktop release', e); DK.state = 'error'; DK.rel = null; }
  finally { clearTimeout(timer); }
}

function dkBody() {
  const win = /Windows/i.test(navigator.userAgent || ''), mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  const note = win ? '' : `<p class="card small" style="margin:0 0 10px">${mobile ? 'Bạn đang dùng điện thoại / máy tính bảng. Bản này chỉ chạy trên máy tính Windows — trên thiết bị này hãy dùng chính trang web (menu trình duyệt → “Thêm vào màn hình chính”).' : 'Bản cài đặt chỉ dành cho Windows 10 / 11 (64-bit). Bạn có thể tải về rồi chép sang máy Windows.'}</p>`;
  let main;
  if (DK.state === 'loading' || DK.state === 'idle') main = '<p class="mute small">Đang kiểm tra bản mới nhất…</p>';
  else if (DK.state === 'ok') {
    const r = DK.rel, d = r.date ? new Date(r.date).toLocaleDateString('vi-VN') : '';
    const dl = (a, label, cls) => `<a class="btn ${cls}" style="display:block;box-sizing:border-box;width:100%;margin-top:8px;text-align:center;text-decoration:none${cls ? '' : ';color:inherit'}" href="${esc(a.browser_download_url)}" rel="noopener" download data-dk="${cls}">${label}<span class="small" style="display:block;font-weight:400;opacity:.85;overflow-wrap:anywhere">${esc(a.name)} · ${dkMB(a.size || 0)}</span></a>`;
    main = `<p style="margin:0 0 4px"><b>Phiên bản ${esc(r.tag.replace(/^v/i, '') || r.name)}</b>${d ? ` <span class="mute small">· ${esc(d)}</span>` : ''}</p>
      ${r.installer ? dl(r.installer, 'Tải bộ cài đặt (khuyên dùng)', 'primary') : ''}${r.portable ? dl(r.portable, 'Tải bản mang đi (không cần cài)', '') : ''}
      <p class="small mute" style="margin:10px 0 0"><a href="${esc(r.url)}" target="_blank" rel="noopener">Xem ghi chú phát hành</a>${r.sums ? ` · <a href="${esc(r.sums.browser_download_url)}" rel="noopener">Mã kiểm tra SHA-256</a>` : ''}</p>`;
  } else if (DK.state === 'none') main = `<p class="card small" style="margin:0">Chưa có bản cài đặt nào được phát hành. Hãy quay lại sau, hoặc liên hệ người quản lý ứng dụng.</p>`;
  else main = `<p class="card small" style="margin:0">Không kiểm tra được bản mới nhất (mất mạng hoặc GitHub đang giới hạn truy cập).</p><div class="row" style="margin-top:8px"><button class="btn grow" data-dk-retry>Thử lại</button><a class="btn grow" style="text-decoration:none;text-align:center" href="${esc(dkPage())}" target="_blank" rel="noopener">Mở trang tải về</a></div>`;
  return `<h2>Ứng dụng cho máy tính (Windows)</h2>
    <p class="small mute" style="margin:0 0 10px">Học và ôn thẻ ngay trên máy tính, dùng chung dữ liệu với trang web này qua Đồng bộ.</p>
    ${note}${main}
    <h3 style="margin:16px 0 6px;font-size:15px">Cài đặt</h3>
    <ol class="small" style="margin:0;padding-left:20px;line-height:1.6">
      <li>Tải file về rồi mở lên (bản mang đi: giải nén, mở <b>JapaneseDictionary.exe</b>).</li>
      <li>Nếu Windows hiện “Windows protected your PC”: bấm <b>More info</b> → <b>Run anyway</b> (app chưa có chữ ký số nên Windows cảnh báo với phần mềm lạ).</li>
      <li>Mở app, vào phần Đồng bộ và đăng nhập cùng tài khoản <b>${esc(S.user?.email || 'của bạn')}</b> — thẻ sẽ tự kéo về máy.</li>
    </ol>
    <p class="small mute" style="margin:10px 0 0">Dữ liệu trên máy nằm ở <code>%LOCALAPPDATA%\\JapaneseDictionaryPDK</code>; cập nhật hoặc gỡ app không làm mất dữ liệu.</p>
    <div class="row" style="margin-top:14px"><button class="btn grow" data-close>Đóng</button></div>`;
}

ACT.desktopDl = () => {
  const s = openSheet(dkBody());
  const paint = () => { s.sheet.innerHTML = '<div class="grab"></div>' + dkBody(); wire(); };
  const wire = () => { const rt = s.$('[data-dk-retry]'); if (rt) rt.onclick = () => { go(true); paint(); }; };
  const go = async force => { await dkLoad(force); if (document.body.contains(s.el)) paint(); };
  wire(); go(false);
};
