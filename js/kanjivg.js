/* kanjivg.js — thứ tự nét kanji.
   Dữ liệu: KanjiVG (CC BY-SA 3.0, bản rút gọn trong data/kanjivg/, tạo bằng tools/build-kanjivg.mjs).
   Hiển thị: dmak (MIT) + Raphael (MIT), chỉ nạp khi mở hộp thoại nét.
   Cách tải: theo từng chữ. Mọi thẻ kanji trong tài khoản được tải trước ở nền; nút "Tải toàn bộ nét cho thẻ" tải nốt những thẻ còn thiếu.
   Lưu trong Cache API với tên RIÊNG (không gắn với phiên bản app) nên cập nhật app không làm mất dữ liệu đã tải. */
'use strict';

const KVG = { VER: 1, DIR: 'data/kanjivg/', PREFIX: 'jpdic-kanjivg', MISS: 'jp_kvg_missing', POOL: 6,
  have: new Set(), missing: new Set(), mem: new Map(), loaded: false, ready: null, job: null, timer: 0, cool: 0 };
KVG.CACHE = KVG.PREFIX + '-v' + KVG.VER;

// ── Mã chữ ──────────────────────────────────────────────────────────────────
const kvgCode = ch => ch.codePointAt(0).toString(16).padStart(5, '0');                    // 日 → "065e5" (tên file KanjiVG)
const kvgHas = ch => { const n = ch.codePointAt(0); return (n >= 0x3400 && n <= 0x9fff) || (n >= 0x3040 && n <= 0x30ff); };   // phạm vi có trong data/kanjivg
const kvgCodes = c => [...new Set([...(c.character || '')].filter(kvgHas).map(kvgCode))];

// Đọc file SVG rút gọn → danh sách nét theo đúng dạng dmak cần ({ path, groups, text:{ value, x, y } })
function kvgParse(svg) {
  const nums = [...svg.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)">(\d+)</g)];
  return [...svg.matchAll(/<path d="([^"]+)"/g)].map((m, i) => ({ path: m[1], groups: [], text: nums[i] ? { value: nums[i][3], x: nums[i][1], y: nums[i][2] } : { value: String(i + 1), x: 54, y: 54 } }));
}

// ── Kho lưu trên máy ────────────────────────────────────────────────────────
const kvgCache = async () => { try { return 'caches' in self ? await caches.open(KVG.CACHE) : null; } catch { return null; } };
const kvgSaveMissing = () => LS.set(KVG.MISS, { v: KVG.VER, codes: [...KVG.missing] });
function kvgInit() {
  if (KVG.ready) return KVG.ready;
  return KVG.ready = (async () => {
    const m = LS.get(KVG.MISS); KVG.missing = new Set(m && m.v === KVG.VER && Array.isArray(m.codes) ? m.codes : []);   // chữ KanjiVG không có: nhớ lại để khỏi hỏi lại mỗi lần
    try {
      if ('caches' in self) for (const k of await caches.keys()) if (k.startsWith(KVG.PREFIX) && k !== KVG.CACHE) caches.delete(k);   // dọn bản dữ liệu đời cũ
      const c = await kvgCache();
      if (c) for (const r of await c.keys()) { const x = /\/([0-9a-f]{5})\.svg$/.exec(r.url); if (x) KVG.have.add(x[1]); }
    } catch { /* không đọc được kho → coi như chưa tải gì */ }
    KVG.loaded = true; kvgRefreshSub();
  })();
}

// Tải 1 chữ từ máy chủ và cất vào kho. → ['ok', svg] | ['missing'] (máy chủ không có) | ['error'] (mạng/máy chủ lỗi — thử lại được)
async function kvgFetch(code, cache) {
  const url = KVG.DIR + code + '.svg';
  try {
    const res = await fetch(url);
    if (res.status === 404) return ['missing'];
    if (!res.ok) return ['error'];
    const txt = await res.text();
    if (!/^<svg[\s\S]*<path /.test(txt)) return ['missing'];                         // máy chủ trả trang khác (vd. rewrite về index.html) → coi như không có
    if (cache) await cache.put(url, new Response(txt, { headers: { 'content-type': 'image/svg+xml' } })); else KVG.mem.set(code, txt);
    KVG.have.add(code); return ['ok', txt];
  } catch { return ['error']; }
}
// Lấy nội dung 1 chữ để vẽ: kho trước, chưa có thì tải. → { s:'ok', txt } | { s:'missing' | 'offline' | 'error' }
async function kvgText(code) {
  const cache = await kvgCache(), hit = cache ? await cache.match(KVG.DIR + code + '.svg') : null;
  if (hit) return { s: 'ok', txt: await hit.text() };
  if (KVG.mem.has(code)) return { s: 'ok', txt: KVG.mem.get(code) };
  if (KVG.missing.has(code)) return { s: 'missing' };
  if (!navigator.onLine) return { s: 'offline' };
  const [s, txt] = await kvgFetch(code, cache);
  if (s === 'missing') { KVG.missing.add(code); kvgSaveMissing(); }
  return { s, txt };
}

