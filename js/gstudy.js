/* gstudy.js — Ôn ngữ pháp: lật thẻ, mẫu↔nghĩa, điền chỗ trống, ghép thẻ từ với mẫu ngữ pháp.
   Không dùng lịch ôn SRS (bảng ngữ pháp chưa có cột tiến độ) — là các lượt luyện tập. */
'use strict';

const GS_MODES = [['flash', 'Lật thẻ', 'Xem mẫu → nhớ nghĩa, tự chấm'], ['quiz', 'Mẫu ↔ Nghĩa', 'Chọn nghĩa đúng của mẫu câu'],
  ['cloze', 'Điền chỗ trống', 'Câu ví dụ bị che mẫu, chọn mẫu đúng'], ['link', 'Ghép thẻ ↔ Mẫu', 'Từ trong thẻ của bạn nằm trong câu — câu dùng mẫu nào?']];
const GS = { mode: 'quiz', jlpt: '', limit: 10, cat: '' };
try { const v = LS.get('jp_gs', {}); if (GS_MODES.some(m => m[0] === v.mode)) GS.mode = v.mode; if (typeof v.jlpt === 'string') GS.jlpt = v.jlpt; if ([10, 20, 0].includes(v.limit)) GS.limit = v.limit; } catch {}

// Các dạng của mẫu câu có thể xuất hiện trong câu: bỏ 〜/~/…, tách theo / ・ ／ 、, bỏ phần trong ngoặc
const gCores = title => String(title || '').replace(/[（(][^）)]*[）)]/g, '').split(/[\/／・、,;；]|\s+または\s+/).map(x => x.replace(/[〜~～…\.．\s]/g, '').trim()).filter(x => /[぀-ヿ一-鿿]/.test(x));
const gFind = (g, sentence) => gCores(g.title).filter(c => sentence.includes(c)).sort((a, b) => b.length - a.length)[0] || '';
const gShort = (s, n = 80) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// Khóa để tìm thẻ trong câu: động từ / tính từ bỏ đuôi (食べる → 食べ) vì trong câu hay bị chia; chữ Hán 1 ký tự vẫn tính
const gKey = c => {
  const ch = String(c.character || '').trim(); if (!ch || /^[぀-ヿ]$/.test(ch)) return '';
  if (/^(verb|adj)/.test(c.pos || '') && ch.length >= 2 && /[぀-ゟ]$/.test(ch)) return ch.slice(0, -1);
  if (/[一-鿿]/.test(ch)) return ch;
  return ch.length >= (/^[぀-ヿー]+$/.test(ch) ? 3 : 2) ? ch : '';
};
// Thẻ của người dùng có chữ xuất hiện trong ví dụ của mẫu (không tính thẻ trong kho riêng)
function grammarCards(g, exs = parseExamples(g.examples)) {
  const text = exs.map(e => e.jp).join('\n'); if (!text) return [];
  return S.cards.filter(c => { if (!alive(c) || c.vault_id) return false; const k = gKey(c); return k && text.includes(k); }).slice(0, 12);
}
// Vị trí để tô sáng trong câu
const gMark = (sentence, c) => { const k = gKey(c), i = k ? sentence.indexOf(k) : -1; return i < 0 ? esc(sentence) : esc(sentence.slice(0, i)) + '<mark>' + esc(k) + '</mark>' + esc(sentence.slice(i + k.length)); };

