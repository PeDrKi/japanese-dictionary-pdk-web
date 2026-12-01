/* contrib.js — Đóng góp cho bộ thẻ công khai: người khác ĐỀ XUẤT thêm / sửa thẻ, chủ bộ duyệt (schema 18).
   Không ai sửa trực tiếp bộ của người khác; mọi thay đổi đi qua hàm suggest_starter_card / decide_suggestion trên máy chủ. */
'use strict';

const SUG_NEED = 'Cần chạy lại schema.sql (bản 18) trên Supabase để đề xuất / duyệt thẻ.';
const sugErr = e => /function .*does not exist|Could not find the function|schema cache|starter_suggestions/i.test(e.message || '') ? new Error(SUG_NEED) : e;
const SUG_FIELDS = [['type', 'Loại'], ['character', 'Chữ / từ'], ['reading_kana', 'Cách đọc'], ['reading_on', 'Âm On'], ['reading_kun', 'Âm Kun'], ['reading_hanviet', 'Hán Việt'], ['romaji', 'Romaji'],
  ['meaning_vi', 'Nghĩa'], ['meaning_en', 'Nghĩa (Anh)'], ['example_jp', 'Ví dụ'], ['example_vi', 'Dịch ví dụ'], ['jlpt_level', 'JLPT'], ['pos', 'Từ loại']];
const SUG_TYPE = { vocab: 'Từ vựng', kanji: 'Hán tự', hiragana: 'Hiragana', katakana: 'Katakana' };
const SUG_STATUS = { pending: 'Chờ duyệt', accepted: 'Đã nhận', rejected: 'Bị từ chối', withdrawn: 'Đã rút' };
const pendingFor = d => (ST.sug || []).filter(x => x.starter_id === d.id && x.status === 'pending' && isOwn(d)).length;
const mySug = id => (ST.sug || []).filter(x => x.starter_id === id && x.author === S.user?.id);

async function fetchStarterCards(id) {
  const { data, error } = await sb.from('starter_cards').select('*').eq('deck_id', id).order('sort_order').range(0, 1999);
  if (error) throw new Error(error.message); return data || [];
}

// ── Xem nội dung một bộ + đề xuất ──
ACT.stView = async el => {
  const id = el.dataset.id, d = (ST.list || []).find(x => x.id === id); if (!d) return;
  const cards = await guard(() => fetchStarterCards(id)); if (!cards) return;
  window._sv = { d, cards, q: '' };
  const canSug = d.kind === 'community' && !isOwn(d) && d.published && ST.sugOk;
  const s = openSheet(`<h2>${esc(d.icon || '')} ${esc(d.name)}</h2>
    <p class="mute small">${cards.length} thẻ${d.owner_name ? ' · bởi ' + esc(d.owner_name) : ''}${canSug ? ' · bạn có thể đề xuất thêm hoặc sửa thẻ, chủ bộ sẽ duyệt.' : ''}</p>
    ${canSug ? `<button class="btn primary block" data-act="sugForm" data-id="${id}" style="margin-bottom:10px">+ Đề xuất thêm thẻ</button>` : ''}
    <input class="search" id="sv-q" placeholder="Tìm trong bộ…" style="margin-bottom:8px" autocomplete="off">
    <div class="list" id="sv-list">${svRows()}</div>
    <div id="sv-mine">${svMine(id)}</div>
    <div class="row sheet-actions"><button class="btn grow" data-close>Đóng</button></div>`, { onClose: () => { window._sv = null; } });
  window._sv.s = s;
};
function svRows() {
  const { d, cards, q } = window._sv, canSug = d.kind === 'community' && !isOwn(d) && d.published && ST.sugOk, k = q.trim().toLowerCase();
  const list = cards.filter(c => !k || `${c.character} ${c.meaning_vi} ${c.reading_kana || ''} ${c.reading_on || ''} ${c.reading_kun || ''}`.toLowerCase().includes(k));
  return list.slice(0, 200).map(c => `<div class="item"><span class="jp" style="font-size:22px;min-width:44px">${esc(c.character)}</span><span class="grow"><span class="t">${esc(c.meaning_vi)}</span><br><span class="s jp">${esc([c.reading_kana, c.reading_on, c.reading_kun].filter(Boolean).join(' · '))}</span></span>
    ${canSug ? `<button class="btn" data-act="sugForm" data-id="${d.id}" data-cid="${c.id}" aria-label="Đề xuất sửa thẻ này">✎</button>` : ''}</div>`).join('')
    + (list.length > 200 ? `<p class="mute small" style="text-align:center">Hiện 200/${list.length} thẻ — dùng ô tìm để lọc</p>` : '') || '<div class="empty mute">Không có thẻ nào</div>';
}
function svMine(id) {
  const m = mySug(id); if (!m.length) return '';
  return `<div class="small mute" style="margin:12px 0 4px">Đề xuất của bạn</div><div class="list">${m.slice(0, 20).map(x => `<div class="item"><span class="grow"><span class="t jp">${esc(x.character)}</span> <span class="tag n3">${x.kind === 'edit' ? 'Sửa' : 'Thêm'}</span><br><span class="s">${SUG_STATUS[x.status] || x.status} · ${esc(x.meaning_vi)}</span></span>
    ${x.status === 'pending' ? `<button class="btn" data-act="sugWithdraw" data-id="${x.id}">Rút</button>` : ''}</div>`).join('')}</div>`;
}
document.addEventListener('input', e => { if (e.target.id === 'sv-q' && window._sv) { window._sv.q = e.target.value; const l = document.getElementById('sv-list'); if (l) l.innerHTML = svRows(); } });

