/* examcommunity.js — Đăng đề thi lên cộng đồng (schema 23).
   - Chủ đề: nút 🌐 ở danh sách đề → đăng / cập nhật bản đã đăng / gỡ. Bản đăng là BẢN CHỤP lúc đăng (sửa đề gốc không đổi bản đã đăng, muốn cập nhật thì đăng lại).
   - Mọi người dùng đã đăng nhập: tab "Cộng đồng" trong Phòng thi thử → xem danh sách, THI (kèm đáp án + giải thích sau khi nộp), báo cáo. Không có nút sao chép đề.
   - Báo cáo: đủ 3 người báo → đề tự ẩn chờ quản trị viên; quản trị viên ẩn / hiện lại / gỡ được.
   Kết quả người thi vào Lịch sử của chính họ (không gắn đề nào); người đăng không nhận được kết quả. */
'use strict';

const EXC = { loaded: false, loading: false, error: '', list: [], reports: {}, lv: '' };
const EXC_NAME_KEY = 'jpdic-exc-name';
const EXC_COLS = 'id,created_by,source_exam,title,description,time_limit_min,show_count,difficulty,owner_name,n_questions,published,created_at,updated_at';

async function excLoad() {
  if (EXC.loading) return; EXC.loading = true; EXC.error = '';
  try {
    const rows = await fetchAll('community_exams', q => q, 'id', EXC_COLS);
    EXC.list = rows.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    EXC.reports = {};
    if (isAdmin()) { try { (await rpcOrThrow('admin_community_exam_reports') || []).forEach(r => { EXC.reports[r.exam_id] = r; }); } catch (e) { console.warn('exam reports', e); } }
    EXC.loaded = true;
  } catch (e) { console.error(e); EXC.error = exErr(e); }
  finally { EXC.loading = false; if (NAV.sub && NAV.sub.name === 'exam') softRender() || setTimeout(() => NAV.sub && NAV.sub.name === 'exam' && softRender(), 400); }
}

// ═══ TAB "CỘNG ĐỒNG" ═══════════════════════════════════════════════════════
function exCxBody() {
  if (!EXC.loaded && !EXC.loading && !EXC.error) setTimeout(excLoad, 0);
  if (EXC.error) return `<div class="card small" style="margin-top:10px">${esc(EXC.error)}</div><div class="sp"></div><button class="btn block" data-act="excRetry">Thử lại</button>`;
  if (!EXC.loaded) return '<div class="empty"><div class="g jp">皆</div><p>Đang tải…</p></div>';
  const me = S.user?.id, admin = isAdmin();
  const shown = EXC.list.filter(x => EXC.lv === '' || (EXC.lv === '0' ? !exLevel(x.difficulty) : exLevel(x.difficulty) === Number(EXC.lv)));
  const filt = EXC.list.length ? `<div class="chips" style="margin:10px 0 0">${[['', 'Mọi mức'], ...EX_LEVELS.map(l => [String(l.v), l.name]), ['0', 'Chưa có mức']].map(([v, t]) => `<button class="chip${EXC.lv === v ? ' on' : ''}" data-act="excLv" data-v="${v}">${t}</button>`).join('')}</div>` : '';
  const rows = shown.map(x => {
    const mine = x.created_by === me, rep = EXC.reports[x.id];
    return `<div class="item" style="align-items:flex-start;flex-wrap:wrap"><span class="grow" style="min-width:160px"><span class="t" style="white-space:normal">${esc(x.title)}</span> ${exLvBadge(x.difficulty)}<br>
      <span class="s">${x.n_questions} câu · ${exLimitText(x.time_limit_min)} · bởi ${esc(x.owner_name)}${mine ? ' (bạn)' : ''} · ${exDate(x.updated_at)}${x.published ? '' : ' · <b style="color:var(--bad)">đang bị ẩn</b>'}${admin && rep ? ` · <b style="color:var(--bad)">${rep.n} báo cáo</b>` : ''}</span>${x.description ? `<br><span class="s mute">${esc(x.description.length > 90 ? x.description.slice(0, 90) + '…' : x.description)}</span>` : ''}${admin && rep ? `<br><span class="s mute">Lý do: ${esc((rep.reasons || []).slice(0, 3).join(' | '))}</span>` : ''}</span>
      <span class="row">${x.published || mine || admin ? `<button class="btn primary" data-act="excTake" data-id="${x.id}">Thi</button>` : ''}${mine ? '' : `<button class="btn" data-act="excReport" data-id="${x.id}" aria-label="Báo cáo đề" title="Báo cáo">⚑</button>`}${admin && !mine ? `<button class="btn" data-act="excAdminSet" data-id="${x.id}" data-pub="${x.published ? '0' : '1'}">${x.published ? 'Ẩn' : 'Hiện lại'}</button>` : ''}${mine || admin ? `<button class="btn danger" data-act="excUnpub" data-id="${x.id}" aria-label="Gỡ đề khỏi cộng đồng" title="Gỡ khỏi cộng đồng">Gỡ</button>` : ''}</span></div>`;
  }).join('');
  return `<p class="small mute" style="margin:10px 2px 0">Đề do người dùng khác đăng. Bấm Thi để làm bài; kết quả lưu vào Lịch sử của bạn. Gặp đề sai hoặc không phù hợp, bấm ⚑ để báo cáo.</p>${filt}
    <div class="list" style="margin-top:10px">${rows || emptyBox('皆', EXC.list.length ? 'Không có đề nào ở mức này' : 'Chưa có đề nào trên cộng đồng', EXC.list.length ? 'Chọn “Mọi mức” để xem lại tất cả.' : 'Mở tab Đề thi và bấm 🌐 ở một đề để đăng đề đầu tiên.')}</div>`;
}
ACT.excRetry = () => { EXC.error = ''; EXC.loaded = false; render(); };
ACT.excLv = el => { EXC.lv = el.dataset.v; render(); };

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
