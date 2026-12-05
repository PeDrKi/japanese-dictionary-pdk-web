/* write.js — Luyện viết: viết chữ bằng chuột / ngón tay / bút, chấm từng nét theo thứ tự nét KanjiVG (js/kanjivg.js).
   Mỗi nét người dùng được so với nét chuẩn: lấy mẫu lại 24 điểm, khoảng cách trung bình (hệ 109×109 của KanjiVG),
   phạt lệch độ dài và lệch hướng đầu→cuối. Không cần mô hình học máy.
   3 độ khó: Dễ (chữ mờ, nét sai phải viết lại mới đi tiếp) · Trung bình (không chữ mờ, chấm khi đủ nét) · Khó (không cho biết số nét). */
'use strict';

const WR = { N: 24, M: 48, THR: 16,
  LEVELS: [['easy', 'Dễ'], ['mid', 'Trung bình'], ['hard', 'Khó']],
  HINT: { easy: 'Có chữ mờ · nét sai phải viết lại', mid: 'Không chữ mờ · chấm khi đủ nét', hard: 'Không cho biết số nét' },
  PREC: [[20, 'Rộng'], [16, 'Vừa'], [12, 'Chặt']] };

// ── Hình học (thuần, test được trong Node) ──────────────────────────────────
const wrLen = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
function wrResample(p, n = WR.N) {
  const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const T = d[d.length - 1] || 1, o = []; let j = 0;
  for (let k = 0; k < n; k++) {
    const t = T * k / (n - 1); while (j < p.length - 2 && d[j + 1] < t) j++;
    const q = p[j + 1] || p[j], s = d[j + 1] - d[j] || 1, a = Math.min(1, Math.max(0, (t - d[j]) / s));
    o.push([p[j][0] + (q[0] - p[j][0]) * a, p[j][1] + (q[1] - p[j][1]) * a]);
  }
  return o;
}
// Điểm lệch giữa nét viết u và nét chuẩn r (càng nhỏ càng giống). Có hướng: viết ngược chiều bị phạt nặng.
function wrCost(u, r) {
  const a = wrResample(u), b = wrResample(r); let d = 0;
  for (let i = 0; i < WR.N; i++) d += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]);
  d /= WR.N;
  const la = wrLen(u), lb = wrLen(r);
  const v1 = [u[u.length - 1][0] - u[0][0], u[u.length - 1][1] - u[0][1]], v2 = [r[r.length - 1][0] - r[0][0], r[r.length - 1][1] - r[0][1]];
  const cs = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) + 1e-6);
  const dirPen = Math.min(la, lb) > 10 ? 40 * Math.max(0, 0.6 - cs) : 0;            // lệch hướng > ~53° (nét đủ dài)
  return d + 10 * Math.abs(Math.log((la + 4) / (lb + 4))) + dirPen;
}
// Chấm nét thứ i. → { s: 'ok' | 'order' | 'rev' | 'bad' | 'extra', tgt: nét chuẩn để chỉnh về, msg }
function wrGradeOne(u, i, ref, thr = WR.THR) {
  if (i >= ref.length) return { s: 'extra', tgt: null, msg: 'nét thừa' };
  const c = wrCost(u, ref[i]); let oj = -1, oc = 1e9;
  ref.forEach((r, j) => { if (j !== i) { const x = wrCost(u, r); if (x < oc) { oc = x; oj = j; } } });
  const order = { s: 'order', tgt: ref[oj], msg: 'sai thứ tự: đây là nét ' + (oj + 1) + ' của chữ chuẩn' };
  if (c <= thr && oc <= thr && oc < c * 0.5) return order;                             // nét nhỏ nằm sát nhau (vd. nét 6/7 của 曜): khớp nét khác tốt hơn hẳn
  if (c <= thr) return { s: 'ok', tgt: ref[i], msg: 'đúng (lệch ' + c.toFixed(1) + ')' };
  if (wrCost(u.slice().reverse(), ref[i]) <= thr) return { s: 'rev', tgt: ref[i], msg: 'đúng hình nhưng viết ngược hướng' };
  if (oc <= thr) return order;
  return { s: 'bad', tgt: ref[i], msg: 'sai hình (lệch ' + c.toFixed(1) + ')' };
}
const wrGrade = (us, ref, thr) => us.map((u, i) => wrGradeOne(u, i, ref, thr));
// Chạm ngắn (không kéo) = "dấu chấm": chỉ nhận khi chữ có nét ngắn (vd. 丶 trong 犬, dấu ゛ của が).
// Dựng nét ngắn cùng độ dài + hướng với nét ngắn gần chỗ chạm nhất, đặt tâm tại chỗ chạm → chấm được như mọi nét khác. Không có nét ngắn → null.
const WR_DOT = 12;
function wrDot(p, ref) {
  let best = null, bd = 1e9;
  for (const r of ref) {
    const L = wrLen(r); if (L >= WR_DOT) continue;
    const c = r[Math.floor(r.length / 2)], d = Math.hypot(c[0] - p[0], c[1] - p[1]);
    if (d < bd) { bd = d; best = r; }
  }
  if (!best) return null;
  const a = best[0], b = best[best.length - 1], m = best[Math.floor(best.length / 2)], dx = (b[0] - a[0]) / 2, dy = (b[1] - a[1]) / 2;
  return [[p[0] - dx, p[1] - dy], [p[0], p[1]], [p[0] + dx, p[1] + dy]];
}

