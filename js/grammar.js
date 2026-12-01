/* grammar.js — trang "Ngữ pháp": lưu mẫu câu, cấu tạo, giải thích, ví dụ (Khác → Ngữ pháp, hoặc phím g) */
'use strict';
const GFILT = { search: '', jlpt: '', cat: '' };

function grammarRow(g) {
  const jl = safeJlpt(g.jlpt_level);
  return `<button class="item" data-act="openGrammar" data-id="${g.id}"><span class="grow"><span class="t jp" style="font-size:17px">${esc(g.title)}</span><br><span class="s">${esc(g.meaning_vi || '')}</span></span>${jl ? `<span class="tag ${jl.toLowerCase()}">${jl}</span>` : ''}</button>`;
}
function grammarBody() {
  const list = filterGrammar(GFILT);
  if (!S.grammarOk) return emptyBox('文', 'Chưa bật tính năng Ngữ pháp', 'Cơ sở dữ liệu cần chạy lại <b>schema.sql</b> (bản 7) trong Supabase → SQL Editor. Xem README.');
  const grouped = S.gcatsOk && S.gcats.length && !GFILT.cat;           // đang xem "Tất cả": chia nhóm theo danh mục
  const rows = grouped
    ? [...S.gcats.map(c => ({ t: `${c.icon || ''} ${c.name}`, l: list.filter(g => g.category_id === c.id) })), { t: 'Chưa phân loại', l: list.filter(g => !gCatOf(g)) }]
        .filter(x => x.l.length).map(x => `<div class="small mute" style="margin:12px 2px 4px">${esc(x.t)} · ${x.l.length}</div>${x.l.map(grammarRow).join('')}`).join('')
    : list.map(grammarRow).join('');
  return `<div class="mute small countrow"><span>${list.length}${list.length !== S.grammar_points.length ? ' / ' + S.grammar_points.length : ''} mẫu câu</span></div>
  <div class="list" id="gramlist">${rows || (GFILT.search || GFILT.jlpt || GFILT.cat
    ? emptyBox('文', 'Không có mẫu câu khớp', 'Thử bỏ bộ lọc hoặc đổi từ khóa.')
    : emptyBox('文', 'Chưa có mẫu ngữ pháp nào', 'Bấm nút + để lưu mẫu câu đầu tiên, vd 〜てから (sau khi…).')) }</div>`;
}
function viewGrammar() {
  return `<div class="page">${pageTop('Ngữ pháp', !isTopTab(), S.grammarOk ? '<button class="btn" data-act="gStudyOpen">🎯 Ôn</button> <button class="btn primary" data-act="newGrammar">+ Thêm</button>' : '')}
  <div class="search"><input class="input" id="gq" type="search" placeholder="Tìm mẫu câu, nghĩa, ví dụ…" value="${esc(GFILT.search)}" autocomplete="off" aria-label="Tìm ngữ pháp"></div>
  <div class="chips" style="margin-top:8px"><button class="chip ${GFILT.jlpt ? '' : 'on'}" data-act="gramLevel" data-v="">Tất cả</button>${JLPT.map(j => `<button class="chip ${GFILT.jlpt === j ? 'on' : ''}" data-act="gramLevel" data-v="${j}">${j}</button>`).join('')}</div>
  ${gcatChips()}
  <div id="grambody">${grammarBody()}</div>
  ${S.grammarOk ? '<button class="fab" data-act="newGrammar" aria-label="Thêm mẫu ngữ pháp">+</button>' : ''}</div>`;
}
function gcatChips() {
  if (!S.grammarOk || !S.gcatsOk) return '';
  const chip = (v, l) => `<button class="chip ${GFILT.cat === v ? 'on' : ''}" data-act="gramCat" data-v="${v}">${l}</button>`;
  return `<div class="chips" style="margin-top:6px;flex-wrap:wrap">${S.gcats.length ? chip('', 'Mọi danh mục') + S.gcats.map(c => chip(c.id, `${esc(c.icon || '')} ${esc(c.name)}`)).join('') + chip('_none', 'Chưa phân loại') : ''}<button class="chip" data-act="manageGCats">${S.gcats.length ? '⚙ Danh mục' : '+ Tạo danh mục'}</button></div>`;
}
ACT.gramCat = el => { GFILT.cat = el.dataset.v; render(); };
ACT.manageGCats = () => {
  const draw = () => `<h2>Danh mục ngữ pháp</h2><div class="list">${S.gcats.map(c => `<div class="item"><span style="font-size:22px">${esc(c.icon || '')}</span><b class="grow">${esc(c.name)}</b>
    <button class="btn" data-act="gcatEdit" data-id="${c.id}">Sửa</button><button class="btn danger" data-act="gcatDel" data-id="${c.id}">Xóa</button></div>`).join('') || '<p class="mute">Chưa có danh mục.</p>'}</div>
    <div class="sp"></div><button class="btn primary block" data-act="gcatEdit">+ Danh mục mới</button>`;
  const s = openSheet(draw(), { onClose: render }); window._gcat = { s, draw };
};
const gcatRedraw = () => { if (window._gcat) window._gcat.s.sheet.innerHTML = '<div class="grab"></div>' + window._gcat.draw(); };
ACT.gcatEdit = el => {
  const id = el.dataset.id, c = id ? S.gcats.find(x => x.id === id) : { name: '', icon: '' };
  const s = openSheet(`<h2>${id ? 'Sửa' : 'Thêm'} danh mục ngữ pháp</h2><form id="gcform"><label class="field"><span>Tên *</span><input name="name" value="${esc(c.name)}" maxlength="200" autofocus placeholder="vd. Giáo trình bài 12"></label>
    ${iconPicker(c.icon || '')}
    <div class="row"><button type="button" class="btn grow" data-close>Hủy</button><button class="btn primary grow">Lưu</button></div></form>`);
  s.$('#gcform').addEventListener('submit', async e => {
    e.preventDefault(); const x = Object.fromEntries(new FormData(e.target)), name = x.name.trim(); if (!name) return;
    if (S.gcats.some(g => g.id !== id && g.name === name)) return toast('Đã có danh mục tên này', true);
    const ok = await guard(() => saveGCat(id, { name, icon: x.icon.trim() || '📘' })); if (ok !== undefined) { s.close(); gcatRedraw(); }
  });
};
ACT.gcatDel = async el => {
  if (!await confirmBox('Xóa danh mục? Các mẫu ngữ pháp bên trong chuyển về "Chưa phân loại".', 'Xóa', true)) return;
  await guard(() => deleteGCat(el.dataset.id)); if (GFILT.cat === el.dataset.id) GFILT.cat = ''; gcatRedraw();
};
let gqTimer;
document.addEventListener('input', e => {   // chỉ cập nhật danh sách, không dựng lại ô nhập (để bộ gõ tiếng Nhật không bị ngắt)
  if (e.target.id !== 'gq') return; clearTimeout(gqTimer);
  gqTimer = setTimeout(() => { GFILT.search = e.target.value; const b = $('#grambody'); if (b) b.innerHTML = grammarBody(); }, 200);
});
ACT.gramLevel = el => { GFILT.jlpt = el.dataset.v; render(); };
ACT.newGrammar = () => openGrammarForm(null);
ACT.openGrammar = el => openGrammarSheet(el.dataset.id);

