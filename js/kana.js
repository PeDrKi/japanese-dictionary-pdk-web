/* kana.js — Khác → "Học bảng chữ cái": hiragana + katakana.
   4 chế độ: Bảng (xem, chạm để xem chi tiết) · Học (theo hàng, thẻ lật, thẻ ôn chữ khó) · Luyện (chọn đáp án / gõ romaji) · Viết (tập viết nét, dùng js/write.js).
   Tiến độ chỉ lưu trên thiết bị này (localStorage) — KHÔNG đồng bộ Supabase, không đổi schema. */
'use strict';

// ── Dữ liệu: "chữ:romaji/cách-gõ-khác", '-' = ô trống trong bảng. Katakana suy ra từ hiragana (+0x60). ──
const KN_SPEC = [
  ['basic', 'a', 'あ:a い:i う:u え:e お:o'], ['basic', 'ka', 'か:ka き:ki く:ku け:ke こ:ko'],
  ['basic', 'sa', 'さ:sa し:shi/si す:su せ:se そ:so'], ['basic', 'ta', 'た:ta ち:chi/ti つ:tsu/tu て:te と:to'],
  ['basic', 'na', 'な:na に:ni ぬ:nu ね:ne の:no'], ['basic', 'ha', 'は:ha ひ:hi ふ:fu/hu へ:he ほ:ho'],
  ['basic', 'ma', 'ま:ma み:mi む:mu め:me も:mo'], ['basic', 'ya', 'や:ya - ゆ:yu - よ:yo'],
  ['basic', 'ra', 'ら:ra り:ri る:ru れ:re ろ:ro'], ['basic', 'wa', 'わ:wa - - - を:wo/o'], ['basic', 'n', 'ん:n/nn'],
  ['dak', 'ga', 'が:ga ぎ:gi ぐ:gu げ:ge ご:go'], ['dak', 'za', 'ざ:za じ:ji/zi ず:zu ぜ:ze ぞ:zo'],
  ['dak', 'da', 'だ:da ぢ:ji/di づ:zu/du で:de ど:do'], ['dak', 'ba', 'ば:ba び:bi ぶ:bu べ:be ぼ:bo'], ['dak', 'pa', 'ぱ:pa ぴ:pi ぷ:pu ぺ:pe ぽ:po'],
  ['yoon', 'kya', 'きゃ:kya きゅ:kyu きょ:kyo'], ['yoon', 'sha', 'しゃ:sha/sya しゅ:shu/syu しょ:sho/syo'],
  ['yoon', 'cha', 'ちゃ:cha/tya/cya ちゅ:chu/tyu/cyu ちょ:cho/tyo/cyo'], ['yoon', 'nya', 'にゃ:nya にゅ:nyu にょ:nyo'],
  ['yoon', 'hya', 'ひゃ:hya ひゅ:hyu ひょ:hyo'], ['yoon', 'mya', 'みゃ:mya みゅ:myu みょ:myo'], ['yoon', 'rya', 'りゃ:rya りゅ:ryu りょ:ryo'],
  ['yoon', 'gya', 'ぎゃ:gya ぎゅ:gyu ぎょ:gyo'], ['yoon', 'ja', 'じゃ:ja/zya/jya じゅ:ju/zyu/jyu じょ:jo/zyo/jyo'],
  ['yoon', 'bya', 'びゃ:bya びゅ:byu びょ:byo'], ['yoon', 'pya', 'ぴゃ:pya ぴゅ:pyu ぴょ:pyo'],
];
const KN_GROUPS = { basic: 'Âm cơ bản', dak: 'Âm đục và bán đục', yoon: 'Âm ghép' };
const KN_COLS = { basic: 5, dak: 5, yoon: 3 };
const KN_STAT = { new: 'Chưa học', learn: 'Đang học', hard: 'Hay nhầm', known: 'Đã nhớ' };
const knKata = s => [...s].map(c => (c >= 'ぁ' && c <= 'ゖ') ? String.fromCharCode(c.charCodeAt(0) + 0x60) : c).join('');
const KN_ROWS = KN_SPEC.map(([grp, id, spec]) => ({ grp, id, cells: spec.split(' ').map(t => {
  if (t === '-') return null;
  const [ch, r] = t.split(':'), [ro, ...alt] = r.split('/'); return { ch, ro, alt };
}) }));
const KN_ITEMS = [], KN_BY = new Map();
(() => {
  const seen = { hira: new Set(), kata: new Set() };
  for (const sc of ['hira', 'kata']) for (const row of KN_ROWS) for (const c of row.cells) {
    if (!c) continue;
    const ch = sc === 'hira' ? c.ch : knKata(c.ch);
    // dup: cách đọc trùng chữ đứng trước (ぢ=ji, づ=zu) → không đưa vào câu hỏi "romaji → chọn chữ" (mơ hồ)
    const it = { ch, ro: c.ro, alt: c.alt, row: row.id, grp: row.grp, sc, pair: sc === 'hira' ? knKata(c.ch) : c.ch, dup: seen[sc].has(c.ro) };
    seen[sc].add(c.ro); KN_ITEMS.push(it); KN_BY.set(ch, it);
  }
})();
const knRowItems = (row, sc) => row.cells.filter(Boolean).map(c => KN_BY.get(sc === 'hira' ? c.ch : knKata(c.ch)));
const knNorm = s => String(s || '').trim().toLowerCase().replace(/[\s'’\-]/g, '');

// ── Tiến độ + cấu hình (localStorage, chỉ trên thiết bị này) ──
const KN_KEY = 'jpdic-kana-v1';
const KN = { tab: 'chart', sc: 'hira', hide: false, dsc: 'hira', scope: 'basic', n: 10, mode: 'pick', wl: 'easy', lim: 0 };   // lim: giới hạn giây cho mỗi chữ khi luyện (0 = không giới hạn)
let KNP = null;     // { st: { 'あ': [đúng, sai, chuỗi đúng liên tiếp] }, tm: { 'あ': [số lần, tổng ms, nhanh nhất ms] } }
function knP() {
  if (KNP) return KNP;
  KNP = { st: {}, tm: {} };
  try {
    const j = JSON.parse(localStorage.getItem(KN_KEY) || 'null');
    if (j && typeof j === 'object') {
      if (j.st && typeof j.st === 'object') for (const [k, v] of Object.entries(j.st)) if (KN_BY.has(k) && Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) KNP.st[k] = v.map(x => Math.max(0, Math.floor(x)));
      if (j.tm && typeof j.tm === 'object') for (const [k, v] of Object.entries(j.tm)) if (KN_BY.has(k) && Array.isArray(v) && v.length === 3 && v.every(x => Number.isFinite(x) && x >= 0) && v[0] >= 1) KNP.tm[k] = v.map(Math.round);
      const c = j.cfg || {};
      if (['chart', 'learn', 'drill', 'write'].includes(c.tab)) KN.tab = c.tab;
      if (['hira', 'kata'].includes(c.sc)) KN.sc = c.sc;
      if (['hira', 'kata', 'both'].includes(c.dsc)) KN.dsc = c.dsc;
      if (['basic', 'dak', 'yoon', 'all', 'hard'].includes(c.scope)) KN.scope = c.scope;
      if ([0, 10, 20].includes(c.n)) KN.n = c.n;
      if (['pick', 'rpick', 'type'].includes(c.mode)) KN.mode = c.mode;
      if (['easy', 'mid', 'hard'].includes(c.wl)) KN.wl = c.wl;
      if ([0, 3, 5, 10].includes(c.lim)) KN.lim = c.lim;
      KN.hide = c.hide === true;
    }
  } catch { /* trình duyệt chặn / dữ liệu hỏng → bắt đầu mới */ }
  return KNP;
}
function knSave() {
  try { localStorage.setItem(KN_KEY, JSON.stringify({ st: knP().st, tm: knP().tm, cfg: { tab: KN.tab, sc: KN.sc, dsc: KN.dsc, scope: KN.scope, n: KN.n, mode: KN.mode, wl: KN.wl, lim: KN.lim, hide: KN.hide } })); } catch { /* không lưu được: vẫn học bình thường */ }
}
function knRec(ch, ok) {
  const p = knP().st[ch] || (knP().st[ch] = [0, 0, 0]);
  if (ok) { p[0]++; p[2]++; } else { p[1]++; p[2] = 0; }
  knSave();
}
// thời gian nhận diện mỗi chữ (chỉ tính câu trả lời đúng; quá 30 giây coi như bỏ dở, không ghi)
const KN_TM_MAX = 30000;
function knTime(ch, ms) {
  if (!(ms >= 0) || ms > KN_TM_MAX) return;
  const t = knP().tm[ch] || (knP().tm[ch] = [0, 0, 0]);
  t[0]++; t[1] += ms; t[2] = t[2] ? Math.min(t[2], ms) : ms; knSave();
}
const knSec = ms => (ms / 1000).toFixed(1) + ' giây';
function knStat(ch) {
  const p = knP().st[ch]; if (!p) return 'new';
  if (p[2] >= 3) return 'known';
  return p[1] > 0 && p[2] < 2 ? 'hard' : 'learn';
}
const knCount = (items, s) => items.filter(i => knStat(i.ch) === s).length;

// ── Màn hình chính ──
let KNW = null;
ACT.kana = () => { knP(); KNW = openFull('', { onClose: () => { KNW = null; } }); knPaint(); };

function knPaint() {
  if (!KNW || !KNW.el.isConnected) return;
  const y = KNW.el.scrollTop, tabs = [['chart', 'Bảng'], ['learn', 'Học'], ['drill', 'Luyện'], ['write', 'Viết']];
  const body = { chart: knChart, learn: () => knRowList('knRow', true), drill: knDrill, write: () => knRowList('knWriteRow', false) }[KN.tab]();
  KNW.set(`<div class="page kn"><div class="studybar"><button class="iconbtn" data-close aria-label="Đóng">✕</button><div class="grow"><b>Bảng chữ cái</b></div>
    <span class="small mute">Đã nhớ ${knCount(KN_ITEMS, 'known')}/${KN_ITEMS.length}</span></div>
    <div class="kn-tabs" role="tablist">${tabs.map(([k, l]) => `<button class="chip${KN.tab === k ? ' on' : ''}" role="tab" aria-selected="${KN.tab === k}" data-act="knTab" data-v="${k}">${l}</button>`).join('')}</div>${body}</div>`);
  KNW.el.scrollTop = y;
}
const knScChips = () => `<div class="chips kn-chips" role="group" aria-label="Loại chữ">${[['hira', 'あ Hiragana'], ['kata', 'ア Katakana']].map(([k, l]) => `<button class="chip${KN.sc === k ? ' on' : ''}" data-act="knSc" data-v="${k}">${l}</button>`).join('')}</div>`;
const knLegend = () => `<div class="kn-legend small mute">${Object.entries(KN_STAT).map(([k, l]) => `<span><i class="st-${k}"></i>${l}</span>`).join('')}</div>`;

function knChart() {
  let h = `<div class="row kn-top">${knScChips().replace('class="chips kn-chips"', 'class="chips kn-chips grow"')}<button class="chip${KN.hide ? ' on' : ''}" data-act="knHide" aria-pressed="${KN.hide}">Ẩn romaji</button></div>${knLegend()}`;
  for (const g of Object.keys(KN_GROUPS)) {
    h += `<h3 class="kn-h">${KN_GROUPS[g]}</h3><div class="kn-grid c${KN_COLS[g]}${KN.hide ? ' hide' : ''}">`;
    for (const row of KN_ROWS.filter(r => r.grp === g)) {
      const cells = row.cells.slice(); while (cells.length < KN_COLS[g]) cells.push(null);
      h += cells.map(c => {
        if (!c) return '<span class="kn-gap"></span>';
        const ch = KN.sc === 'hira' ? c.ch : knKata(c.ch);
        return `<button class="kn-cell st-${knStat(ch)}" data-act="knChar" data-ch="${esc(ch)}" aria-label="${esc(ch + ' — ' + c.ro)}"><b class="jp">${esc(ch)}</b><small>${esc(c.ro)}</small></button>`;
      }).join('');
    }
    h += '</div>';
  }
  return h + `<p class="small mute" style="margin:6px 0 10px">っ / ッ nhỏ: gấp đôi phụ âm sau nó (きって = kitte). ー trong katakana: kéo dài nguyên âm (コーヒー = kōhī).</p>
    <button class="btn" data-act="knReset">Xóa tiến độ chữ cái</button>`;
}

function knRowList(act, learn) {
  const sc = KN.sc; let h = knScChips();
  if (learn) {
    const pool = KN_ITEMS.filter(i => i.sc === sc && ['hard', 'learn'].includes(knStat(i.ch)));
    h += pool.length ? `<button class="btn primary block" data-act="knReview" style="margin:4px 0 10px">Ôn thẻ chữ đang học và hay nhầm (${pool.length})</button>`
      : '<p class="card small" style="margin:4px 0 10px">Chọn một hàng bên dưới để học. Chữ nào chưa thuộc sẽ xuất hiện ở đây để ôn lại.</p>';
  } else {
    h += `<div class="chips kn-chips" role="group" aria-label="Mức độ">${WR.LEVELS.map(([k, l]) => `<button class="chip${KN.wl === k ? ' on' : ''}" data-act="knWl" data-v="${k}">${l}</button>`).join('')}</div>
      <p class="small mute" style="margin:0 0 8px">${esc(WR.HINT[KN.wl])}. Chọn một hàng để viết từng chữ theo nét.</p>`;
  }
  for (const g of Object.keys(KN_GROUPS)) {
    h += `<h3 class="kn-h">${KN_GROUPS[g]}</h3><div class="list g2">`;
    for (const row of KN_ROWS.filter(r => r.grp === g)) {
      const its = knRowItems(row, sc), known = knCount(its, 'known');
      h += `<button class="item" data-act="${act}" data-row="${row.id}"><span class="big jp" style="font-size:${g === 'yoon' ? 19 : 24}px;min-width:96px;max-width:170px">${esc(its.map(i => i.ch).join(' '))}</span>
        <span class="grow"><span class="t">${esc(its.map(i => i.ro).join(' '))}</span><br><span class="s">Đã nhớ ${known}/${its.length}</span></span><span class="mute">›</span></button>`;
    }
    h += '</div>';
  }
  return h;
}

// phạm vi Luyện → danh sách chữ
const KN_SCOPES = { basic: ['Cơ bản', ['basic']], dak: ['Cơ bản + đục', ['basic', 'dak']], yoon: ['Âm ghép', ['yoon']], all: ['Tất cả', ['basic', 'dak', 'yoon']] };
function knDrillItems() {
  const scs = KN.dsc === 'both' ? ['hira', 'kata'] : [KN.dsc];
  const base = KN_ITEMS.filter(i => scs.includes(i.sc));
  if (KN.scope === 'hard') return base.filter(i => ['hard', 'learn'].includes(knStat(i.ch)));
  return base.filter(i => KN_SCOPES[KN.scope][1].includes(i.grp));
}
function knDrill() {
  const chips = (act, cur, opts) => opts.map(([k, l]) => `<button class="chip${String(cur) === String(k) ? ' on' : ''}" data-act="${act}" data-v="${k}">${l}</button>`).join('');
  const n = knDrillItems().length, hardN = KN_ITEMS.filter(i => (KN.dsc === 'both' || i.sc === KN.dsc) && ['hard', 'learn'].includes(knStat(i.ch))).length;
  const scopeOpts = [...Object.entries(KN_SCOPES).map(([k, v]) => [k, v[0]]), ['hard', `Chữ khó (${hardN})`]];
  return `<div class="kn-opt"><div class="small mute">Loại chữ</div><div class="chips kn-chips">${chips('knDsc', KN.dsc, [['hira', 'あ Hiragana'], ['kata', 'ア Katakana'], ['both', 'Cả hai']])}</div></div>
    <div class="kn-opt"><div class="small mute">Phạm vi</div><div class="chips kn-chips">${chips('knScope', KN.scope, scopeOpts)}</div></div>
    <div class="kn-opt"><div class="small mute">Kiểu luyện</div><div class="chips kn-chips">${chips('knMode', KN.mode, [['pick', 'Chữ → chọn romaji'], ['rpick', 'Romaji → chọn chữ'], ['type', 'Chữ → gõ romaji']])}</div></div>
    <div class="kn-opt"><div class="small mute">Số câu</div><div class="chips kn-chips">${chips('knN', KN.n, [[10, '10'], [20, '20'], [0, 'Tất cả']])}</div></div>
    <div class="kn-opt"><div class="small mute">Giới hạn thời gian mỗi chữ (hết giờ tính là sai)</div><div class="chips kn-chips">${chips('knLim', KN.lim, [[0, 'Không giới hạn'], [3, '3 giây'], [5, '5 giây'], [10, '10 giây']])}</div></div>
    <p class="small mute" style="margin:4px 0 10px">Luôn bấm giờ từng chữ; tốc độ trung bình được lưu và hiện ở chi tiết chữ.<br>${n ? `${n} chữ trong phạm vi này.` : 'Chưa có chữ nào trong phạm vi này — học một hàng ở tab Học hoặc chọn phạm vi khác.'}</p>
    <button class="btn primary block" data-act="knStart"${n ? '' : ' disabled'} style="min-height:52px">Bắt đầu luyện</button>`;
}

// ── Hành động ──
const knSet = (k, conv = v => v) => t => { KN[k] = conv(t.dataset.v); knSave(); knPaint(); };
ACT.knTab = knSet('tab'); ACT.knSc = knSet('sc'); ACT.knWl = knSet('wl');
ACT.knLim = knSet('lim', Number); ACT.knDsc = knSet('dsc'); ACT.knScope = knSet('scope'); ACT.knMode = knSet('mode'); ACT.knN = knSet('n', Number);
ACT.knHide = () => { KN.hide = !KN.hide; knSave(); knPaint(); };
ACT.knReset = async () => {
  if (!await confirmBox('Xóa toàn bộ tiến độ học chữ cái trên thiết bị này?', 'Xóa', true)) return;
  KNP = { st: {}, tm: {} }; knSave(); knPaint(); toast('Đã xóa tiến độ chữ cái');
};
ACT.knChar = t => {
  const it = KN_BY.get(t.dataset.ch); if (!it) return;
  const p = knP().st[it.ch] || [0, 0, 0], s = knStat(it.ch), tmv = knP().tm[it.ch];
  const sh = openSheet(`<div style="text-align:center"><div class="jp" style="font-size:96px;line-height:1.1">${esc(it.ch)}</div>
    <div style="font-size:26px;font-weight:700">${esc(it.ro)}</div>
    <p class="mute small" style="margin:6px 0">${it.sc === 'hira' ? 'Hiragana' : 'Katakana'} · katakana/hiragana tương ứng: <span class="jp">${esc(it.pair)}</span>${it.alt.length ? ` · gõ được: ${esc(it.alt.join(', '))}` : ''}</p>
    <p class="small" style="margin:6px 0 ${tmv ? 4 : 12}px"><span class="kn-legend"><span><i class="st-${s}"></i>${KN_STAT[s]}</span></span> · đúng ${p[0]} · sai ${p[1]}</p>
    ${tmv ? `<p class="small mute" style="margin:0 0 12px">Tốc độ nhận diện: trung bình ${knSec(tmv[1] / tmv[0])} · nhanh nhất ${knSec(tmv[2])} (${tmv[0]} lần)</p>` : ''}</div>
    <div class="row"><button class="btn grow" data-close>Đóng</button><button class="btn primary grow" id="kn-w">Tập viết nét</button></div>`);
  sh.$('#kn-w').onclick = () => { sh.close(); setTimeout(() => knRun({ mode: 'write', items: [it], title: `Viết ${it.ch}`, ordered: true }), 120); };
};
const knRow = id => KN_ROWS.find(r => r.id === id);
ACT.knRow = t => {
  const row = knRow(t.dataset.row); if (!row) return; const its = knRowItems(row, KN.sc);
  knRun({ mode: 'cards', items: its, title: `Học hàng ${its[0].ch}`, ordered: false,
    next: { label: 'Trắc nghiệm hàng này', fn: () => knRun({ mode: 'pick', items: its, title: `Luyện hàng ${its[0].ch}` }) } });
};
ACT.knWriteRow = t => {
  const row = knRow(t.dataset.row); if (!row) return; const its = knRowItems(row, KN.sc);
  knRun({ mode: 'write', items: its, title: `Viết hàng ${its[0].ch}`, ordered: true });
};
ACT.knReview = () => {
  const its = KN_ITEMS.filter(i => i.sc === KN.sc && ['hard', 'learn'].includes(knStat(i.ch)));
  knRun({ mode: 'cards', items: its, title: 'Ôn chữ khó' });
};
ACT.knStart = () => {
  let its = shuffle(knDrillItems().slice());
  if (KN.mode === 'rpick') its = its.filter(i => !i.dup);
  if (KN.n) its = its.slice(0, KN.n);
  if (!its.length) return toast('Không có chữ nào trong phạm vi này', true);
  knRun({ mode: KN.mode, items: its, lim: KN.lim, title: { pick: 'Chữ → romaji', rpick: 'Romaji → chữ', type: 'Gõ romaji' }[KN.mode] });
};

// 3 phương án sai: ưu tiên cùng nhóm; không trùng cách đọc với đáp án
function knOptions(it, rev) {
  const key = rev ? 'ch' : 'ro';
  const pool = KN_ITEMS.filter(x => x.sc === it.sc && x.ch !== it.ch && x.ro !== it.ro && (!rev || !x.dup));
  const vals = [];
  for (const x of [...shuffle(pool.filter(y => y.grp === it.grp)), ...shuffle(pool.filter(y => y.grp !== it.grp))]) {
    if (!vals.includes(x[key])) vals.push(x[key]); if (vals.length === 3) break;
  }
  return shuffle([it[key], ...vals]);
}

// ── Phiên học: cards | pick | rpick | type | write ──
function knRun(cfg) {
  const total0 = cfg.items.length; if (!total0) return toast('Không có chữ nào để học', true);
  let total = total0;
  const st = { q: cfg.ordered ? cfg.items.slice() : shuffle(cfg.items.slice()), cur: null, ok: 0, bad: 0, miss: new Set(), answered: false, revealed: false, timer: null, opts: null, wd: null };
  // bấm giờ từng câu (chọn đáp án / gõ): hiện số giây, tùy chọn giới hạn; chỉ ghi tốc độ khi trả lời đúng
  const timed = ['pick', 'rpick', 'type'].includes(cfg.mode), limit = timed ? (cfg.lim || 0) * 1000 : 0, tm = { t0: 0, iv: 0, ms: [] };
  const stopTimer = () => { clearInterval(tm.iv); tm.iv = 0; };
  const win = openFull('', { onClose: () => { document.removeEventListener('keydown', onKey); clearTimeout(st.timer); stopTimer(); st.wd?.(); knPaint(); } });
  const bar = () => {
    const done = Math.max(0, total - st.q.length - (st.cur ? 1 : 0));
    return `<div class="studybar"><button class="iconbtn" data-close aria-label="Kết thúc">✕</button><div class="grow small mute">${esc(cfg.title)}</div>${timed ? '<span class="small mute kn-tm" id="tm" aria-hidden="true">0.0s</span>' : ''}<span class="small mute">✓ ${st.ok} · ✗ ${st.bad}</span></div>${limit ? '<div class="kn-tmbar"><i id="tmbar"></i></div>' : ''}<div class="prog"><i style="width:${total ? done / total * 100 : 100}%"></i></div>`;
  };
  const paper = (it, txt) => {
    const cb = txt ? { multi: false, html: `<div class="ch" style="font-family:var(--sans);font-weight:700">${esc(txt)}</div>` } : charBox(it.ch);   // txt: hiện romaji (một khối, không tách từng chữ cái)
    return `<div class="paper${cb.multi ? ' multi' : ''}" id="paper"><span class="corner">${it.sc === 'hira' ? 'Hiragana' : 'Katakana'}</span>${cb.html}</div>`;
  };
  const startTimer = () => {
    stopTimer(); tm.t0 = performance.now();
    tm.iv = setInterval(() => {
      const ms = performance.now() - tm.t0, el = win.$('#tm'); if (!el || !win.el.isConnected) return stopTimer();
      el.textContent = (ms / 1000).toFixed(1) + 's';
      if (limit) {
        const left = Math.max(0, 1 - ms / limit), b = win.$('#tmbar'); if (b) { b.style.width = left * 100 + '%'; b.style.background = left < 0.3 ? 'var(--bad)' : ''; }
        if (ms >= limit && !st.answered && st.onTimeout) { stopTimer(); st.onTimeout(); }
      }
    }, 100);
  };
  const answer = ok => {
    if (timed && tm.iv) {   // dừng đồng hồ; chỉ câu đúng mới ghi tốc độ
      const ms = Math.round(performance.now() - tm.t0); stopTimer();
      const el = win.$('#tm'); if (el) el.textContent = (ms / 1000).toFixed(1) + 's';
      if (ok && ms <= KN_TM_MAX) { knTime(st.cur.ch, ms); tm.ms.push([st.cur.ch, ms]); }
    }
    st.lastOk = ok; FX.verdict(win.el, ok); knRec(st.cur.ch, ok);
    if (ok) st.ok++; else { st.bad++; st.miss.add(st.cur.ch); if (cfg.mode !== 'write') st.q.splice(Math.min(3, st.q.length), 0, st.cur); }
  };
  const finish = () => {
    stopTimer();
    const n = st.ok + st.bad, acc = n ? Math.round(st.ok / n * 100) : 0, missed = [...st.miss];
    const avg = tm.ms.length ? tm.ms.reduce((a, [, m]) => a + m, 0) / tm.ms.length : 0, slow = [...tm.ms].sort((a, b) => b[1] - a[1]).slice(0, 3);
    win.set(`<div class="result page"><div class="jp" style="font-size:40px">${acc >= 80 ? '素晴らしい' : acc >= 50 ? 'よくできました' : 'がんばって'}</div><div class="score" style="margin:18px 0">${acc}%</div>
      <p class="mute">Đúng ${st.ok} · Sai ${st.bad} · ${total0} chữ</p>${tm.ms.length ? `<p class="mute small" id="tm-sum" style="margin:2px 0">Tốc độ trung bình ${knSec(avg)} mỗi chữ · chậm nhất ${slow.map(([c, m]) => `<span class="jp">${esc(c)}</span> ${knSec(m)}`).join(' · ')}</p>` : ''}${missed.length ? `<p class="jp" style="font-size:26px;margin:8px 0 2px">${esc(missed.join(' '))}</p><p class="mute small" style="margin:0">Chữ cần ôn thêm</p>` : ''}
      <div class="sp"></div><div class="row"><button class="btn grow" data-close>Đóng</button><button class="btn primary grow" id="again">Làm lại</button></div>
      ${cfg.next ? `<div class="row" style="margin-top:8px"><button class="btn block" id="nxt">${esc(cfg.next.label)}</button></div>` : ''}</div>`);
    win.$('#again').onclick = () => { win.close(); setTimeout(() => knRun(cfg), 120); };
    if (cfg.next) win.$('#nxt').onclick = () => { win.close(); setTimeout(cfg.next.fn, 120); };
    FX.result(win.el);
  };
  const next = () => {
    clearTimeout(st.timer); stopTimer(); st.wd?.(); st.wd = null; st.onTimeout = null;
    if (!st.q.length) { st.cur = null; return finish(); }
    st.cur = st.q.shift(); st.answered = false; st.revealed = false; st.opts = null; paint(); if (timed) startTimer(); FX.cardIn(win.$('#paper'), st.lastOk); st.lastOk = undefined;
  };
  const verdict = (ok, msg) => { const fb = win.$('#fb'); fb.className = 'feedback ' + (ok ? 'ok' : 'bad'); fb.textContent = msg; };

  const paintCards = () => {
    const it = st.cur;
    win.set(`<div class="page">${bar()}<div class="sp"></div><div class="sp"></div>${paper(it)}
      <div class="back" id="back">${st.revealed ? `<div class="rd" style="font-size:30px">${esc(it.ro)}</div><div class="mute small jp" style="margin-top:4px">${it.sc === 'hira' ? 'Katakana' : 'Hiragana'}: ${esc(it.pair)}${it.alt.length ? ` · gõ được: ${esc(it.alt.join(', '))}` : ''}</div>`
        : '<div class="mute small" style="padding-top:26px">Chạm vào thẻ để lật · Space</div>'}</div>
      ${st.revealed ? '<div class="row"><button class="btn bad grow" id="no" style="min-height:56px">✗ Chưa nhớ</button><button class="btn ok grow" id="yes" style="min-height:56px">✓ Đã nhớ</button></div>' : ''}</div>`);
    win.$('#paper').onclick = () => { if (!st.revealed) { st.revealed = true; paint(); FX.flip(win.$('#paper')) || win.$('#paper')?.classList.add('flip'); } };
    if (st.revealed) { win.$('#no').onclick = () => { answer(false); next(); }; win.$('#yes').onclick = () => { answer(true); next(); }; }
  };
  const paintPick = rev => {
    const it = st.cur; if (!st.opts) st.opts = knOptions(it, rev);
    const correct = rev ? it.ch : it.ro;
    win.set(`<div class="page">${bar()}<div class="sp"></div>${rev ? paper(it, it.ro) : paper(it)}
      <div class="small mute" style="text-align:center;margin-top:8px">${rev ? 'Chọn chữ có cách đọc này' : 'Chữ này đọc là gì?'}</div>
      <div class="answers">${st.opts.map((o, i) => `<button class="opt${rev ? ' jp' : ''}" data-i="${i}"${rev ? ' style="font-size:30px"' : ''}>${esc(o)}</button>`).join('')}</div>
      <div class="feedback" id="fb"></div><div class="row" id="nx" style="margin-top:8px"></div></div>`);
    st.onTimeout = () => {
      st.answered = true; $$('.opt', win.el).forEach((x, i) => { x.disabled = true; if (st.opts[i] === correct) x.classList.add('right'); });
      verdict(false, `⏱ Hết giờ. Đáp án: ${correct}`); answer(false);
      win.$('#nx').innerHTML = '<button class="btn primary block" id="go">Tiếp ›</button>'; win.$('#go').onclick = next; st.timer = setTimeout(() => { if (win.$('#go')) next(); }, 2200);
    };
    $$('.opt', win.el).forEach(b => b.onclick = () => {
      if (st.answered) return; st.answered = true; const ok = st.opts[+b.dataset.i] === correct;
      $$('.opt', win.el).forEach((x, i) => { x.disabled = true; if (st.opts[i] === correct) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
      verdict(ok, ok ? '✓ Chính xác!' : `✗ Sai. Đáp án: ${correct}`);
      answer(ok); win.$('#nx').innerHTML = '<button class="btn primary block" id="go">Tiếp ›</button>'; win.$('#go').onclick = next;
      st.timer = setTimeout(() => { if (win.$('#go')) next(); }, ok ? 800 : 2200);
    });
  };
  const paintType = () => {
    const it = st.cur, accepted = [it.ro, ...it.alt].map(knNorm);
    win.set(`<div class="page">${bar()}<div class="sp"></div><div class="pw" style="max-width:240px;margin:0 auto">${paper(it)}</div>
      <p style="text-align:center;margin:10px 0 8px;font-weight:600">Gõ cách đọc (romaji):</p>
      <form id="typf"><input id="ti" class="input typein" data-noime="1" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Romaji">
      <div class="row" style="margin-top:10px"><button type="button" class="btn grow" id="skip">Bỏ qua</button><button class="btn primary grow" id="chk">Kiểm tra</button></div></form>
      <div class="feedback" id="fb"></div><div id="nx" style="margin-top:8px"></div></div>`);
    const ti = win.$('#ti'); setTimeout(() => ti.focus(), 60);
    const after = (ok, msg) => { st.answered = true; ti.readOnly = true; verdict(ok, msg); win.$('#nx').innerHTML = '<button class="btn primary block" id="go">Tiếp ›</button>'; win.$('#go').onclick = next; };
    st.onTimeout = () => { st.miss.add(it.ch); answer(false); after(false, `⏱ Hết giờ. Đáp án: ${it.ro}${it.alt.length ? ' (hoặc ' + it.alt.join(', ') + ')' : ''}`); };
    win.$('#skip').onclick = () => { if (st.answered) return; st.miss.add(it.ch); answer(false); after(false, `⏭ Đã bỏ qua. Đáp án: ${it.ro}`); };
    win.$('#typf').onsubmit = e => {
      e.preventDefault(); if (st.answered) { win.$('#go')?.click(); return; }
      const v = knNorm(ti.value); if (!v) return;
      const ok = accepted.includes(v); answer(ok); ti.classList.add(ok ? 'ok' : 'bad');
      after(ok, ok ? '✓ Chính xác!' : `✗ Sai. Đáp án: ${it.ro}${it.alt.length ? ' (hoặc ' + it.alt.join(', ') + ')' : ''}`);
      if (ok) st.timer = setTimeout(() => { if (win.$('#go')) next(); }, 800);
    };
  };
  const paintWrite = async () => {
    const it = st.cur, chars = [...it.ch];
    win.set(`<div class="page">${bar()}<div class="wr-q" id="paper"><div class="mn">${esc(it.ro)}</div>
      <div class="mute small">${it.sc === 'hira' ? 'Hiragana' : 'Katakana'}${chars.length > 1 ? ` · ${chars.length} chữ` : ''}</div></div>
      <div id="wr"><p class="mute small" style="text-align:center;padding:40px 0">Đang tải nét chữ…</p></div></div>`);
    let data; try { data = await Promise.all(chars.map(wrLoadChar)); } catch (e) { data = chars.map(() => ({ s: 'error' })); console.warn('wrLoadChar', e); }
    if (st.cur !== it || !win.el.isConnected) return;
    const miss = chars.filter((_, i) => !Array.isArray(data[i]));
    if (miss.length) {   // thiếu dữ liệu nét → bỏ qua chữ này, không tính đúng/sai
      const off = data.some(d => d && d.s === 'offline');
      win.$('#wr').innerHTML = `<p class="card small" style="text-align:center">Chưa có dữ liệu nét cho <b class="jp">${esc(miss.join(''))}</b> — ${off ? 'cần mạng để tải lần đầu' : 'không tải được, thử lại sau'}.</p><div class="row" style="margin-top:10px"><button class="btn primary block" id="go">Bỏ qua ›</button></div>`;
      win.$('#go').onclick = () => { total = Math.max(0, total - 1); next(); }; return;
    }
    st.wd = wrMount(win.$('#wr'), { chars: chars.map((ch, i) => ({ ch, ref: data[i] })), level: KN.wl, thr: WR.THR, onNext: next,
      onGraded: ok => { answer(ok); const tmp = document.createElement('div'); tmp.innerHTML = bar(); win.$('.studybar').replaceWith(tmp.children[0]); win.$('.prog').replaceWith(tmp.children[0]); } });
  };
  const paint = () => ({ cards: paintCards, pick: () => paintPick(false), rpick: () => paintPick(true), type: paintType, write: paintWrite }[cfg.mode])();
  function onKey(e) {
    if (!win.el.isConnected || e.target.tagName === 'INPUT' || layers[layers.length - 1]?.el !== win.el) return;
    if (cfg.mode === 'cards' && st.cur) {
      if (!st.revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); win.$('#paper')?.click(); }
      else if (st.revealed && (e.key === 'ArrowLeft' || e.key === '1')) win.$('#no')?.click();
      else if (st.revealed && (e.key === 'ArrowRight' || e.key === '2')) win.$('#yes')?.click();
    } else if ((cfg.mode === 'pick' || cfg.mode === 'rpick') && st.cur) {
      if (/^[1-4]$/.test(e.key)) $$('.opt', win.el)[+e.key - 1]?.click(); else if (e.key === 'Enter') win.$('#go')?.click();
    }
  }
  document.addEventListener('keydown', onKey);
  next();
}