// ── Dữ liệu nét: dùng kho KanjiVG của app (tải / cache offline ở js/kanjivg.js) ──
const wrChars = c => [...(c.character || '')].filter(ch => !/\s/.test(ch));
// Kana có file nét trong data/kanjivg (tạo từ danh sách file thật; thiếu ゠ ヿ ゟ và dấu nối rời)
const WR_KANA = 'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ゛゜ゝゞァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶヷヸヹヺ・ーヽヾ';
// Viết được = MỌI ký tự đều có dữ liệu nét thật: kanji nằm trong bảng KSTROKES (data/kanji_strokes.txt), kana nằm trong WR_KANA.
// Bảng chưa nạp xong (vừa mở app) → tạm dùng phạm vi ký tự như trước; 々 ー ・ số, chữ Latin... → không viết được.
const wrCharOk = ch => (typeof KSTROKES !== 'undefined' && KSTROKES) ? (KSTROKES.has(ch) || WR_KANA.includes(ch)) : kvgHas(ch);
const wrEligible = c => { const cs = wrChars(c); return cs.length > 0 && cs.every(wrCharOk); };
function wrSample(d) {   // path SVG → polyline (để trình duyệt tự tính đường cong)
  const svg = wrSample.svg ||= Object.assign(document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg')), {});
  svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p);
  const L = p.getTotalLength(), n = Math.max(8, Math.ceil(L / 2)), o = [];
  for (let i = 0; i <= n; i++) { const q = p.getPointAtLength(L * i / n); o.push([q.x, q.y]); }
  p.remove(); return o;
}
const WR_MEM = new Map();
// → mảng nét (polyline) | { s: 'missing' | 'offline' | 'error' }
async function wrLoadChar(ch) {
  if (WR_MEM.has(ch)) return WR_MEM.get(ch);
  const r = await kvgText(kvgCode(ch));
  if (r.s !== 'ok') return { s: r.s };
  const strokes = kvgParse(r.txt).map(s => wrSample(s.path));
  if (!strokes.length) return { s: 'missing' };
  WR_MEM.set(ch, strokes); return strokes;
}

