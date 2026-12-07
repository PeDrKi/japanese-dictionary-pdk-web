/* exambank.js — Ngân hàng câu hỏi của Phòng thi thử (schema 21–22): kho câu hỏi dùng chung giữa các đề.
   - Tab "Ngân hàng": thêm / sửa / xóa câu, lọc theo mức độ + nhãn, chọn nhiều câu để tạo đề / xóa / gắn nhãn.
   - Ghép đề: câu được SAO CHÉP vào đề (sửa ngân hàng về sau không làm đổi đề đã soạn).
   - Bốc ngẫu nhiên theo mức (và theo nhãn) vào đề đang soạn, hoặc thi ngay từ ngân hàng.
   Logic thuần (exDraw, exQKey, exCopyQ…) nằm ở js/exam.js. */
'use strict';

const EX_BANK_MAX = 2000;

async function exLoadBankData(force) {
  if (EX.bank && !force) return EX.bank;
  const rows = await fetchAll('exam_bank', q => q, 'id').catch(e => { throw new Error(exErr(e)); });
  EX.bank = rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || String(a.id).localeCompare(String(b.id)));
  const ids = new Set(EX.bank.map(r => r.id)); EX.sel = new Set([...EX.sel].filter(i => ids.has(i)));
  if (EX.btag && !exAllTags(EX.bank).some(t => t.tag.toLowerCase() === EX.btag.toLowerCase())) EX.btag = '';
  return EX.bank;
}
async function exBankReload() {
  if (EX.bankLoading) return; EX.bankLoading = true; EX.bankError = '';
  try { await exLoadBankData(true); } catch (e) { console.error(e); EX.bankError = e.message || String(e); }
  finally { EX.bankLoading = false; if (NAV.sub && NAV.sub.name === 'exam') softRender() || setTimeout(() => NAV.sub && NAV.sub.name === 'exam' && softRender(), 400); }
}
ACT.exBRetry = () => { EX.bankError = ''; EX.bank = null; render(); };