function gsPool(cfg) {
  return S.grammar_points.filter(g => alive(g) && (!cfg.jlpt || g.jlpt_level === cfg.jlpt) && (!cfg.cat || (cfg.cat === '_none' ? !gCatOf(g) : g.category_id === cfg.cat)));
}
function gsQuestions(cfg) {
  const all = S.grammar_points.filter(alive), pool = shuffle(gsPool(cfg).slice()), qs = [];
  const distract = (g, f, n = 3) => shuffle(all.filter(x => x.id !== g.id).map(f).filter((v, i, a) => v && a.indexOf(v) === i)).slice(0, n);
  const opts = (right, wrong) => shuffle([right, ...wrong.filter(w => w !== right)]);
  for (const g of pool) {
    const exs = parseExamples(g.examples);
    if (cfg.mode === 'flash') qs.push({ g, kind: 'flash' });
    else if (cfg.mode === 'quiz') {
      const right = gShort(g.meaning_vi, 90), wrong = distract(g, x => gShort(x.meaning_vi, 90)); if (!right || !wrong.length) continue;
      qs.push({ g, kind: 'quiz', right, options: opts(right, wrong) });
    } else if (cfg.mode === 'cloze') {
      const cand = exs.filter(e => gFind(g, e.jp)); if (!cand.length) continue;
      const e = cand[Math.floor(Math.random() * cand.length)], core = gFind(g, e.jp);
      const wrong = distract(g, x => gCores(x.title)[0], 99).filter(w => w !== core && !core.includes(w) && !w.includes(core) && !e.jp.includes(w)).slice(0, 3); if (!wrong.length) continue;
      qs.push({ g, kind: 'cloze', ex: e, core, right: core, options: opts(core, wrong) });
    } else if (cfg.mode === 'link') {
      const hits = []; for (const e of exs) for (const c of grammarCards(g, [e])) hits.push({ e, c });
      if (!hits.length) continue;
      const h = hits[Math.floor(Math.random() * hits.length)], right = g.title.trim(), e = h.e;
      const wrong = shuffle(all.filter(x => x.id !== g.id && !gFind(x, e.jp)).map(x => x.title.trim()).filter((v, i, a) => v && a.indexOf(v) === i)).slice(0, 3); if (!wrong.length) continue;
      qs.push({ g, kind: 'link', ex: e, card: h.c, right, options: opts(right, wrong) });
    }
  }
  return cfg.limit ? qs.slice(0, cfg.limit) : qs;
}

function gsCount(cfg) { return gsQuestions({ ...cfg, limit: 0 }).length; }

ACT.gStudyOpen = () => {
  if (!S.grammarOk) return toast('Chưa bật ngữ pháp trên máy chủ (cần schema mới)', true);
  const draw = () => {
    const n = gsCount(GS);
    return `<h2>Ôn ngữ pháp</h2>
    <div class="field"><span>Kiểu ôn</span><div class="modes">${GS_MODES.map(([k, l, h]) => `<button class="modeopt${GS.mode === k ? ' on' : ''}" data-act="gsSet" data-k="mode" data-v="${k}"><b>${l}</b><small>${h}</small></button>`).join('')}</div></div>
    <div class="field"><span>Trình độ</span><div class="chips"><button class="chip ${GS.jlpt ? '' : 'on'}" data-act="gsSet" data-k="jlpt" data-v="">Tất cả</button>${JLPT.map(j => `<button class="chip ${GS.jlpt === j ? 'on' : ''}" data-act="gsSet" data-k="jlpt" data-v="${j}">${j}</button>`).join('')}</div></div>
    ${S.gcatsOk && S.gcats.length ? `<div class="field"><span>Danh mục</span><div class="chips" style="flex-wrap:wrap"><button class="chip ${GS.cat ? '' : 'on'}" data-act="gsSet" data-k="cat" data-v="">Tất cả</button>${S.gcats.map(c => `<button class="chip ${GS.cat === c.id ? 'on' : ''}" data-act="gsSet" data-k="cat" data-v="${c.id}">${esc(c.icon || '')} ${esc(c.name)}</button>`).join('')}<button class="chip ${GS.cat === '_none' ? 'on' : ''}" data-act="gsSet" data-k="cat" data-v="_none">Chưa phân loại</button></div></div>` : ''}
    <div class="field"><span>Số câu mỗi lượt</span><div class="chips">${[10, 20, 0].map(v => `<button class="chip ${GS.limit === v ? 'on' : ''}" data-act="gsSet" data-k="limit" data-v="${v}">${v || 'Tất cả'}</button>`).join('')}</div></div>
    ${n ? '' : `<p class="mute small">${GS.mode === 'link' ? 'Chưa có mẫu nào có câu ví dụ chứa chữ của thẻ trong thư viện của bạn.' : GS.mode === 'cloze' ? 'Chưa có mẫu nào có câu ví dụ chứa đúng mẫu câu (cần ≥2 mẫu).' : 'Chưa đủ mẫu ngữ pháp để ôn kiểu này.'}</p>`}
    <div class="row sheet-actions"><button class="btn grow" data-close>Đóng</button><button class="btn primary grow" data-act="gsGo" ${n >= (GS.mode === 'flash' ? 1 : 1) ? '' : 'disabled'}>Bắt đầu (${GS.limit && n > GS.limit ? GS.limit : n} câu)</button></div>`;
  };
  const s = openSheet(draw()); window._gss = { s, draw };
};
ACT.gsSet = el => { const k = el.dataset.k; GS[k] = k === 'limit' ? +el.dataset.v : el.dataset.v; LS.set('jp_gs', { mode: GS.mode, jlpt: GS.jlpt, limit: GS.limit }); _gss.s.sheet.innerHTML = '<div class="grab"></div>' + _gss.draw(); };
ACT.gsGo = () => { const qs = gsQuestions(GS); if (!qs.length) return; _gss.s.close(); setTimeout(() => runGrammarStudy(GS.mode, qs), 120); };