function openGrammarSheet(id) {
  const g = S.grammar_points.find(x => x.id === id); if (!g) return;
  const jl = safeJlpt(g.jlpt_level), ex = parseExamples(g.examples);
  const s = openSheet(`<div class="row" style="align-items:flex-start;gap:10px"><h2 class="jp grow" style="margin:0 0 6px">${esc(g.title)}</h2>${jl ? `<span class="tag ${jl.toLowerCase()}">${jl}</span>` : ''}</div>
    ${gCatOf(g) ? `<div class="small mute" style="margin-bottom:4px">${esc(S.gcats.find(c => c.id === g.category_id).icon || '')} ${esc(S.gcats.find(c => c.id === g.category_id).name)}</div>` : ''}
    ${g.meaning_vi ? `<p style="font-size:17px;margin:4px 0 12px">${esc(g.meaning_vi)}</p>` : ''}
    ${g.structure ? `<div class="card" style="margin-bottom:12px"><div class="small mute">Cấu tạo</div><div class="jp" style="font-size:18px;white-space:pre-wrap">${esc(g.structure)}</div></div>` : ''}
    ${g.explanation ? `<div style="margin-bottom:12px"><div class="small mute">Giải thích · cách dùng</div><div style="white-space:pre-wrap">${esc(g.explanation)}</div></div>` : ''}
    ${ex.length ? `<div class="small mute">Ví dụ</div><div class="list" style="margin-bottom:12px">${ex.map(e => `<div class="item" style="display:block"><div class="jp" style="font-size:17px">${esc(e.jp)}</div>${e.vi ? `<div class="s">${esc(e.vi)}</div>` : ''}</div>`).join('')}</div>` : ''}
    ${(() => { const cs = grammarCards(g, ex); return cs.length ? `<div class="small mute">Từ trong thẻ của bạn xuất hiện ở ví dụ</div><div class="chips" style="flex-wrap:wrap;margin-bottom:12px">${cs.map(c => `<button class="chip jp" data-act="openCard" data-id="${c.id}">${esc(c.character)}${c.meaning_vi ? ' · ' + esc(c.meaning_vi.slice(0, 18)) : ''}</button>`).join('')}</div>` : ''; })()}
    <div class="row sheet-actions"><button class="btn danger" data-act="delGrammar" data-id="${id}">Xóa</button><button class="btn grow" data-close>Đóng</button><button class="btn primary grow" data-act="editGrammar" data-id="${id}">Sửa</button></div>`);
  window._gs = s;
}
ACT.editGrammar = el => { window._gs?.close(); openGrammarForm(el.dataset.id); };
ACT.delGrammar = async el => {
  const g = S.grammar_points.find(x => x.id === el.dataset.id); if (!g) return;
  if (!await confirmBox(`Xóa mẫu "${g.title}"? Không thể hoàn tác.`, 'Xóa', true)) return;
  if (await guard(() => deleteGrammar(g.id), 'Đã xóa') !== undefined) { window._gs?.close(); render(); }
};