// ── Kế hoạch tải: lọc thẻ kanji đã có nét, chỉ giữ thẻ còn thiếu ────────────
function kvgPlan() {
  const cards = S.cards.filter(c => alive(c) && c.type === 'kanji'), need = new Set(), p = { total: cards.length, ok: 0, todo: 0, none: 0, codes: [] };
  for (const c of cards) {
    const cs = kvgCodes(c), miss = cs.filter(k => !KVG.have.has(k) && !KVG.missing.has(k));
    if (miss.length) { p.todo++; miss.forEach(k => need.add(k)); }
    else if (cs.some(k => KVG.have.has(k))) p.ok++;
    else p.none++;                                                                    // chữ không có trong KanjiVG (hoặc thẻ không chứa kanji)
  }
  p.codes = [...need]; return p;
}
function kvgSummary() {
  if (!KVG.loaded) return 'Tải sẵn thứ tự nét để xem khi không có mạng';
  const p = kvgPlan(), none = p.none ? ` · ${p.none} thẻ không có dữ liệu` : '';
  if (!p.total) return 'Chưa có thẻ kanji nào';
  return p.todo ? `Đã tải ${p.ok}/${p.total} thẻ kanji · còn ${p.todo} thẻ${none}` : `Đã đủ nét cho ${p.ok} thẻ kanji${none}`;
}
function kvgRefreshSub() { const e = document.getElementById('kvgsub'); if (e) e.textContent = kvgSummary(); }

// Chạy một đợt tải (song song vài luồng). job.cancel = true để dừng giữa chừng.
function kvgStart(codes, auto, onProgress) {
  const job = { auto, cancel: false, r: { ok: 0, missing: 0, error: 0 }, n: 0, total: codes.length };
  KVG.job = job;
  job.done = (async () => {
    const cache = await kvgCache(); let i = 0;
    const worker = async () => {
      while (i < codes.length && !job.cancel) {
        const k = codes[i++], [s] = await kvgFetch(k, cache);
        job.r[s]++; job.n++; if (s === 'missing') KVG.missing.add(k);
        if (onProgress) onProgress(job);
      }
    };
    await Promise.all(Array.from({ length: Math.min(KVG.POOL, codes.length) }, worker));
    return job;
  })().finally(() => { if (KVG.job === job) KVG.job = null; if (!job.r.error) KVG.cool = 0; kvgSaveMissing(); kvgRefreshSub(); });
  return job;
}

// Tự tải ở nền mỗi khi danh sách thẻ đổi (đăng nhập, thêm/nhập/sửa thẻ, có mạng lại). Gộp nhiều lần gọi liên tiếp thành một.
function kvgAutoSync() {
  if (!S.user || !navigator.onLine) return;
  clearTimeout(KVG.timer);
  KVG.timer = setTimeout(async () => {
    if (KVG.job || !S.user || !navigator.onLine || Date.now() < KVG.cool) return;
    await kvgInit(); const p = kvgPlan(); kvgRefreshSub();
    if (!p.codes.length) return;
    const r = (await kvgStart(p.codes, true).done).r;
    if (r.error) KVG.cool = Date.now() + 60000;                                       // lỗi mạng: nghỉ 1 phút rồi mới tự thử lại, tránh gọi dồn dập
  }, 1500);
}
window.addEventListener('online', () => { KVG.cool = 0; kvgAutoSync(); });   // có mạng lại → thử ngay, không chờ hết thời gian nghỉ

