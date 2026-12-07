/* examshare.js — Chia sẻ đề thi bằng link công khai (schema 22).
   - Chủ đề: nút 🔗 ở danh sách đề → tạo / sao chép / thu hồi link. Mỗi đề có tối đa 1 link; link luôn hiển thị nội dung HIỆN TẠI của đề.
   - Người nhận: mở link dạng  https://<app>/?thi=<mã 24 ký tự>  → làm bài NGAY, không cần tài khoản (kết quả không gửi về cho chủ đề).
     Nếu người nhận đã đăng nhập: kết quả được lưu vào Lịch sử của họ và có nút "Lưu bản sao đề vào tài khoản của tôi".
   Máy chủ chỉ cho người lạ gọi đúng một hàm (get_shared_exam); không đọc được bảng nào khác. */
'use strict';

const EXS_TOKEN = /^[0-9a-f]{24}$/;
const exSharedToken = () => { try { const t = (new URLSearchParams(location.search).get('thi') || '').trim().toLowerCase(); return EXS_TOKEN.test(t) ? t : ''; } catch { return ''; } };
const exShareLink = tok => `${location.origin}${location.pathname}?thi=${tok}`;
async function exCopyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    const i = document.createElement('input'); i.value = t; i.style.position = 'fixed'; i.style.opacity = '0'; document.body.appendChild(i); i.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* bỏ qua */ }
    i.remove(); return ok;
  }
}

// ═══ CHỦ ĐỀ: quản lý link ═══════════════════════════════════════════════════
ACT.exShare = el => {
  const x = EX.exams.find(e => e.id === el.dataset.id); if (!x) return;
  if (!EX.qn[x.id]) return toast('Đề chưa có câu hỏi nên chưa chia sẻ được', true);
  const body = () => {
    const tok = EX.shares[x.id];
    if (!tok) return `<h2>Chia sẻ “${esc(x.title)}”</h2><p class="small mute" style="margin:0 0 12px">Tạo một link công khai: <b>ai có link đều làm được đề này mà không cần tài khoản</b>. Nội dung luôn là bản mới nhất của đề. Kết quả của người làm không gửi về cho bạn. Bạn có thể thu hồi link bất cứ lúc nào.</p>
      <div class="row"><button class="btn grow" data-close>Đóng</button><button class="btn primary grow" id="sh-make">Tạo link</button></div>`;
    return `<h2>Link chia sẻ “${esc(x.title)}”</h2><input class="input ex-share-link" id="sh-link" readonly value="${esc(exShareLink(tok))}" aria-label="Link chia sẻ" onfocus="this.select()">
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn primary grow" id="sh-copy">Sao chép link</button>${navigator.share ? '<button class="btn grow" id="sh-native">Gửi…</button>' : ''}</div>
      <p class="small mute" style="margin:12px 0">Ai có link đều làm được đề này (không cần tài khoản). Sửa đề thì link tự hiển thị nội dung mới. Thu hồi rồi tạo lại sẽ ra link khác, link cũ ngừng hoạt động.</p>
      <div class="row"><button class="btn grow" data-close>Đóng</button><button class="btn danger grow" id="sh-stop">Thu hồi link</button></div>`;
  };
  const s = openSheet(body(), { onClose: () => render() });
  const paint = () => { s.sheet.innerHTML = '<div class="grab"></div>' + body(); wire(); };
  const wire = () => {
    const mk = s.$('#sh-make');
    if (mk) mk.onclick = async () => {
      mk.disabled = true;
      const tok = await guard(() => rpcOrThrow('share_exam', { p_exam: x.id }).catch(e => { throw new Error(exErr(e)); }));
      if (tok === undefined) { mk.disabled = false; return; }
      EX.shares[x.id] = tok; paint();
    };
    const cp = s.$('#sh-copy');
    if (cp) cp.onclick = async () => { toast(await exCopyText(exShareLink(EX.shares[x.id])) ? 'Đã sao chép link' : 'Không sao chép được — hãy bấm vào ô link rồi chép thủ công', false); };
    const nat = s.$('#sh-native');
    if (nat) nat.onclick = () => { navigator.share({ title: x.title, text: `Làm đề thi “${x.title}”`, url: exShareLink(EX.shares[x.id]) }).catch(() => { }); };
    const st = s.$('#sh-stop');
    if (st) st.onclick = async () => {
      if (!await confirmBox('Thu hồi link? Những người đang giữ link sẽ không mở được đề nữa.', 'Thu hồi', true)) return;
      if (await guard(() => mut(sb.from('exam_shares').delete().eq('exam_id', x.id)), 'Đã thu hồi link') === undefined) return;
      delete EX.shares[x.id]; paint();
    };
  };
  wire();
};

