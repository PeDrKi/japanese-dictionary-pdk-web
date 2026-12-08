/* examcommunity.js — Đăng đề thi lên cộng đồng (schema 23).
   - Chủ đề: nút 🌐 ở danh sách đề → đăng / cập nhật bản đã đăng / gỡ. Bản đăng là BẢN CHỤP lúc đăng (sửa đề gốc không đổi bản đã đăng, muốn cập nhật thì đăng lại).
   - Mọi người dùng đã đăng nhập: tab "Cộng đồng" trong Phòng thi thử → xem danh sách, THI (kèm đáp án + giải thích sau khi nộp), báo cáo. Không có nút sao chép đề.
   - Báo cáo: đủ 3 người báo → đề tự ẩn chờ quản trị viên; quản trị viên ẩn / hiện lại / gỡ được.
   Kết quả người thi vào Lịch sử của chính họ (không gắn đề nào); người đăng không nhận được kết quả. */
'use strict';

const EXC_PAGE = 20;                                       // số đề mỗi lần tải; còn nữa thì có nút "Tải thêm"
const EXC = { loaded: false, loading: false, loadingMore: false, error: '', list: [], more: false, reports: {}, lv: '', q: '', sort: 'new', gen: 0 };
const EXC_SORTS = [['new', 'Mới nhất'], ['old', 'Cũ nhất'], ['name', 'Tên A–Z'], ['size', 'Nhiều câu nhất']];
const EXC_NAME_KEY = 'jpdic-exc-name';
const EXC_COLS = 'id,created_by,source_exam,title,description,time_limit_min,show_count,difficulty,owner_name,n_questions,published,created_at,updated_at';