function openGrammarForm(id, preset = {}) {
  const g = id ? S.grammar_points.find(x => x.id === id) : { title: '', meaning_vi: '', structure: '', explanation: '', examples: '', jlpt_level: GFILT.jlpt || '', ...preset };
  if (!g) return;
  const base = id ? { ...g } : null, v = k => esc(g[k] ?? '');
  const s = openSheet(`<h2>${id ? 'Sửa' : 'Thêm'} ngữ pháp</h2>
  <form id="gf" autocomplete="off">
    <label class="field" id="gw-title"><span>Mẫu câu *</span><input name="title" class="jp" style="font-size:20px" value="${v('title')}" maxlength="200" placeholder="〜てから" ${id ? '' : 'autofocus'}></label>
    <label class="field" id="gw-meaning"><span>Nghĩa / ý nghĩa *</span><input name="meaning_vi" value="${v('meaning_vi')}" maxlength="300" placeholder="Sau khi làm A thì làm B"></label>
    ${S.gcatsOk && S.gcats.length ? `<label class="field"><span>Danh mục</span><select name="category_id"><option value="">Chưa phân loại</option>${S.gcats.map(c => `<option value="${c.id}" ${(id ? g.category_id : (GFILT.cat && GFILT.cat !== '_none' ? GFILT.cat : '')) === c.id ? 'selected' : ''}>${esc(c.icon || '')} ${esc(c.name)}</option>`).join('')}</select></label>` : ''}
    <label class="field"><span>Cấu tạo</span><input name="structure" class="jp" value="${v('structure')}" maxlength="300" placeholder="V-て + から"></label>
    <label class="field"><span>JLPT</span><select name="jlpt_level"><option value="">—</option>${JLPT.map(j => `<option ${g.jlpt_level === j ? 'selected' : ''}>${j}</option>`).join('')}</select></label>
    <label class="field"><span>Giải thích · cách dùng · lưu ý</span><textarea name="explanation" rows="4" maxlength="3000">${v('explanation')}</textarea></label>
    <label class="field"><span>Ví dụ — mỗi dòng: câu tiếng Nhật | nghĩa tiếng Việt</span><textarea name="examples" class="jp" rows="5" maxlength="4000" placeholder="ご飯を食べてから、薬を飲みます。 | Sau khi ăn cơm thì uống thuốc.">${v('examples')}</textarea></label>
    <div class="row sheet-actions"><button type="button" class="btn grow" data-close>Hủy</button><button type="submit" class="btn primary grow">Lưu</button></div>
  </form>`, { sticky: true });
  const form = s.$('#gf');
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (form._busy) return;
    const f = Object.fromEntries(new FormData(form)), t = f.title.trim(), m = f.meaning_vi.trim();
    $('#gw-title', form).classList.toggle('err', !t); $('#gw-meaning', form).classList.toggle('err', !m);
    if (!t || !m) return toast('Cần nhập mẫu câu và nghĩa', true);
    const dup = S.grammar_points.some(x => x.id !== id && x.title.trim() === t);
    if (dup && !await confirmBox(`Mẫu "${t}" đã có. Vẫn lưu thêm?`, 'Vẫn lưu')) return;
    const data = { title: t, meaning_vi: m, structure: f.structure.trim() || null, explanation: f.explanation.trim() || null, examples: f.examples.trim() || null, jlpt_level: safeJlpt(f.jlpt_level) || null, ...(S.gcatsOk && S.gcats.length ? { category_id: f.category_id || null } : {}) };
    form._busy = true; let note = id ? 'Đã lưu' : 'Đã thêm mẫu ngữ pháp';
    const ok = await guard(async () => {
      const r = await saveGrammar(id, data, base, askConflict);
      if (r.cancelled) note = 'Đã giữ bản từ thiết bị khác, thay đổi của bạn không được lưu'; else if (r.merged) note = 'Đã lưu — đã gộp với thay đổi từ thiết bị khác';
    });
    form._busy = false;
    if (ok !== undefined) { toast(note); s.close(); render(); }
  });
}