// ── Khung viết ──────────────────────────────────────────────────────────────
// o: { chars: [{ ch, ref }], level, thr, onGraded(ok) — gọi 1 lần khi chấm xong chữ cuối, onNext() }
// Trả về hàm dọn dẹp (gỡ phím tắt, dừng hoạt ảnh).
function wrMount(host, o) {
  const level = o.level || 'easy', thr = o.thr || WR.THR, nChar = o.chars.length;
  host.innerHTML = `<div class="wr">
    ${nChar > 1 ? '<div class="wr-slots jp"></div>' : ''}
    <div class="wr-main"><canvas class="wr-cv" width="720" height="720" aria-label="Khung viết. Chuột phải hoặc Ctrl+Z: xoá nét cuối"></canvas>
    <div class="wr-side"><div class="wr-prog"></div><div class="wr-msg" role="status"></div>
      <div class="row wrap wr-btns">
        ${level === 'easy' ? '' : '<button type="button" class="btn primary" data-w="go" title="Phím tắt: Enter hoặc Space">Chấm</button>'}
        <button type="button" class="btn" data-w="clear" title="Phím tắt: Backspace hoặc Delete">Viết lại</button>
        <button type="button" class="btn" data-w="ans" title="Xem thứ tự viết chuẩn từng nét">Đáp án</button>
        <button type="button" class="btn" data-w="view" hidden>Xem nét của tôi</button>
        <button type="button" class="btn primary" data-w="next" hidden title="Enter">Tiếp ›</button>
      </div>
      <div class="wr-legend small mute"><i style="background:var(--ok)"></i>đúng <i style="background:var(--accent)"></i>sai thứ tự / ngược hướng <i style="background:var(--bad)"></i>sai hình</div>
      <div class="wr-log"></div></div></div></div>`;
  const q = s => host.querySelector(s), cv = q('.wr-cv'), cx = cv.getContext('2d'), S = cv.width / 109;
  let cssMemo = {};      // xóa ở đầu mỗi lần vẽ: getComputedStyle cho từng nét ở mỗi pointermove làm giật máy yếu
  const css = n => cssMemo[n] ??= (getComputedStyle(host).getPropertyValue(n).trim() || '#888');
  const COL = { ok: '--ok', order: '--accent', rev: '--accent', bad: '--bad', extra: '--bad' };
  let ci = 0, ref, us, bad, cur = null, curId = -1, res, sel, ansP, ansSel, anim = 0, ansAnim = 0, t = 0, showMine = false;
  let mistakes = 0, peeked = false, reported = false;
  const graded = new Array(nChar).fill(false);

  const btn = n => q(`[data-w="${n}"]`);
  const setMsg = (h, c) => { const m = q('.wr-msg'); m.textContent = h; m.style.color = c ? `var(${c})` : ''; };
  const startMsg = () => setMsg((graded[ci] ? 'Kết quả chữ này đã được tính, viết thêm để luyện hoặc bấm Tiếp. ' : '') + (level === 'easy' ? 'Viết nét thứ ' + (us.length + 1) + '.' : level === 'mid' ? 'Viết cả chữ (' + ref.length + ' nét).' : 'Viết cả chữ, xong thì bấm Chấm.'));
  function load(i) {
    ci = i; ref = o.chars[i].ref; us = []; bad = null; res = null; sel = -1; showMine = false; t = 0; hideAns();
    cancelAnimationFrame(anim); btn('view').hidden = true; btn('next').hidden = !graded[i];
    const sl = q('.wr-slots'); if (sl) sl.innerHTML = o.chars.map((c, k) => `<span class="${k === i ? 'on' : ''}">${k < i || graded[k] ? esc(c.ch) : '?'}</span>`).join('');
    startMsg(); renderLog(); draw();
  }

  // ── Vẽ ──
  const line = (p, col, w) => { if (p.length < 2) return; cx.strokeStyle = col; cx.lineWidth = w; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(p[0][0] * S, p[0][1] * S); for (const r of p) cx.lineTo(r[0] * S, r[1] * S); cx.stroke(); };
  const num = (p, k, col) => { cx.font = '600 26px ' + css('--sans'); cx.fillStyle = col; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(k, p[0][0] * S - 18, p[0][1] * S - 16); };
  function draw() {
    cssMemo = {};
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.setLineDash([8, 8]); cx.strokeStyle = css('--line'); cx.lineWidth = 2; cx.beginPath();
    cx.moveTo(cv.width / 2, 0); cx.lineTo(cv.width / 2, cv.height); cx.moveTo(0, cv.height / 2); cx.lineTo(cv.width, cv.height / 2); cx.stroke(); cx.setLineDash([]);
    if (ansP >= 0) {   // đáp án: vẽ lần lượt từng nét chuẩn
      ref.forEach((r, i) => {
        if (i > ansP) return; const f = Math.min(1, ansP - i), p = r.slice(0, Math.max(2, Math.ceil(r.length * f))), on = i === ansSel;
        cx.globalAlpha = ansSel < 0 || on ? 1 : 0.2; line(p, css(on || i + 1 > ansP ? '--info' : '--text'), on ? 22 : 14); num(r, i + 1, css('--info')); cx.globalAlpha = 1;
      });
      return;
    }
    if (level === 'easy' && !res) ref.forEach(r => line(r, css('--guide'), 18));
    if (!res) { us.forEach(u => line(u, css('--text'), 12)); if (bad) line(bad, css('--bad'), 12); if (cur) line(cur, css('--mute'), 12); }
    else {
      const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, k = showMine ? 0 : e;   // nét tay → chữ chuẩn
      res.forEach((r, i) => {
        const a = wrResample(us[i], WR.M); let p = a;
        if (r.tgt) { const b = wrResample(r.tgt, WR.M); p = a.map((x, j) => [x[0] + (b[j][0] - x[0]) * k, x[1] + (b[j][1] - x[1]) * k]); }
        const col = css(COL[r.s]), on = i === sel; cx.globalAlpha = sel < 0 || on ? 1 : 0.2; line(p, col, on ? 22 : 12 + 2 * k); num(p, i + 1, col); cx.globalAlpha = 1;
      });
    }
    q('.wr-prog').textContent = level === 'hard' && !res ? us.length + ' nét' : us.length + ' / ' + ref.length + ' nét';
  }
  // danh sách nét: khi xem đáp án là các nét chuẩn, sau khi chấm là kết quả từng nét
  function renderLog() {
    const L = q('.wr-log');
    if (ansP >= 0) { L.innerHTML = ref.map((_, i) => `<button type="button" data-i="${i}"${i === ansSel ? ' class="on"' : ''}><span style="color:var(--info)">Nét ${i + 1}</span></button>`).join(''); return; }
    L.innerHTML = res ? res.map((r, i) => `<button type="button" data-i="${i}"${i === sel ? ' class="on"' : ''}><span style="color:var(${COL[r.s]})">Nét ${i + 1}:</span> <span class="mute">${esc(r.msg)}</span></button>`).join('') : '';
  }

  // ── Chấm ──
  function check() {
    if (level === 'easy' && us.length < ref.length) return setMsg('Còn ' + (ref.length - us.length) + ' nét. Viết nét thứ ' + (us.length + 1) + '.', '--bad');
    if (!us.length) return setMsg('Viết ít nhất một nét trước khi chấm.', '--bad');
    sel = -1; res = wrGrade(us, ref, thr);
    const ok = res.filter(r => r.s === 'ok').length, all = ok === ref.length && us.length === ref.length, miss = ref.length - us.length;
    if (!graded[ci] && !all) mistakes++;
    if (all) setMsg('Đúng chữ, đúng thứ tự và hướng tất cả ' + ref.length + ' nét.', '--ok');
    else setMsg('Đúng ' + ok + '/' + ref.length + ' nét' + (miss > 0 ? ', thiếu ' + miss + ' nét' : '') + (us.length > ref.length ? ', thừa ' + (us.length - ref.length) + ' nét' : '') + '.', '--bad');
    graded[ci] = true; renderLog();
    showMine = false; btn('view').hidden = false; btn('view').textContent = 'Xem nét của tôi';
    const last = ci === nChar - 1; btn('next').hidden = false; btn('next').textContent = last ? 'Tiếp ›' : 'Chữ tiếp ›';
    if (last && !reported && graded.every(Boolean)) { reported = true; o.onGraded?.(mistakes === 0 && !peeked); }
    t = 0; draw(); const t0 = performance.now() + 900;
    const step = now => { t = Math.min(1, Math.max(0, (now - t0) / 800)); draw(); if (t < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  }
  const reset = () => load(ci);
  const undo = () => {
    if (ansP >= 0) return;
    if (bad && !res) { bad = null; draw(); return; }
    if (res) { res = null; sel = -1; cancelAnimationFrame(anim); btn('view').hidden = true; renderLog(); }
    us.pop(); startMsg(); draw();
  };
  const next = () => { if (!graded[ci]) return; if (ci < nChar - 1) load(ci + 1); else o.onNext?.(); };
  function hideAns() { ansP = -1; ansSel = -1; cancelAnimationFrame(ansAnim); const b = btn('ans'); if (b) b.textContent = 'Đáp án'; }
  function toggleAns() {
    if (ansP >= 0) { hideAns(); renderLog(); draw(); return; }
    if (!graded[ci] && !peeked) { peeked = true; toast('Đã xem đáp án — thẻ này sẽ tính là chưa nhớ'); }
    btn('ans').textContent = 'Ẩn đáp án'; ansSel = -1; ansP = 0; renderLog(); const t0 = performance.now();
    const step = now => { ansP = Math.min(ref.length, (now - t0) / 450); draw(); if (ansP < ref.length) ansAnim = requestAnimationFrame(step); };
    ansAnim = requestAnimationFrame(step);
  }

  // ── Viết ──
  const pt = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 109, (e.clientY - b.top) / b.height * 109]; };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (e.button === 2 && e.pointerType === 'mouse') { undo(); return; }
    if (e.button !== 0 || ansP >= 0 || res || cur) return;                       // đang có nét → bỏ qua con trỏ thứ hai
    try { cv.setPointerCapture(e.pointerId); } catch { /* con trỏ giả lập */ }
    bad = null; cur = [pt(e)]; curId = e.pointerId; draw();
  });
  cv.addEventListener('pointermove', e => {
    if (!cur || e.pointerId !== curId) return;
    const co = e.getCoalescedEvents ? e.getCoalescedEvents() : null;               // một số trình duyệt trả mảng rỗng
    for (const ev of (co && co.length ? co : [e])) cur.push(pt(ev)); draw();
  });
  cv.addEventListener('pointercancel', e => { if (e.pointerId !== curId) return; cur = null; draw(); });
  cv.addEventListener('pointerup', e => {
    if (!cur || e.pointerId !== curId) return; let u = cur; cur = null;
    if (wrLen(u) < 3) { u = wrDot(u[0], ref); if (!u) { draw(); return; } }          // chạm ngắn: chỉ tính khi chữ có nét ngắn (dấu chấm)
    if (level === 'easy') {   // chấm ngay từng nét: sai thì phải viết lại đúng nét đó mới đi tiếp
      const i = us.length, r = wrGradeOne(u, i, ref, thr);
      if (r.s === 'ok') { us.push(u); draw(); if (us.length === ref.length) check(); else setMsg('Đúng. Viết nét thứ ' + (i + 2) + '.', '--ok'); }
      else { bad = u; if (!graded[ci]) mistakes++; draw(); setMsg('Nét ' + (i + 1) + ': ' + r.msg + '. Viết lại nét này.', '--bad'); }
      return;
    }
    us.push(u); draw(); if (level === 'mid' && us.length === ref.length) check();
  });
  host.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const w = b.dataset.w;
    if (w === 'go') check(); else if (w === 'clear') reset(); else if (w === 'ans') toggleAns(); else if (w === 'next') next();
    else if (w === 'view') { cancelAnimationFrame(anim); showMine = !showMine; t = 1; b.textContent = showMine ? 'Xem chữ chuẩn' : 'Xem nét của tôi'; draw(); }
    else if (b.dataset.i != null) {   // chọn 1 nét trong danh sách để làm nổi bật (bấm lại để bỏ)
      const i = +b.dataset.i;
      if (ansP >= 0) { ansSel = ansSel === i ? -1 : i; renderLog(); draw(); }
      else if (res) { sel = sel === i ? -1 : i; renderLog(); if (t >= 1 || showMine) draw(); }
    }
  });
  const onKey = e => {
    if (!host.isConnected || e.isComposing || (typeof layers !== 'undefined' && layers.length > 1)) return;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    else if (plain && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); reset(); }
    else if (plain && (e.key === 'Enter' || e.key === ' ') && e.target.tagName !== 'SELECT') {   // chặn luôn việc nút đang focus bị bấm lại
      e.preventDefault(); if (e.repeat) return;
      if (graded[ci] && (res || level === 'easy')) next(); else if (!res) check();
    }
  };
  document.addEventListener('keydown', onKey);
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)'); mq?.addEventListener?.('change', draw);
  load(0);
  return () => { document.removeEventListener('keydown', onKey); mq?.removeEventListener?.('change', draw); cancelAnimationFrame(anim); cancelAnimationFrame(ansAnim); };
}