// ── tab Ngân hàng ──
const exBLevels = () => [['', 'Tất cả'], ...EX_LEVELS.map(l => [String(l.v), l.name]), ['0', 'Chưa gán']];
const exBShown = () => (EX.bank || []).filter(q => (EX.blv === '' || (exLevel(q.difficulty) || 0) === Number(EX.blv)) && exHasTag(q, EX.btag));
const exTagChips = q => exTagsOf(q).map(t => `<span class="ex-tag">${esc(t)}</span>`).join('');
function exBankBody() {
  if (!EX.bank) {
    if (!EX.bankLoading && !EX.bankError) setTimeout(exBankReload, 0);
    return EX.bankError ? `<div class="card small" style="margin-top:12px">${esc(EX.bankError)}</div><div class="sp"></div><button class="btn block" data-act="exBRetry">Thử lại</button>` : '<div class="empty"><p>Đang tải…</p></div>';
  }
  const cnt = exLevelCounts(EX.bank), shown = exBShown(), nSel = EX.sel.size;
  const chips = `<div class="chips" style="margin:10px 0 0">${exBLevels().map(([v, t]) => `<button class="chip${EX.blv === v ? ' on' : ''}" data-act="exBLv" data-v="${v}">${t} (${v === '' ? EX.bank.length : cnt[Number(v)]})</button>`).join('')}</div>`;
  const tags = exAllTags(EX.bank);
  const tagRow = tags.length ? `<div class="chips" style="margin:8px 0 0" aria-label="Lọc theo nhãn"><button class="chip${EX.btag === '' ? ' on' : ''}" data-act="exBTag" data-tag="">Mọi nhãn</button>${tags.map(t => `<button class="chip${EX.btag.toLowerCase() === t.tag.toLowerCase() ? ' on' : ''}" data-act="exBTag" data-tag="${esc(t.tag)}">${esc(t.tag)} (${t.n})</button>`).join('')}</div>` : '';
  const tools = `<div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn grow" data-act="exRandom"${EX.bank.length ? '' : ' disabled'}>🎲 Thi ngẫu nhiên từ ngân hàng</button>${shown.length ? '<button class="btn" data-act="exBSelAll">Chọn các câu đang hiện</button>' : ''}</div>`;
  const list = shown.map(q => `<div class="item" style="align-items:flex-start"><label class="ex-tick" style="padding-top:2px"><input type="checkbox" data-act="exBSel" data-id="${q.id}"${EX.sel.has(q.id) ? ' checked' : ''} aria-label="Chọn câu này"></label>
      <span class="grow" style="min-width:0"><span class="t jp" style="white-space:normal">${esc(q.question.length > 110 ? q.question.slice(0, 110) + '…' : q.question)}</span> ${exLvBadge(q.difficulty)}<br>
      <span class="s mute">${q.options.length} lựa chọn · ${q.correct.length} đáp án đúng: ${esc(q.correct.map(i => q.options[i]).join(' / '))}</span>${exTagsOf(q).length ? `<br>${exTagChips(q)}` : ''}</span>
      <span class="row"><button class="btn" data-act="exBEdit" data-id="${q.id}">Sửa</button><button class="btn danger" data-act="exBDel" data-id="${q.id}" aria-label="Xóa câu">✕</button></span></div>`).join('')
    || emptyBox('庫', EX.bank.length ? 'Không có câu nào khớp bộ lọc' : 'Ngân hàng còn trống', EX.bank.length ? 'Chọn “Tất cả” / “Mọi nhãn” để xem lại.' : 'Bấm “+ Câu mới” để thêm câu hỏi, “Nhập file” để nạp nhiều câu cùng lúc, hoặc lưu câu từ một đề bằng nút “Lưu vào ngân hàng”.');
  const bar = nSel ? `<div class="ex-selbar"><span class="grow small"><b>${nSel}</b> câu đã chọn</span><button class="btn primary" data-act="exBMake">Tạo đề</button><button class="btn" data-act="exBTagSel">Gắn nhãn</button><button class="btn danger" data-act="exBDelSel">Xóa</button><button class="btn" data-act="exBClear">Bỏ chọn</button></div>` : '';
  return `${chips}${tagRow}${tools}<div class="list" style="margin-top:10px">${list}</div>${bar}`;
}
ACT.exBLv = el => { EX.blv = el.dataset.v; render(); };
ACT.exBTag = el => { EX.btag = el.dataset.tag || ''; render(); };
// Gắn / gỡ nhãn hàng loạt cho các câu đang chọn: gom các câu có cùng kết quả nhãn để cập nhật một lượt
ACT.exBTagSel = () => {
  const qs = EX.bank.filter(q => EX.sel.has(q.id)); if (!qs.length) return;
  const present = exAllTags(qs), drop = new Set(); let s = null;
  const body = () => `<h2>Gắn nhãn cho ${qs.length} câu</h2>
    <label class="field"><span>Thêm nhãn (cách nhau bằng dấu phẩy)</span><input class="input" id="bt-add" placeholder="vd. ngữ pháp, N3" value="${esc(s ? s.$('#bt-add').value : '')}"></label>
    ${present.length ? `<div class="small mute" style="margin:6px 0">Gỡ nhãn đang có (bấm để chọn gỡ):</div><div class="chips" style="margin:0 0 10px">${present.map(t => `<button class="chip${drop.has(t.tag.toLowerCase()) ? ' on' : ''}" data-bt="${esc(t.tag)}">${esc(t.tag)} (${t.n})</button>`).join('')}</div>` : ''}
    <div class="row"><button class="btn grow" data-close>Hủy</button><button class="btn primary grow" id="bt-go">Áp dụng</button></div>`;
  s = openSheet(body());
  const wire = () => {
    s.el.querySelectorAll('[data-bt]').forEach(c => { c.onclick = () => { const k = c.dataset.bt.toLowerCase(); drop.has(k) ? drop.delete(k) : drop.add(k); s.sheet.innerHTML = '<div class="grab"></div>' + body(); wire(); }; });
    s.$('#bt-go').onclick = async () => {
      const add = exParseTags(s.$('#bt-add').value), err = exValidateTags(add); if (err) return toast('Nhãn: ' + err, true);
      if (!add.length && !drop.size) return toast('Hãy nhập nhãn cần thêm hoặc chọn nhãn cần gỡ', true);
      const groups = new Map();
      for (const q of qs) {
        const next = exParseTags([...exTagsOf(q).filter(t => !drop.has(t.toLowerCase())), ...add]), e = exValidateTags(next);
        if (e) return toast(`Có câu sẽ vượt giới hạn: ${e}`, true);
        if (JSON.stringify(next) === JSON.stringify(exTagsOf(q))) continue;
        const k = JSON.stringify(next); (groups.get(k) || groups.set(k, { tags: next, ids: [] }).get(k)).ids.push(q.id);
      }
      if (!groups.size) { s.close(); return toast('Không có câu nào thay đổi'); }
      const ok = await guard(async () => { for (const g of groups.values()) await mut(sb.from('exam_bank').update({ tags: g.tags }).in('id', g.ids)).catch(e => { throw new Error(exErr(e)); }); return true; }, 'Đã cập nhật nhãn');
      if (ok === undefined) return;
      s.close(); EX.sel.clear(); EX.bank = null; render();
    };
  };
  wire();
};
ACT.exBSel = el => { const id = el.dataset.id; EX.sel.has(id) ? EX.sel.delete(id) : EX.sel.add(id); render(); };
ACT.exBSelAll = () => { exBShown().forEach(q => EX.sel.add(q.id)); render(); };
ACT.exBClear = () => { EX.sel.clear(); render(); };
ACT.exBNew = () => {
  if ((EX.bank || []).length >= EX_BANK_MAX) return toast(`Ngân hàng tối đa ${EX_BANK_MAX} câu`, true);
  exOpenEditor({ bank: true, questions: [exBlankQuestion()] });
};
ACT.exBEdit = el => {
  const q = (EX.bank || []).find(r => r.id === el.dataset.id); if (!q) return;
  exOpenEditor({ bank: true, questions: [{ ...exCopyQ(q), bank_id: q.id }] });
};
ACT.exBDel = async el => {
  const q = (EX.bank || []).find(r => r.id === el.dataset.id); if (!q) return;
  if (!await confirmBox('Xóa câu này khỏi ngân hàng? Các đề đã ghép câu này không bị ảnh hưởng.', 'Xóa', true)) return;
  if (await guard(() => mut(sb.from('exam_bank').delete().eq('id', q.id)), 'Đã xóa câu') !== undefined) { EX.bank = EX.bank.filter(r => r.id !== q.id); EX.sel.delete(q.id); render(); }
};
ACT.exBDelSel = async () => {
  const ids = [...EX.sel]; if (!ids.length) return;
  if (!await confirmBox(`Xóa ${ids.length} câu khỏi ngân hàng? Các đề đã ghép không bị ảnh hưởng.`, 'Xóa', true)) return;
  if (await guard(() => mut(sb.from('exam_bank').delete().in('id', ids)), `Đã xóa ${ids.length} câu`) !== undefined) { EX.bank = EX.bank.filter(r => !EX.sel.has(r.id)); EX.sel.clear(); render(); }
};
ACT.exBMake = () => {
  if (EX.exams.length >= EX_MAX.exams) return toast(`Mỗi tài khoản tối đa ${EX_MAX.exams} đề`, true);
  let qs = EX.bank.filter(q => EX.sel.has(q.id));
  if (qs.length > EX_MAX.questions) { toast(`Mỗi đề tối đa ${EX_MAX.questions} câu — lấy ${EX_MAX.questions} câu đầu`, true); qs = qs.slice(0, EX_MAX.questions); }
  if (!qs.length) return;
  EX.sel.clear(); EX.loaded = false;
  exOpenEditor({ id: null, title: '', description: '', time_limit_min: '', show_count: true, shuffle_questions: false, shuffle_options: false, difficulty: null, questions: qs.map(exCopyQ) });
};