ACT.sugForm = el => {
  const sv = window._sv; if (!sv) return;
  const orig = el.dataset.cid ? sv.cards.find(c => c.id === el.dataset.cid) : null, c = orig || { type: 'vocab' }, v = k => esc(c[k] ?? '');
  let who = ''; try { who = localStorage.getItem('jp_pubname') || ''; } catch {}
  const inp = (k, l, req) => `<label class="field"><span>${l}${req ? ' *' : ''}</span><input name="${k}" value="${v(k)}" maxlength="${k.startsWith('example') ? 600 : k === 'meaning_vi' ? 600 : 300}" class="${/character|reading|example/.test(k) ? 'jp' : ''}"></label>`;
  const f = openSheet(`<h2>${orig ? 'Đề xuất sửa thẻ' : 'Đề xuất thêm thẻ'}</h2>
    <p class="mute small">Chủ bộ sẽ xem và chấp nhận hoặc từ chối. Nội dung được chấp nhận sẽ hiển thị công khai.</p>
    <form id="sugf" autocomplete="off">
      <label class="field"><span>Loại</span><select name="type">${Object.entries(SUG_TYPE).map(([k, l]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${inp('character', 'Chữ / từ', 1)}${inp('reading_kana', 'Cách đọc (kana)')}${inp('reading_on', 'Âm On')}${inp('reading_kun', 'Âm Kun')}${inp('reading_hanviet', 'Hán Việt')}${inp('romaji', 'Romaji')}
      ${inp('meaning_vi', 'Nghĩa tiếng Việt', 1)}${inp('meaning_en', 'Nghĩa tiếng Anh')}${inp('example_jp', 'Câu ví dụ')}${inp('example_vi', 'Dịch câu ví dụ')}
      <label class="field"><span>JLPT</span><select name="jlpt_level"><option value="">—</option>${JLPT.map(j => `<option ${c.jlpt_level === j ? 'selected' : ''}>${j}</option>`).join('')}</select></label>
      ${inp('pos', 'Từ loại')}
      <label class="field"><span>Ghi chú cho chủ bộ (không bắt buộc)</span><input name="note" maxlength="300" placeholder="vd. sửa nghĩa cho đúng ngữ cảnh"></label>
      <label class="field"><span>Tên hiển thị (để trống = phần đầu email)</span><input name="who" maxlength="40" value="${esc(who)}"></label>
      <label class="row small" style="gap:8px;align-items:flex-start;margin-bottom:10px"><input type="checkbox" name="ok" style="width:18px;height:18px;margin-top:2px"><span>Tôi có quyền chia sẻ nội dung này và đồng ý cho chủ bộ dùng, công khai nếu được chấp nhận.</span></label>
      <div class="row sheet-actions"><button type="button" class="btn grow" data-close>Hủy</button><button class="btn primary grow">Gửi đề xuất</button></div></form>`, { sticky: true });
  f.$('#sugf').onsubmit = async e => {
    e.preventDefault(); const x = Object.fromEntries(new FormData(e.target));
    if (!x.character.trim() || !x.meaning_vi.trim()) return toast('Cần nhập chữ/từ và nghĩa tiếng Việt', true);
    if (!x.ok) return toast('Hãy tích xác nhận quyền chia sẻ', true);
    const card = {}; for (const [k] of SUG_FIELDS) card[k] = (x[k] || '').trim();
    if (orig && SUG_FIELDS.every(([k]) => (card[k] || '') === (orig[k] ?? ''))) return toast('Bạn chưa thay đổi gì so với thẻ gốc', true);
    try { localStorage.setItem('jp_pubname', x.who || ''); } catch {}
    const ok = await guard(async () => { try { await rpcOrThrow('suggest_starter_card', { p_starter: el.dataset.id, p_card: card, p_target_type: orig ? orig.type : null, p_target_character: orig ? orig.character : null, p_note: x.note || null, p_display_name: x.who || null }); } catch (er) { throw sugErr(er); } }, 'Đã gửi đề xuất cho chủ bộ');
    if (ok === undefined) return;
    f.close(); await loadStarters(true); if (window._sv) { document.getElementById('sv-mine').innerHTML = svMine(window._sv.d.id); } softRender();
  };
};
ACT.sugWithdraw = async el => {
  await guard(async () => { try { await rpcOrThrow('withdraw_suggestion', { p_id: el.dataset.id }); } catch (er) { throw sugErr(er); } }, 'Đã rút đề xuất');
  await loadStarters(true); if (window._sv) document.getElementById('sv-mine').innerHTML = svMine(window._sv.d.id);
};