// ═══ NGƯỜI NHẬN: trang làm bài công khai ═════════════════════════════════════
function exPubMsg(title, msg) {
  root().innerHTML = `<div class="ex-pub" style="text-align:center"><div class="jp" style="font-size:44px">試</div><h1 style="margin:8px 0">${esc(title)}</h1><p class="mute">${esc(msg)}</p><a class="btn block" href="${esc(location.pathname)}" style="margin-top:16px">Mở ứng dụng</a></div>`;
}
async function exSharedBoot(tok) {
  root().innerHTML = '<div class="ex-pub" style="text-align:center"><div class="jp" style="font-size:44px">試</div><p class="mute">Đang tải đề thi…</p></div>';
  let data;
  try { data = await rpcOrThrow('get_shared_exam', { p_token: tok }); }
  catch (e) { console.error(e); return exPubMsg('Không mở được đề', exMissing(e) ? 'Máy chủ chưa được nâng cấp để chia sẻ đề (cần schema bản 22).' : 'Không kết nối được máy chủ — kiểm tra mạng rồi tải lại trang.'); }
  if (!data) return exPubMsg('Link không còn hiệu lực', 'Đề này không tồn tại hoặc người chia sẻ đã thu hồi link.');
  const qs = (Array.isArray(data.questions) ? data.questions : []).map(q => ({ ...exNormalize(q) })).filter(q => !exValidateQuestion(q));
  if (!qs.length) return exPubMsg('Đề chưa có câu hỏi', 'Đề này hiện chưa có câu hỏi nào.');
  const exam = { title: String(data.title || 'Đề thi').slice(0, EX_MAX.title), description: String(data.description || ''), time_limit_min: Number(data.time_limit_min) || null, show_count: data.show_count !== false,
    shuffle_questions: !!data.shuffle_questions, shuffle_options: !!data.shuffle_options, difficulty: exLevel(data.difficulty) };
  let sess = null; try { sess = (await sb.auth.getSession()).data.session; } catch { /* chưa đăng nhập */ }
  document.title = exam.title;
  const start = () => exStartSheet(exam, qs, (sub, title) => {
    const items = exBuildRun(exam, sub), now = Date.now();
    const run = { exam_id: null, title, limit_min: exam.time_limit_min, show_count: exam.show_count, items, answers: items.map(() => []), i: 0, started: now, deadline: exam.time_limit_min ? now + exam.time_limit_min * 60000 : null };
    setTimeout(() => exRun(run, start, { shared: true, saveAttempt: sess ? row => mut(sb.from('exam_attempts').insert(row)) : null }), 120);
  });
  const lv = exExamLevel(exam, qs.map(q => q.difficulty));
  root().innerHTML = `<div class="ex-pub"><div class="jp" style="font-size:44px;text-align:center">試</div><h1 style="text-align:center;margin:8px 0 4px">${esc(exam.title)}</h1>
    <p style="text-align:center;margin:0 0 8px">${exLvBadge(lv)}</p>${exam.description ? `<p class="mute" style="white-space:pre-wrap">${esc(exam.description)}</p>` : ''}
    <p class="mute" style="text-align:center">${qs.length} câu · ${exLimitText(exam.time_limit_min)}</p>
    <button class="btn primary block" id="pb-go" style="min-height:50px">Làm bài</button><div class="sp"></div>
    <div class="card small">${sess ? 'Bạn đang đăng nhập: kết quả sẽ được lưu vào Lịch sử thi của bạn.<div class="row" style="margin-top:10px"><button class="btn grow" id="pb-copy">Lưu bản sao đề vào tài khoản của tôi</button></div>'
      : 'Bạn có thể làm bài ngay, không cần tài khoản — kết quả chỉ hiện trên màn hình này và không được lưu. Muốn lưu lịch sử hoặc giữ đề cho riêng mình, hãy <a href="' + esc(location.pathname) + '">đăng nhập</a> rồi mở lại link này.'}</div></div>`;
  $('#pb-go').onclick = start;
  const cp = $('#pb-copy');
  if (cp) cp.onclick = async () => {
    cp.disabled = true;
    const id = await guard(() => rpcOrThrow('import_shared_exam', { p_token: tok }).catch(e => { throw new Error(exErr(e)); }), 'Đã lưu bản sao đề vào tài khoản của bạn');
    cp.disabled = false; if (id !== undefined) EX.loaded = false;
  };
}