// ── lưu vào ngân hàng ──
const exBankRow = q => { const n = exNormalize(q); return { question: n.question, options: n.options, correct: n.correct, explanation: n.explanation, difficulty: n.difficulty, tags: exTagsOf(q) }; };
// Lưu từ trình soạn ở chế độ ngân hàng: câu có bank_id thì cập nhật, câu mới thì thêm
async function exBankSave(ed, scrollTo) {
  const rows = [];
  for (let i = 0; i < ed.questions.length; i++) {
    const n = exNormalize(ed.questions[i]), e = exValidateQuestion(n) || (exValidateTags(exTagsOf(ed.questions[i])) && 'nhãn: ' + exValidateTags(exTagsOf(ed.questions[i])));
    if (e) { toast(`Câu ${i + 1}: ${e}`, true); scrollTo && scrollTo(i); return false; }
    rows.push({ id: ed.questions[i].bank_id, row: exBankRow(ed.questions[i]) });
  }
  const fresh = rows.filter(r => !r.id), old = rows.filter(r => r.id);
  const have = EX.bank ? EX.bank.length : (await guard(() => exLoadBankData()).then(b => (b === undefined ? null : b.length)));
  if (have === null) return false;
  if (have + fresh.length > EX_BANK_MAX) { toast(`Ngân hàng tối đa ${EX_BANK_MAX} câu`, true); return false; }
  const ok = await guard(async () => {
    for (const r of old) await mut(sb.from('exam_bank').update(r.row).eq('id', r.id)).catch(e => { throw new Error(exErr(e)); });
    if (fresh.length) await mut(sb.from('exam_bank').insert(fresh.map(r => r.row))).catch(e => { throw new Error(exErr(e)); });
    return true;
  }, rows.length === 1 ? 'Đã lưu câu hỏi' : `Đã lưu ${rows.length} câu vào ngân hàng`);
  if (ok === undefined) return false;
  EX.bank = null; return true;
}
// Lưu câu từ một đề vào ngân hàng (bỏ qua câu chưa hợp lệ và câu đã có trong ngân hàng)
async function exSaveToBank(questions) {
  const valid = [], bad = [];
  questions.forEach((q, i) => { const n = exNormalize(q), badQ = exValidateQuestion(n) || exValidateTags(exTagsOf(q)); (badQ ? bad : valid).push(badQ ? i + 1 : exBankRow(q)); });
  if (!valid.length) return toast(bad.length ? `Câu ${bad[0]} chưa hợp lệ — hãy hoàn chỉnh câu trước khi lưu` : 'Không có câu nào để lưu', true);
  const bank = await guard(() => exLoadBankData()); if (bank === undefined) return;
  const keys = new Set(bank.map(exQKey)), fresh = [];
  valid.forEach(r => { const k = exQKey(r); if (!keys.has(k)) { keys.add(k); fresh.push(r); } });
  const dup = valid.length - fresh.length;
  if (!fresh.length) return toast('Các câu này đã có trong ngân hàng', true);
  if (bank.length + fresh.length > EX_BANK_MAX) return toast(`Ngân hàng tối đa ${EX_BANK_MAX} câu`, true);
  const ok = await guard(() => mut(sb.from('exam_bank').insert(fresh)).catch(e => { throw new Error(exErr(e)); }));
  if (ok === undefined) return;
  EX.bank = null;
  toast(`Đã lưu ${fresh.length} câu vào ngân hàng${dup ? ` (bỏ qua ${dup} câu đã có)` : ''}${bad.length ? ` · ${bad.length} câu chưa hợp lệ nên bỏ qua` : ''}`);
}