// ── Nút "Tải toàn bộ nét cho thẻ" ───────────────────────────────────────────
ACT.kvgAll = async () => {
  if (!navigator.onLine) return toast('Cần có mạng để tải nét', true);
  if (KVG.job) { if (!KVG.job.auto) return; KVG.job.cancel = true; await KVG.job.done; }   // đang tải ở nền → dừng nó, rồi làm theo đúng danh sách còn thiếu
  await kvgInit(); const p = kvgPlan();
  if (!p.total) return toast('Chưa có thẻ kanji nào');
  if (!p.todo) return toast(p.none ? `Mọi thẻ đã được xử lý — ${p.none} thẻ không có dữ liệu nét` : 'Tất cả thẻ kanji đã có dữ liệu nét');
  let job = null;
  const s = openSheet(`<h2>筆 Tải nét cho thẻ kanji</h2>
    <p class="small mute" style="margin-top:0">Đã có nét: <b>${p.ok}</b>/${p.total} thẻ. Chỉ tải <b>${p.todo}</b> thẻ còn thiếu (${p.codes.length} chữ).</p>
    <div class="meter"><i id="kvg-bar" style="width:0"></i></div><p class="small" id="kvg-msg" style="margin:8px 0 14px">Đang tải…</p>
    <div class="row"><button class="btn grow" id="kvg-x">Dừng</button></div>`, { onClose: () => { if (job && !job.finished) job.cancel = true; } });
  const bar = s.$('#kvg-bar'), msg = s.$('#kvg-msg'), btn = s.$('#kvg-x'); btn.onclick = () => s.close();
  job = kvgStart(p.codes, false, j => { bar.style.width = (j.n / j.total * 100) + '%'; msg.textContent = `Đang tải ${j.n}/${j.total} chữ…`; });
  await job.done; job.finished = true;
  const r = job.r, parts = [`Đã tải ${r.ok} chữ`];
  if (r.missing) parts.push(`${r.missing} chữ không có trong KanjiVG`);
  if (r.error) parts.push(`${r.error} chữ lỗi mạng — bấm lại để tải tiếp`);
  if (job.cancel && job.n < job.total) parts.push('đã dừng');
  bar.style.width = (job.n / job.total * 100) + '%'; msg.textContent = parts.join(' · ') + '.'; btn.textContent = 'Đóng'; btn.classList.add('primary');
  kvgRefreshSub();
};

// ── Số nét (bảng data/kanji_strokes.txt tạo từ KanjiVG) ─────────────────────
let KSTROKES = null, _kstrokes = null;
const loadStrokes = () => _kstrokes ||= (async () => {
  const r = await fetch('data/kanji_strokes.txt'); if (!r.ok) throw new Error('HTTP ' + r.status);
  const m = new Map(); for (const line of (await r.text()).split('\n')) { const [n, cs] = line.split('\t'); if (cs) for (const ch of cs) m.set(ch, +n); }
  return KSTROKES = m;
})().catch(e => { _kstrokes = null; throw e; });
loadStrokes().catch(() => { });   // nạp sẵn lúc mở app để chi tiết thẻ tra được ngay
// Số nét để hiển thị: 1 kanji → số đã nhập tay hoặc số của KanjiVG; nhiều kanji → "4 - 5" (chữ KanjiVG không có → "?"); không tra được → ''
function strokeText(c) {
  const ks = [...(c.character || '')].filter(isKanjiChar);
  if (ks.length === 1) return c.stroke_count || (KSTROKES && KSTROKES.get(ks[0])) || '';
  if (!ks.length) return c.stroke_count || '';
  const ns = ks.map(ch => (KSTROKES && KSTROKES.get(ch)) || '?');
  return ns.every(n => n === '?') ? '' : ns.join(' - ');
}

// ── Hộp thoại xem thứ tự nét ────────────────────────────────────────────────
// Bảng 7 màu xoay vòng giống Mazii; ô màu đen (#1b1b1a) thay bằng màu chữ của giao diện để vẫn rõ khi dùng nền tối
const KVG_COLORS = ['#1371e2', '#e65f50', 'var(--text)', '#31cc66', '#ffb700', '#a252d5', '#ff9bcb'];
const KVG_SPEEDS = [0.5, 1, 1.5, 2];
const kvgOpt = () => { const o = { num: true, color: true, speed: 1, ...LS.get('jp_kvg_opt', {}) }; if (!KVG_SPEEDS.includes(o.speed)) o.speed = 1; return o; };   // nhớ "số thứ tự" / "tô màu" / tốc độ
let _kvgLib = null;
const kvgScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không nạp được ' + src)); document.head.appendChild(s); });
const kvgLib = () => window.Dmak ? Promise.resolve() : (_kvgLib ||= kvgScript('vendor/raphael.min.js').then(() => kvgScript('vendor/dmak.js')).catch(e => { _kvgLib = null; throw e; }));