function runGrammarStudy(mode, qs) {
  const st = { i: 0, ok: 0, bad: [], answered: false };
  const win = openFull('', { onClose: () => render() });
  const bar = () => `<div class="studybar"><button class="iconbtn" data-close aria-label="Kết thúc">✕</button><div class="grow small mute">${st.i + 1}/${qs.length} · ${GS_MODES.find(m => m[0] === mode)[1]}</div><span class="small">✓ ${st.ok}</span></div><div class="prog"><i style="width:${st.i / qs.length * 100}%"></i></div>`;
  const cardsLine = (g, ex) => { const cs = grammarCards(g, ex ? [ex] : undefined); return cs.length ? `<div class="small mute" style="margin-top:10px">Từ trong thẻ của bạn</div><div class="chips" style="flex-wrap:wrap">${cs.map(c => `<span class="chip jp" style="cursor:default">${esc(c.character)}${c.meaning_vi ? ' · ' + esc(gShort(c.meaning_vi, 20)) : ''}</span>`).join('')}</div>` : ''; };
  const detail = (q, withEx = true) => { const g = q.g, exs = parseExamples(g.examples);
    return `<div class="card" style="margin-top:12px"><div class="jp" style="font-size:20px">${esc(g.title)}</div><div style="margin:4px 0">${esc(g.meaning_vi)}</div>
      ${g.structure ? `<div class="jp mute">${esc(g.structure)}</div>` : ''}${g.explanation ? `<div class="small" style="white-space:pre-wrap;margin-top:6px">${esc(g.explanation)}</div>` : ''}
      ${withEx && exs.length ? `<div class="small mute" style="margin-top:8px">Ví dụ</div>${exs.slice(0, 3).map(e => `<div class="jp">${esc(e.jp)}</div>${e.vi ? `<div class="s mute">${esc(e.vi)}</div>` : ''}`).join('')}` : ''}
      ${cardsLine(g, q.ex || undefined)}</div>`; };
  const next = () => { st.i++; st.answered = false; st.i >= qs.length ? finish() : paint(); };
  const mark = ok => { if (ok) st.ok++; else st.bad.push(qs[st.i].g); };
  const paint = () => {
    const q = qs[st.i];
    if (q.kind === 'flash') {
      win.set(`<div class="page">${bar()}<div class="card" style="text-align:center;margin-top:18px;padding:30px 16px"><div class="jp" style="font-size:30px">${esc(q.g.title)}</div>${q.g.structure ? `<div class="jp mute" style="margin-top:6px">${esc(q.g.structure)}</div>` : ''}</div>
        <div id="gback"></div><div class="row" style="margin-top:14px"><button class="btn primary grow" id="gflip" style="min-height:48px">Xem đáp án</button></div></div>`);
      win.$('#gflip').onclick = () => {
        win.$('#gback').innerHTML = detail(q);
        win.$('#gflip').parentElement.innerHTML = '<button class="btn bad grow" id="gno" style="min-height:48px">Chưa nhớ</button><button class="btn primary grow" id="gyes" style="min-height:48px">Nhớ rồi</button>';
        win.$('#gno').onclick = () => { mark(false); next(); }; win.$('#gyes').onclick = () => { mark(true); next(); };
      };
      return;
    }
    let head;
    if (q.kind === 'quiz') head = `<div class="mute small">Mẫu câu này nghĩa là gì?</div><div class="jp" style="font-size:30px;margin:6px 0">${esc(q.g.title)}</div>${q.g.structure ? `<div class="jp mute">${esc(q.g.structure)}</div>` : ''}`;
    else if (q.kind === 'cloze') head = `<div class="mute small">Chọn mẫu ngữ pháp điền vào chỗ trống</div><div class="jp" style="font-size:22px;margin:8px 0">${esc(q.ex.jp.replace(q.core, '＿＿＿'))}</div>${q.ex.vi ? `<div class="mute">${esc(q.ex.vi)}</div>` : ''}`;
    else head = `<div class="mute small">Từ trong thẻ của bạn: <b class="jp">${esc(q.card.character)}</b>${q.card.meaning_vi ? ' · ' + esc(gShort(q.card.meaning_vi, 30)) : ''}</div><div class="jp" style="font-size:22px;margin:8px 0">${gMark(q.ex.jp, q.card)}</div>${q.ex.vi ? `<div class="mute">${esc(q.ex.vi)}</div>` : ''}<div class="small" style="margin-top:6px">Câu này dùng mẫu ngữ pháp nào?</div>`;
    win.set(`<div class="page">${bar()}<div class="card" style="margin-top:14px">${head}</div>
      <div class="opts" style="display:grid;gap:8px;margin-top:12px">${q.options.map((o, k) => `<button class="btn block gs-opt ${q.kind === 'quiz' ? '' : 'jp'}" data-k="${k}" style="text-align:left;white-space:normal;min-height:48px">${esc(o)}</button>`).join('')}</div>
      <div id="gfb"></div></div>`);
    win.el.querySelectorAll('.gs-opt').forEach(b => b.onclick = () => {
      if (st.answered) return; st.answered = true;
      const ok = q.options[+b.dataset.k] === q.right; mark(ok);
      win.el.querySelectorAll('.gs-opt').forEach(x => { if (q.options[+x.dataset.k] === q.right) x.classList.add('primary'); });
      if (!ok) b.classList.add('bad');
      win.$('#gfb').innerHTML = `<p style="margin:12px 0 0;font-weight:600">${ok ? '✓ Đúng' : '✗ Chưa đúng'}</p>${detail(q, q.kind === 'quiz')}<div class="row" style="margin-top:12px"><button class="btn primary grow" id="gnext" style="min-height:48px">${st.i + 1 >= qs.length ? 'Xem kết quả' : 'Câu tiếp'}</button></div>`;
      win.$('#gnext').onclick = next; if (ok) FX.ok && FX.ok(b);
    });
  };
  const finish = () => {
    const acc = qs.length ? Math.round(st.ok / qs.length * 100) : 0, bad = [...new Map(st.bad.map(g => [g.id, g])).values()];
    win.set(`<div class="result page"><div class="jp" style="font-size:40px">${acc >= 80 ? '素晴らしい' : acc >= 50 ? 'よくできました' : 'がんばって'}</div><div class="score" style="margin:18px 0">${acc}%</div>
      <p class="mute">${st.ok}/${qs.length} đúng</p>
      ${bad.length ? `<div class="small mute" style="text-align:left;margin-top:10px">Cần xem lại</div><div class="list" style="text-align:left">${bad.map(g => `<div class="item" data-act="openGrammar" data-id="${g.id}"><span class="grow"><span class="t jp">${esc(g.title)}</span><br><span class="s">${esc(gShort(g.meaning_vi, 60))}</span></span></div>`).join('')}</div>` : ''}
      <div class="sp"></div><div class="row"><button class="btn grow" data-close>Đóng</button><button class="btn primary grow" id="again">Ôn lại</button></div></div>`);
    win.$('#again').onclick = () => { win.close(); setTimeout(() => { const q2 = gsQuestions({ ...GS, mode }); q2.length ? runGrammarStudy(mode, q2) : toast('Không tạo được câu hỏi', true); }, 120); };
    FX.result && FX.result(win.el);
  };
  paint();
}