// Từ khóa tìm: bỏ ký tự có nghĩa đặc biệt trong bộ lọc của PostgREST / ilike (, ( ) % _ * " …) để gõ gì cũng không làm hỏng truy vấn
const excClean = t => String(t || '').replace(/[,()%_\\*"'`;:&|<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

// Lọc / tìm / sắp xếp chạy ở MÁY CHỦ; lấy thêm 1 hàng để biết còn trang sau hay không
function excQuery(from) {
  let q = sb.from('community_exams').select(EXC_COLS);
  if (EXC.lv === '0') q = q.is('difficulty', null); else if (EXC.lv) q = q.eq('difficulty', Number(EXC.lv));
  const t = excClean(EXC.q);
  if (t) q = q.or(`title.ilike.%${t}%,owner_name.ilike.%${t}%,description.ilike.%${t}%`);
  if (EXC.sort === 'old') q = q.order('updated_at', { ascending: true });
  else if (EXC.sort === 'name') q = q.order('title', { ascending: true });
  else if (EXC.sort === 'size') q = q.order('n_questions', { ascending: false }).order('updated_at', { ascending: false });
  else q = q.order('updated_at', { ascending: false });
  return q.order('id').range(from, from + EXC_PAGE);
}
function excPaint() {                                     // chỉ vẽ lại phần danh sách (ô tìm không mất con trỏ / bộ gõ); không có thì vẽ lại cả màn
  const b = typeof $ === 'function' ? $('#cxbody') : null;
  if (b) b.innerHTML = exCxList(); else if (NAV.sub && NAV.sub.name === 'exam') softRender() || setTimeout(() => NAV.sub && NAV.sub.name === 'exam' && softRender(), 400);
}
function excReset() { EXC.gen++; EXC.loaded = false; EXC.loading = false; EXC.loadingMore = false; EXC.error = ''; EXC.list = []; EXC.more = false; }
async function excLoad(more) {
  const gen = EXC.gen;                                    // đổi từ khóa / bộ lọc giữa chừng → kết quả cũ bị bỏ
  if (more ? (EXC.loadingMore || EXC.loading) : EXC.loading) return;
  if (more) EXC.loadingMore = true; else { EXC.loading = true; EXC.error = ''; }
  try {
    const rows = await must(excQuery(more ? EXC.list.length : 0));
    if (gen !== EXC.gen) return;
    const page = rows.slice(0, EXC_PAGE), have = new Set(EXC.list.map(x => x.id));
    EXC.list = more ? EXC.list.concat(page.filter(x => !have.has(x.id))) : page; EXC.more = rows.length > EXC_PAGE;
    if (!more) {
      EXC.reports = {};
      if (isAdmin()) { try { (await rpcOrThrow('admin_community_exam_reports') || []).forEach(r => { EXC.reports[r.exam_id] = r; }); } catch (e) { console.warn('exam reports', e); } }
    }
    EXC.loaded = true;
  } catch (e) { if (gen !== EXC.gen) return; console.error(e); if (more) toast(exErr(e), true); else EXC.error = exErr(e); }
  finally { if (gen === EXC.gen) { EXC.loading = false; EXC.loadingMore = false; excPaint(); } }
}

// ═══ TAB "CỘNG ĐỒNG" ═══════════════════════════════════════════════════════
function exCxBody() {
  if (!EXC.loaded && !EXC.loading && !EXC.error) setTimeout(() => excLoad(false), 0);
  const chips = `<div class="chips" style="margin:8px 0 0">${[['', 'Mọi mức'], ...EX_LEVELS.map(l => [String(l.v), l.name]), ['0', 'Chưa có mức']].map(([v, t]) => `<button class="chip${EXC.lv === v ? ' on' : ''}" data-act="excLv" data-v="${v}">${t}</button>`).join('')}</div>`;
  return `<p class="small mute" style="margin:10px 2px 0">Đề do người dùng khác đăng. Bấm Thi để làm bài; kết quả lưu vào Lịch sử của bạn. Gặp đề sai hoặc không phù hợp, bấm ⚑ để báo cáo.</p>
    <div class="row" style="gap:8px;margin-top:10px"><div class="search grow" style="margin:0"><input class="input" id="cxq" type="search" placeholder="Tìm theo tên đề, người đăng, mô tả…" value="${esc(EXC.q)}" maxlength="60" autocomplete="off" aria-label="Tìm đề cộng đồng"></div>
    <select id="cxsort" class="input" style="width:auto;max-width:42%" aria-label="Sắp xếp">${EXC_SORTS.map(([k, l]) => `<option value="${k}"${EXC.sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    ${chips}<div id="cxbody">${exCxList()}</div>`;
}
let excTimer;
document.addEventListener('input', e => {                 // gõ xong ~0,35 giây mới tìm, và chỉ vẽ lại danh sách
  if (e.target.id !== 'cxq') return; clearTimeout(excTimer);
  excTimer = setTimeout(() => { if (excClean(e.target.value) === excClean(EXC.q)) { EXC.q = e.target.value; return; } EXC.q = e.target.value; excReset(); excPaint(); excLoad(false); }, 350);
});
document.addEventListener('change', e => { if (e.target.id === 'cxsort') { EXC.sort = e.target.value; excReset(); excPaint(); excLoad(false); } });

function exCxList() {
  if (EXC.error) return `<div class="card small" style="margin-top:10px">${esc(EXC.error)}</div><div class="sp"></div><button class="btn block" data-act="excRetry">Thử lại</button>`;
  if (!EXC.loaded) return '<div class="empty"><div class="g jp">皆</div><p>Đang tải…</p></div>';
  const me = S.user?.id, admin = isAdmin(), searching = !!excClean(EXC.q) || EXC.lv !== '';
  const rows = EXC.list.map(x => {
    const mine = x.created_by === me, rep = EXC.reports[x.id];
    return `<div class="item" style="align-items:flex-start;flex-wrap:wrap"><span class="grow" style="min-width:160px"><span class="t" style="white-space:normal">${esc(x.title)}</span> ${exLvBadge(x.difficulty)}<br>
      <span class="s">${x.n_questions} câu · ${exLimitText(x.time_limit_min)} · bởi ${esc(x.owner_name)}${mine ? ' (bạn)' : ''} · ${exDate(x.updated_at)}${x.published ? '' : ' · <b style="color:var(--bad)">đang bị ẩn</b>'}${admin && rep ? ` · <b style="color:var(--bad)">${rep.n} báo cáo</b>` : ''}</span>${x.description ? `<br><span class="s mute">${esc(x.description.length > 90 ? x.description.slice(0, 90) + '…' : x.description)}</span>` : ''}${admin && rep ? `<br><span class="s mute">Lý do: ${esc((rep.reasons || []).slice(0, 3).join(' | '))}</span>` : ''}</span>
      <span class="row">${x.published || mine || admin ? `<button class="btn primary" data-act="excTake" data-id="${x.id}">Thi</button>` : ''}${mine ? '' : `<button class="btn" data-act="excReport" data-id="${x.id}" aria-label="Báo cáo đề" title="Báo cáo">⚑</button>`}${admin && !mine ? `<button class="btn" data-act="excAdminSet" data-id="${x.id}" data-pub="${x.published ? '0' : '1'}">${x.published ? 'Ẩn' : 'Hiện lại'}</button>` : ''}${mine || admin ? `<button class="btn danger" data-act="excUnpub" data-id="${x.id}" aria-label="Gỡ đề khỏi cộng đồng" title="Gỡ khỏi cộng đồng">Gỡ</button>` : ''}</span></div>`;
  }).join('');
  const t = excClean(EXC.q);
  const empty = emptyBox('皆', searching ? (t ? `Không tìm thấy đề nào cho “${t}”` : 'Không có đề nào ở mức này') : 'Chưa có đề nào trên cộng đồng',
    searching ? 'Thử từ khóa khác hoặc chọn “Mọi mức”.' : 'Mở tab Đề thi và bấm 🌐 ở một đề để đăng đề đầu tiên.');
  const moreBtn = EXC.more ? `<div class="sp"></div><button class="btn block" data-act="excMore"${EXC.loadingMore ? ' disabled' : ''}>${EXC.loadingMore ? 'Đang tải…' : 'Tải thêm'}</button>` : '';
  return `<div class="list" style="margin-top:10px">${rows || empty}</div>${moreBtn}`;
}
ACT.excRetry = () => { excReset(); excPaint(); excLoad(false); };
ACT.excMore = () => { excLoad(true); excPaint(); };
ACT.excLv = el => { EXC.lv = el.dataset.v; excReset(); render(); };

// Thi một đề của cộng đồng
ACT.excTake = async el => {
  const x = EXC.list.find(e => e.id === el.dataset.id); if (!x) return;
  const rows = await guard(() => must(sb.from('community_exams').select('*').eq('id', x.id))); if (rows === undefined) return;
  const r = rows[0];
  if (!r) { toast('Đề này không còn nữa (đã được gỡ hoặc bị ẩn)', true); EXC.loaded = false; return render(); }
  const qs = (Array.isArray(r.questions) ? r.questions : []).map(q => exNormalize(q)).filter(q => !exValidateQuestion(q));
  if (!qs.length) return toast('Đề này chưa có câu hỏi hợp lệ', true);
  const exam = { title: String(r.title).slice(0, EX_MAX.title), description: String(r.description || ''), time_limit_min: Number(r.time_limit_min) || null, show_count: r.show_count !== false,
    shuffle_questions: !!r.shuffle_questions, shuffle_options: !!r.shuffle_options, difficulty: exLevel(r.difficulty) };
  const start = () => exStartSheet(exam, qs, (sub, title) => {
    const items = exBuildRun(exam, sub), now = Date.now();
    const run = { exam_id: null, title, limit_min: exam.time_limit_min, show_count: exam.show_count, items, answers: items.map(() => []), i: 0, started: now, deadline: exam.time_limit_min ? now + exam.time_limit_min * 60000 : null };
    setTimeout(() => exRun(run, start, { shared: true, onExit: () => render(), saveAttempt: async row => { await mut(sb.from('exam_attempts').insert(row)); EX.loaded = false; } }), 120);
  });
  start();
};

ACT.excReport = el => {
  const x = EXC.list.find(e => e.id === el.dataset.id); if (!x) return;
  const s = openSheet(`<h2>Báo cáo đề “${esc(x.title)}”</h2><label class="field"><span>Lý do (tối đa 300 ký tự)</span><textarea class="input" id="rp-why" rows="3" maxlength="300" placeholder="vd. Đáp án sai, nội dung không phù hợp…"></textarea></label>
    <p class="small mute" style="margin:6px 0 12px">Đề bị 3 người báo cáo sẽ tự ẩn cho tới khi quản trị viên xem xét.</p><div class="row"><button class="btn grow" data-close>Hủy</button><button class="btn primary grow" id="rp-go">Gửi báo cáo</button></div>`);
  s.$('#rp-go').onclick = async () => {
    const why = s.$('#rp-why').value.trim(); if (!why) return toast('Hãy nhập lý do báo cáo', true);
    const ok = await guard(() => rpcOrThrow('report_community_exam', { p_id: x.id, p_reason: why }).catch(e => { throw new Error(exErr(e)); }), 'Đã gửi báo cáo');
    if (ok === undefined) return;
    s.close(); EXC.loaded = false; render();
  };
};
ACT.excUnpub = async el => {
  const x = EXC.list.find(e => e.id === el.dataset.id); if (!x) return;
  const mine = x.created_by === S.user?.id;
  if (!await confirmBox(mine ? `Gỡ đề “${x.title}” khỏi cộng đồng? Đề gốc của bạn vẫn còn.` : `Gỡ hẳn đề “${x.title}” của ${x.owner_name} khỏi cộng đồng?`, 'Gỡ', true)) return;
  if (await guard(() => rpcOrThrow('unpublish_community_exam', { p_id: x.id }).catch(e => { throw new Error(exErr(e)); }), 'Đã gỡ khỏi cộng đồng') === undefined) return;
  EXC.list = EXC.list.filter(e => e.id !== x.id);
  for (const k of Object.keys(EX.pub)) if (EX.pub[k].id === x.id) delete EX.pub[k];
  render();
};
ACT.excAdminSet = async el => {
  const x = EXC.list.find(e => e.id === el.dataset.id); if (!x) return; const pub = el.dataset.pub === '1';
  if (await guard(() => rpcOrThrow('admin_set_community_exam', { p_id: x.id, p_published: pub }).catch(e => { throw new Error(exErr(e)); }), pub ? 'Đã hiện lại đề' : 'Đã ẩn đề') === undefined) return;
  x.published = pub; if (pub) delete EXC.reports[x.id]; render();
};

// ═══ CHỦ ĐỀ: đăng / cập nhật / gỡ ══════════════════════════════════════════
ACT.exPublish = el => {
  const x = EX.exams.find(e => e.id === el.dataset.id); if (!x) return;
  if (!EX.qn[x.id]) return toast('Đề chưa có câu hỏi nên chưa đăng được', true);
  const saved = (() => { try { return localStorage.getItem(EXC_NAME_KEY) || ''; } catch { return ''; } })();
  const body = () => {
    const p = EX.pub[x.id];
    const nameField = `<label class="field"><span>Tên hiển thị (để trống = phần đầu email của bạn)</span><input class="input" id="pb-name" maxlength="40" value="${esc(saved)}" placeholder="vd. Cô Lan"></label>`;
    if (!p) return `<h2>Đăng “${esc(x.title)}” lên cộng đồng</h2><p class="small mute" style="margin:0 0 10px">Mọi người dùng đã đăng nhập xem và thi được đề này, kèm <b>đáp án đúng và giải thích</b> sau khi nộp bài; họ không có nút sao chép đề. Bản đăng là <b>bản chụp lúc này</b> — sửa đề sau đó thì đăng lại để cập nhật. Gỡ bất cứ lúc nào. Tối đa 30 đề / người.</p>${nameField}
      <div class="row"><button class="btn grow" data-close>Hủy</button><button class="btn primary grow" id="pb-go">Đăng lên cộng đồng</button></div>`;
    return `<h2>“${esc(x.title)}” đã đăng lên cộng đồng</h2>${p.published ? '' : '<p class="small" style="color:var(--bad)">Đề đang bị ẩn vì bị báo cáo — chờ quản trị viên xem xét.</p>'}<p class="small mute" style="margin:0 0 10px">Người khác đang thấy bản chụp lúc đăng. Đã sửa đề? Bấm “Cập nhật bản đã đăng”.</p>${nameField}
      <div class="row" style="flex-wrap:wrap"><button class="btn primary grow" id="pb-go">Cập nhật bản đã đăng</button><button class="btn danger grow" id="pb-stop">Gỡ khỏi cộng đồng</button></div><div class="row" style="margin-top:8px"><button class="btn grow" data-close>Đóng</button></div>`;
  };
  const s = openSheet(body(), { onClose: () => render() });
  const paint = () => { s.sheet.innerHTML = '<div class="grab"></div>' + body(); wire(); };
  const wire = () => {
    const go = s.$('#pb-go');
    go.onclick = async () => {
      const name = s.$('#pb-name').value.trim(); go.disabled = true;
      const id = await guard(() => rpcOrThrow('publish_community_exam', { p_exam: x.id, p_display_name: name || null }).catch(e => { throw new Error(exErr(e)); }), EX.pub[x.id] ? 'Đã cập nhật bản đã đăng' : 'Đã đăng lên cộng đồng');
      if (id === undefined) { go.disabled = false; return; }
      try { localStorage.setItem(EXC_NAME_KEY, name); } catch { /* bỏ qua */ }
      EX.pub[x.id] = { id, published: EX.pub[x.id] ? EX.pub[x.id].published : true }; EXC.loaded = false; paint();
    };
    const st = s.$('#pb-stop');
    if (st) st.onclick = async () => {
      if (!await confirmBox('Gỡ đề khỏi cộng đồng? Đề gốc của bạn vẫn còn.', 'Gỡ', true)) return;
      if (await guard(() => rpcOrThrow('unpublish_community_exam', { p_id: EX.pub[x.id].id }).catch(e => { throw new Error(exErr(e)); }), 'Đã gỡ khỏi cộng đồng') === undefined) return;
      delete EX.pub[x.id]; EXC.loaded = false; paint();
    };
  };
  wire();
};