ACT.kvgView = async el => {
  const c = S.byId.get(el.dataset.id); if (!c) return;
  const codes = kvgCodes(c); if (!codes.length) return toast('Thẻ này không có chữ nào có dữ liệu nét', true);
  const id = 'kvg' + Date.now().toString(36); let dm = null;
  const s = openSheet(`<h2><span class="jp">${esc(c.character)}</span> · Thứ tự nét</h2>
    <div class="kvg-wrap"><div class="kvg-stage" id="${id}"><p class="mute small">Đang tải nét…</p></div><button class="iconbtn kvg-replay" id="${id}-a" title="Viết lại từ đầu" hidden>↻</button></div>
    <p class="small mute" id="${id}-i" style="text-align:center;margin:0 0 10px"></p>
    <div class="row kvg-ctl" id="${id}-c" hidden>
      <button class="btn" id="${id}-r" title="Về đầu">⏮</button><button class="btn" id="${id}-p" title="Lùi 1 nét">◀ 1 nét</button>
      <button class="btn primary" id="${id}-g">⏯ Phát / dừng</button><button class="btn" id="${id}-n" title="Thêm 1 nét">1 nét ▶</button></div>
    <div class="chips kvg-speed" id="${id}-v" role="group" aria-label="Tốc độ phát" hidden><span class="small mute">Tốc độ</span>${KVG_SPEEDS.map(v => `<button type="button" class="chip" data-v="${v}">${v}×</button>`).join('')}</div>
    <div class="row small kvg-opts" id="${id}-x"><label class="row"><input type="checkbox" id="${id}-o"> Số thứ tự nét</label><label class="row"><input type="checkbox" id="${id}-m"> Tô màu từng nét</label></div>
    <p class="small mute" style="text-align:center;margin:10px 0 0">Dữ liệu nét: KanjiVG (CC BY-SA 3.0)</p>`, { onClose: () => { if (dm) dm.pause(); } });
  const stage = s.$('#' + id), info = s.$('#' + id + '-i'), ctl = s.$('#' + id + '-c');
  try {
    const [res] = await Promise.all([Promise.all(codes.map(kvgText)), kvgLib()]);
    const bad = res.filter(r => r.s !== 'ok'), data = res.filter(r => r.s === 'ok').map(r => kvgParse(r.txt));
    if (!data.length) { stage.innerHTML = ''; info.textContent = bad.some(r => r.s === 'offline') ? 'Chưa có dữ liệu nét của chữ này trên máy — cần mạng để tải lần đầu.' : bad.some(r => r.s === 'error') ? 'Không tải được dữ liệu nét — kiểm tra mạng rồi thử lại.' : 'Chữ này không có trong dữ liệu KanjiVG.'; s.$('#' + id + '-x').hidden = true; return; }
    const total = data.reduce((n, d) => n + d.length, 0), label = n => { info.textContent = `Nét ${n}/${total}` + (bad.length ? ` · ${bad.length} chữ không có nét` : ''); };
    const st = getComputedStyle(document.documentElement), col = v => v.startsWith('var(') ? st.getPropertyValue(v.slice(4, -1)).trim() : v;
    const opt = kvgOpt(), boxNum = s.$('#' + id + '-o'), boxCol = s.$('#' + id + '-m');
    boxNum.checked = opt.num; boxCol.checked = opt.color;
    let speed = opt.speed; const chips = [...s.$('#' + id + '-v').children].filter(b => b.dataset.v);
    const build = () => {
      if (dm) dm.pause(); stage.innerHTML = '';
      const o = { num: boxNum.checked, color: boxCol.checked, speed }; LS.set('jp_kvg_opt', o);
      chips.forEach(b => { b.classList.toggle('on', +b.dataset.v === speed); b.setAttribute('aria-pressed', +b.dataset.v === speed); });
      dm = new Dmak('', { skipLoad: true, element: id, uri: '', autoplay: false, step: 0.014 / speed, width: data.length > 1 ? 150 : 220, height: data.length > 1 ? 150 : 220,
        stroke: { animated: { drawing: true, erasing: false }, colors: o.color ? KVG_COLORS.map(col) : null,
          order: { visible: o.num, attr: { 'font-size': '8', fill: col('var(--mute)') } }, attr: { active: col('var(--accent)'), stroke: col('var(--text)'), 'stroke-width': 3 } },
        grid: { show: true, attr: { stroke: col('var(--line)'), 'stroke-width': 0.5, 'stroke-dasharray': '--' } },
        drew: i => label(i + 1), erased: i => label(i) });
      dm.prepare(data); label(0); dm.render();
    };
    ctl.hidden = false; s.$('#' + id + '-a').hidden = false; s.$('#' + id + '-v').hidden = false; build();
    const playing = () => dm.timeouts.play.length > 0;
    s.$('#' + id + '-g').onclick = () => { if (playing()) return dm.pause(); if (dm.pointer >= dm.strokes.length) { dm.erase(); label(0); } dm.render(); };
    s.$('#' + id + '-r').onclick = () => { dm.pause(); dm.erase(); label(0); };
    s.$('#' + id + '-p').onclick = () => { dm.pause(); dm.eraseLastStrokes(1); };
    s.$('#' + id + '-n').onclick = () => { dm.pause(); dm.renderNextStrokes(1); };
    boxNum.onchange = boxCol.onchange = build;
    chips.forEach(b => b.onclick = () => { speed = +b.dataset.v; build(); });   // đổi tốc độ → viết lại từ đầu với tốc độ mới
    s.$('#' + id + '-a').onclick = () => { dm.pause(); dm.erase(); label(0); dm.render(); };   // ↻ như Mazii: xóa rồi viết lại từ đầu
  } catch (e) { stage.innerHTML = ''; info.textContent = 'Không mở được hộp thoại nét: ' + e.message; }
};