// ── Chủ bộ duyệt ──
ACT.sugReview = async el => {
  const id = el.dataset.id, d = (ST.list || []).find(x => x.id === id); if (!d) return;
  const cards = await guard(() => fetchStarterCards(id)); if (!cards) return;
  window._rv = { d, cards };
  const s = openSheet(rvBody(), { onClose: () => { window._rv = null; render(); } }); window._rv.s = s;
};
function rvBody() {
  const { d, cards } = window._rv, pend = (ST.sug || []).filter(x => x.starter_id === d.id && x.status === 'pending');
  const line = (l, a, b) => `<div class="s"><span class="mute">${l}:</span> ${a !== undefined ? `<s class="mute">${esc(a || '—')}</s> → ` : ''}<b class="jp">${esc(b || '—')}</b></div>`;
  const item = x => {
    const orig = x.kind === 'edit' ? cards.find(c => c.type === x.target_type && c.character === x.target_character) : null;
    const body = x.kind === 'edit'
      ? (orig ? SUG_FIELDS.filter(([k]) => (x[k] || '') !== (orig[k] ?? '')).map(([k, l]) => line(l, orig[k] ?? '', x[k])).join('') || '<div class="s mute">Không thay đổi gì</div>' : '<div class="s mute">Thẻ gốc không còn trong bộ</div>')
      : SUG_FIELDS.filter(([k]) => x[k]).map(([k, l]) => line(l, undefined, k === 'type' ? SUG_TYPE[x[k]] : x[k])).join('');
    return `<div class="card" style="margin-bottom:8px"><div><span class="tag n3">${x.kind === 'edit' ? 'Sửa' : 'Thêm'}</span> <b class="jp">${esc(x.kind === 'edit' ? x.target_character : x.character)}</b> <span class="mute small">· ${esc(x.author_name || 'Ẩn danh')} · ${fmtDate(x.created_at)}</span></div>
      ${x.note ? `<div class="small" style="margin:4px 0">“${esc(x.note)}”</div>` : ''}${body}
      <div class="row" style="margin-top:8px"><button class="btn grow" data-act="sugDecide" data-id="${x.id}" data-ok="0">Từ chối</button><button class="btn primary grow" data-act="sugDecide" data-id="${x.id}" data-ok="1" ${x.kind === 'edit' && !orig ? 'disabled' : ''}>Chấp nhận</button></div></div>`;
  };
  return `<h2>Đề xuất cho “${esc(d.name)}”</h2><p class="mute small">Chấp nhận sẽ cập nhật bộ công khai${d.source_deck ? ' và cả bộ thẻ gốc của bạn (đồng bộ về các thiết bị)' : ''}.</p>
    ${pend.map(item).join('') || '<div class="empty mute">Không còn đề xuất nào chờ duyệt</div>'}<div class="row sheet-actions"><button class="btn grow" data-close>Đóng</button></div>`;
}
ACT.sugDecide = async el => {
  const ok = el.dataset.ok === '1'; el.disabled = true;
  const r = await guard(async () => { try { return await rpcOrThrow('decide_suggestion', { p_id: el.dataset.id, p_accept: ok }); } catch (er) { throw sugErr(er); } });
  if (!r) { el.disabled = false; return; }
  if (ok) { await guard(() => loadAll()); SYNC.last = Date.now(); }
  toast(ok ? (r.local ? 'Đã chấp nhận — bộ công khai và bộ thẻ của bạn đã cập nhật' : 'Đã chấp nhận — bộ công khai đã cập nhật') : 'Đã từ chối');
  await loadStarters(true);
  if (window._rv) { window._rv.cards = await fetchStarterCards(window._rv.d.id).catch(() => window._rv.cards); window._rv.s.sheet.innerHTML = '<div class="grab"></div>' + rvBody(); }
};