// ── chọn câu từ ngân hàng vào đề đang soạn ──
async function exPickFromBank(existing, add) {
  const bank = await guard(() => exLoadBankData()); if (bank === undefined) return;
  if (!bank.length) return toast('Ngân hàng còn trống — hãy lưu câu vào ngân hàng trước', true);
  const have = new Set(existing.map(exQKey)), sel = new Set(); let lv = '', text = '', tag = '';
  const win = openFull('', {});
  const shown = () => bank.filter(q => (lv === '' || (exLevel(q.difficulty) || 0) === Number(lv)) && exHasTag(q, tag) && (!text || (q.question + ' ' + q.options.join(' ')).toLowerCase().includes(text.toLowerCase())));
  const list = () => shown().map(q => `<label class="item" style="align-items:flex-start;cursor:pointer"><input type="checkbox" data-pk="${q.id}"${sel.has(q.id) ? ' checked' : ''} style="width:22px;height:22px;margin-top:2px">
    <span class="grow" style="min-width:0"><span class="t jp" style="white-space:normal">${esc(q.question.length > 110 ? q.question.slice(0, 110) + '…' : q.question)}</span> ${exLvBadge(q.difficulty)}${have.has(exQKey(q)) ? ' <span class="small mute">· đã có trong đề</span>' : ''}<br>
    <span class="s mute">${q.options.length} lựa chọn · đáp án đúng: ${esc(q.correct.map(i => q.options[i]).join(' / '))}</span>${exTagsOf(q).length ? `<br>${exTagChips(q)}` : ''}</span></label>`).join('') || '<p class="mute" style="text-align:center">Không có câu nào khớp</p>';
  const head = () => {
    const c = exLevelCounts(bank), tags = exAllTags(bank);
    return `<div class="topbar"><button class="iconbtn" data-close aria-label="Đóng">✕</button><h1>Chọn từ ngân hàng</h1><button class="btn primary" data-pk-add${sel.size ? '' : ' disabled'}>Thêm ${sel.size || ''}</button></div>
      <input class="input" id="pk-q" type="search" data-noime placeholder="Tìm trong câu hỏi / lựa chọn" value="${esc(text)}" style="margin-top:8px">
      <div class="chips" style="margin:8px 0">${exBLevels().map(([v, t]) => `<button class="chip${lv === v ? ' on' : ''}" data-pk-lv="${v}">${t} (${v === '' ? bank.length : c[Number(v)]})</button>`).join('')}</div>
      ${tags.length ? `<div class="chips" style="margin:0 0 8px"><button class="chip${tag === '' ? ' on' : ''}" data-pk-tag="">Mọi nhãn</button>${tags.map(t => `<button class="chip${tag.toLowerCase() === t.tag.toLowerCase() ? ' on' : ''}" data-pk-tag="${esc(t.tag)}">${esc(t.tag)} (${t.n})</button>`).join('')}</div>` : ''}
      <div class="row" style="margin-bottom:6px"><button class="btn" data-pk-all>Chọn các câu đang hiện</button><button class="btn" data-pk-none>Bỏ chọn</button></div><div class="list" id="pk-list">${list()}</div><div class="sp"></div>`;
  };
  const paint = () => { const sc = win.el.scrollTop; win.set(`<div class="page">${head()}</div>`); wire(); win.el.scrollTop = sc; };
  const refresh = () => { win.$('#pk-list').innerHTML = list(); const b = win.$('[data-pk-add]'); b.disabled = !sel.size; b.textContent = `Thêm ${sel.size || ''}`; };
  const wire = () => {
    win.$('#pk-q').oninput = e => { text = e.target.value; refresh(); };
    win.el.onclick = e => {
      const t = e.target;
      if (t.closest('[data-pk-lv]')) { lv = t.closest('[data-pk-lv]').dataset.pkLv; paint(); }
      else if (t.closest('[data-pk-tag]')) { tag = t.closest('[data-pk-tag]').dataset.pkTag; paint(); }
      else if (t.closest('[data-pk-all]')) { shown().forEach(q => sel.add(q.id)); paint(); }
      else if (t.closest('[data-pk-none]')) { sel.clear(); paint(); }
      else if (t.closest('[data-pk-add]')) { const picked = bank.filter(q => sel.has(q.id)); win.close(); add(picked); }
      else if (t.closest('[data-close]')) win.close();
    };
    win.el.onchange = e => { const id = e.target.dataset.pk; if (!id) return; e.target.checked ? sel.add(id) : sel.delete(id); const b = win.$('[data-pk-add]'); b.disabled = !sel.size; b.textContent = `Thêm ${sel.size || ''}`; };
  };
  paint();
}

// ── bốc ngẫu nhiên theo mức ──
function exCountInputs(avail) {
  return `<div style="display:grid;gap:8px;margin:10px 0">${EX_LEVELS.map(l => `<label class="row"><span class="ex-lv lv${l.v}" style="min-width:86px;text-align:center">${l.name}</span>
    <input class="input" type="number" inputmode="numeric" min="0" max="${avail[l.v]}" value="0" data-n="${l.v}" style="max-width:90px"${avail[l.v] ? '' : ' disabled'} aria-label="Số câu mức ${l.name}"><span class="small mute ex-av">có ${avail[l.v]} câu</span></label>`).join('')}</div>`;
}
// Chọn nhãn để bốc: <select> + cập nhật số câu có sẵn ở từng mức theo nhãn đang chọn
const exTagSelect = bank => { const tags = exAllTags(bank); return tags.length ? `<label class="field" style="margin:0 0 4px"><span class="small mute">Chỉ bốc câu có nhãn</span><select class="input" id="dr-tag"><option value="">Mọi nhãn</option>${tags.map(t => `<option value="${esc(t.tag)}">${esc(t.tag)} (${t.n})</option>`).join('')}</select></label>` : ''; };
function exApplyAvail(el, pool) {
  const avail = exLevelCounts(pool);
  el.querySelectorAll('[data-n]').forEach(i => {
    const v = Number(i.dataset.n); i.max = avail[v]; i.disabled = !avail[v]; if (Number(i.value) > avail[v]) i.value = avail[v];
    const lab = i.parentElement.querySelector('.ex-av'); if (lab) lab.textContent = `có ${avail[v]} câu`;
  });
}
const exReadCounts = el => { const c = {}; el.querySelectorAll('[data-n]').forEach(i => { c[i.dataset.n] = Math.max(0, Math.min(Number(i.max) || 0, Math.floor(Number(i.value) || 0))); }); return c; };
const exSum = c => Object.values(c).reduce((a, b) => a + b, 0);
// Bốc vào đề đang soạn: room = số câu còn nhận được; existing = các câu đã có trong đề (không bốc trùng)
async function exDrawSheet(room, add, existing) {
  if (room <= 0) return toast(`Đề đã đủ ${EX_MAX.questions} câu`, true);
  const bank = await guard(() => exLoadBankData()); if (bank === undefined) return;
  const have = new Set((existing || []).map(exQKey)), pool = bank.filter(q => !have.has(exQKey(q))), avail = exLevelCounts(pool);
  if (![1, 2, 3, 4].some(v => avail[v])) return toast(bank.length ? 'Ngân hàng chưa có câu nào gán mức (hoặc đã dùng hết trong đề)' : 'Ngân hàng còn trống', true);
  const s = openSheet(`<h2>Bốc ngẫu nhiên theo mức</h2><p class="small mute" style="margin:0 0 8px">Chọn số câu cần bốc ở mỗi mức. Câu chưa gán mức và câu đã có trong đề không được bốc.</p>${exTagSelect(pool)}${exCountInputs(avail)}
    <p class="small mute" id="dr-sum" style="margin:0 0 10px"></p><div class="row"><button class="btn grow" data-close>Hủy</button><button class="btn primary grow" id="dr-go" disabled>Bốc</button></div>`);
  const upd = () => { const c = exReadCounts(s.el), n = exSum(c); s.$('#dr-sum').textContent = n ? `Sẽ thêm ${n} câu` + (n > room ? ` — vượt quá chỗ trống (${room} câu)` : '') : ''; s.$('#dr-go').disabled = !n || n > room; };
  const cur = () => exFilterTag(pool, s.$('#dr-tag') ? s.$('#dr-tag').value : '');
  s.el.addEventListener('input', upd);
  if (s.$('#dr-tag')) s.$('#dr-tag').onchange = () => { exApplyAvail(s.el, cur()); upd(); };
  s.$('#dr-go').onclick = () => { const r = exDraw(cur(), exReadCounts(s.el)); s.close(); add(r.picked); };
}
// Thi ngay từ ngân hàng: bốc ngẫu nhiên, trộn câu + lựa chọn, kết quả vẫn lưu vào lịch sử (không gắn với đề nào)
async function exRandomSheet() {
  const bank = await guard(() => exLoadBankData()); if (bank === undefined) return;
  const avail = exLevelCounts(bank);
  if (![1, 2, 3, 4].some(v => avail[v])) return toast(bank.length ? 'Hãy gán mức độ cho các câu trong ngân hàng trước' : 'Ngân hàng còn trống', true);
  const s = openSheet(`<h2>Thi ngẫu nhiên từ ngân hàng</h2><p class="small mute" style="margin:0 0 8px">Chọn số câu ở mỗi mức; câu và lựa chọn được trộn. Kết quả lưu vào Lịch sử.</p>${exTagSelect(bank)}${exCountInputs(avail)}
    <label class="field"><span>Thời gian (phút) — để trống nếu không giới hạn</span><input class="input" id="rd-min" type="number" inputmode="numeric" min="1" max="${EX_MAX.minutes}" placeholder="không giới hạn"></label>
    <p class="small mute" id="dr-sum" style="margin:0 0 10px"></p><div class="row"><button class="btn grow" data-close>Hủy</button><button class="btn primary grow" id="dr-go" disabled>Bắt đầu</button></div>`);
  const upd = () => { const n = exSum(exReadCounts(s.el)); s.$('#dr-sum').textContent = n ? `${n} câu` + (n > EX_MAX.questions ? ` — tối đa ${EX_MAX.questions}` : '') : ''; s.$('#dr-go').disabled = !n || n > EX_MAX.questions; };
  const cur = () => exFilterTag(bank, s.$('#dr-tag') ? s.$('#dr-tag').value : '');
  s.el.addEventListener('input', upd);
  if (s.$('#dr-tag')) s.$('#dr-tag').onchange = () => { exApplyAvail(s.el, cur()); upd(); };
  s.$('#dr-go').onclick = async () => {
    const raw = s.$('#rd-min').value.trim(), lim = raw === '' ? null : Number(raw);
    if (lim !== null && (!Number.isInteger(lim) || lim < 1 || lim > EX_MAX.minutes)) return toast(`Thời gian là số phút từ 1 đến ${EX_MAX.minutes}`, true);
    if (exResumeInfo() && !await confirmBox('Đang có một bài làm dở. Bắt đầu bài mới sẽ bỏ bài đó.', 'Bắt đầu bài mới', true)) return;
    const r = exDraw(cur(), exReadCounts(s.el)), items = exBuildRun({ shuffle_questions: true, shuffle_options: true }, r.picked), now = Date.now();
    s.close();
    const run = { uid: S.user.id, exam_id: null, random: true, title: 'Ngẫu nhiên từ ngân hàng', limit_min: lim, show_count: true, items, answers: items.map(() => []), i: 0, started: now, deadline: lim ? now + lim * 60000 : null };
    LS.set(EX_RUN_KEY, run); setTimeout(() => exRun(run, () => exRandomSheet()), 120);
  };
}
ACT.exRandom = () => exRandomSheet();
