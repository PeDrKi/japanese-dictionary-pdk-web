/* exam.js — Phòng thi thử: đề trắc nghiệm do người dùng tự soạn (mỗi câu 2–4 lựa chọn, 1–2 đáp án đúng).
   Phần đầu là logic thuần (kiểm thử được bằng unit test); phần sau là giao diện: danh sách đề, soạn đề, làm bài, kết quả, lịch sử.
   Dữ liệu nằm ở Supabase (bảng exams / exam_questions / exam_attempts / exam_bank / exam_shares, schema 20–22) — chỉ dùng khi có mạng.
   Mức độ (1 Dễ … 4 Rất khó) gắn cho từng câu và cho cả đề; ngân hàng câu hỏi + nhãn nằm ở js/exambank.js; nhập từ file ở js/eximport.js;
   chia sẻ đề bằng link công khai ở js/examshare.js. */
'use strict';

const EX_MAX = { exams: 50, questions: 200, attempts: 500, minutes: 300, title: 120, desc: 1000, q: 1000, opt: 300, expl: 1000 };
const EX_NEED = 'Cần chạy lại schema.sql (bản 23) trên Supabase để dùng Phòng thi thử.';
const EX_RUN_KEY = 'jp_exam_run', EX_PENDING_KEY = 'jp_exam_pending';

// ═══ LOGIC THUẦN ════════════════════════════════════════════════════════════
// Mức độ: 1 Dễ, 2 Trung bình, 3 Khó, 4 Rất khó; null = chưa gán
const EX_LEVELS = [{ v: 1, name: 'Dễ' }, { v: 2, name: 'Trung bình' }, { v: 3, name: 'Khó' }, { v: 4, name: 'Rất khó' }];
const exLevel = v => { const n = Number(v); return v !== null && v !== undefined && v !== '' && Number.isInteger(n) && n >= 1 && n <= 4 ? n : null; };
const exLevelName = v => (exLevel(v) ? EX_LEVELS[exLevel(v) - 1].name : 'Chưa gán');
// Mức tự tính của một danh sách mức: trung bình các câu đã gán (làm tròn lên .5); không có câu nào gán → null
function exAutoLevel(levels) {
  const l = (levels || []).map(exLevel).filter(v => v !== null);
  return l.length ? Math.min(4, Math.max(1, Math.floor(l.reduce((a, b) => a + b, 0) / l.length + 0.5))) : null;
}
// Mức hiển thị của đề: người ra đề chọn tay thì dùng, không thì tự tính từ các câu
const exExamLevel = (exam, levels) => exLevel(exam && exam.difficulty) || exAutoLevel(levels);
const exBlankQuestion = () => ({ question: '', options: ['', ''], correct: [], explanation: '', difficulty: null });

// Gọn lại một câu hỏi: cắt khoảng trắng, bỏ lựa chọn trống (đánh số lại đáp án đúng), bỏ chỉ số đúng thừa/trùng
function exNormalize(q) {
  const keep = [], map = new Map();
  (q.options || []).forEach((o, i) => { const t = String(o ?? '').trim(); if (t) { map.set(i, keep.length); keep.push(t); } });
  const correct = [...new Set((q.correct || []).map(i => map.get(i)).filter(i => i !== undefined))].sort((a, b) => a - b);
  return { question: String(q.question ?? '').trim(), options: keep, correct, explanation: String(q.explanation ?? '').trim(), difficulty: exLevel(q.difficulty) };
}
// Trả về '' nếu hợp lệ, ngược lại là câu báo lỗi tiếng Việt (đã chuẩn hoá bằng exNormalize). Khớp ràng buộc exam_q_ok của schema.
function exValidateQuestion(q) {
  if (!q.question) return 'chưa có nội dung câu hỏi';
  if (q.question.length > EX_MAX.q) return `câu hỏi quá dài (tối đa ${EX_MAX.q} ký tự)`;
  const n = q.options.length;
  if (n < 2 || n > 4) return 'cần 2–4 lựa chọn (không để trống)';
  if (new Set(q.options).size !== n) return 'các lựa chọn không được trùng nhau';
  if (q.options.some(o => o.length > EX_MAX.opt)) return `mỗi lựa chọn tối đa ${EX_MAX.opt} ký tự`;
  if (q.correct.length < 1) return 'chưa chọn đáp án đúng';
  if (q.correct.length > 2) return 'tối đa 2 đáp án đúng';
  if (q.correct.length >= n) return 'phải có ít nhất 1 lựa chọn sai';
  if (q.explanation.length > EX_MAX.expl) return `giải thích tối đa ${EX_MAX.expl} ký tự`;
  return '';
}
// Kiểm tra cả đề (chưa chuẩn hoá). Trả về { error, payload } — error '' thì payload dùng được cho save_exam.
function exValidate(ed) {
  const title = String(ed.title ?? '').trim();
  if (!title) return { error: 'Chưa đặt tên đề thi', at: -1 };
  if (title.length > EX_MAX.title) return { error: `Tên đề tối đa ${EX_MAX.title} ký tự`, at: -1 };
  if (String(ed.description ?? '').length > EX_MAX.desc) return { error: `Mô tả tối đa ${EX_MAX.desc} ký tự`, at: -1 };
  let lim = null;
  if (String(ed.time_limit_min ?? '').trim() !== '') {
    lim = Number(ed.time_limit_min);
    if (!Number.isInteger(lim) || lim < 1 || lim > EX_MAX.minutes) return { error: `Thời gian làm bài là số phút từ 1 đến ${EX_MAX.minutes} (để trống = không giới hạn)`, at: -1 };
  }
  if (!ed.questions.length) return { error: 'Đề cần ít nhất 1 câu hỏi', at: -1 };
  if (ed.questions.length > EX_MAX.questions) return { error: `Mỗi đề tối đa ${EX_MAX.questions} câu`, at: -1 };
  const qs = [];
  for (let i = 0; i < ed.questions.length; i++) {
    const q = exNormalize(ed.questions[i]), e = exValidateQuestion(q);
    if (e) return { error: `Câu ${i + 1}: ${e}`, at: i };
    qs.push(q);
  }
  const payload = { title, description: String(ed.description ?? '').trim(), time_limit_min: lim, show_count: !!ed.show_count, shuffle_questions: !!ed.shuffle_questions, shuffle_options: !!ed.shuffle_options, difficulty: exLevel(ed.difficulty), questions: qs };
  if (ed.id) payload.id = ed.id;
  return { error: '', at: -1, payload };
}
function exShuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Dựng bài làm từ đề: trộn câu / trộn lựa chọn nếu đề bật. Mỗi mục: { q, o: lựa chọn theo thứ tự hiển thị, c: chỉ số đúng (theo thứ tự hiển thị, đã sắp), e }
function exBuildRun(exam, questions, rnd = Math.random) {
  const qs = exam.shuffle_questions ? exShuffle(questions, rnd) : questions.slice();
  return qs.map(src => {
    const idx = src.options.map((_, i) => i), order = exam.shuffle_options ? exShuffle(idx, rnd) : idx;
    const correct = new Set(src.correct);
    return { q: src.question, o: order.map(i => src.options[i]), c: order.map((i, k) => (correct.has(i) ? k : -1)).filter(k => k >= 0), e: src.explanation || '', d: exLevel(src.difficulty) };
  });
}
// Số lựa chọn tối đa được tick: đề hiện "Chọn N" → đúng N; không hiện → tối đa 2 (không để lộ số đáp án đúng)
const exMaxPick = (item, showCount) => Math.min(showCount ? item.c.length : 2, item.o.length);
// Bật/tắt một lựa chọn. chosen giữ theo thứ tự bấm; vượt quá max thì bỏ lựa chọn bấm sớm nhất (max = 1 → đổi sang lựa chọn mới)
function exToggle(chosen, i, max) {
  if (chosen.includes(i)) return chosen.filter(x => x !== i);
  const next = [...chosen, i];
  while (next.length > max) next.shift();
  return next;
}
// Đúng khi chọn ĐỦ và CHỈ các đáp án đúng
function exGrade(item, chosen) {
  const a = [...chosen].sort((x, y) => x - y), c = item.c;
  return a.length === c.length && a.every((v, k) => v === c[k]);
}
const exScore = (items, answers) => items.reduce((n, it, i) => n + (exGrade(it, answers[i] || []) ? 1 : 0), 0);
const exDetail = (items, answers) => items.map((it, i) => ({ q: it.q, o: it.o, c: it.c, a: [...(answers[i] || [])].sort((x, y) => x - y), e: it.e, d: exLevel(it.d) }));
const exDetailOk = d => d.a.length === d.c.length && d.a.every((v, k) => v === d.c[k]);
function exFmtDur(sec) {
  sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, p = n => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}
const exPct = (score, total) => (total ? Math.round(score / total * 100) : 0);
// Thống kê theo mức từ chi tiết bài thi: [{ v (1–4 hoặc 0 = chưa gán), total, ok }] — chỉ các mức có câu; rỗng nếu không câu nào được gán mức
function exLevelStats(detail) {
  if (!detail.some(d => exLevel(d.d))) return [];
  const m = new Map();
  detail.forEach(d => { const v = exLevel(d.d) || 0, r = m.get(v) || { v, total: 0, ok: 0 }; r.total++; if (exDetailOk(d)) r.ok++; m.set(v, r); });
  return [...m.values()].sort((a, b) => (a.v || 9) - (b.v || 9));
}
// Lọc câu theo tập mức (set gồm 1–4 và/hoặc 0 = chưa gán)
const exFilterLevels = (questions, set) => questions.filter(q => set.has(exLevel(q.difficulty) || 0));
// Đếm số câu theo mức: { 0: n, 1: n, 2: n, 3: n, 4: n }
function exLevelCounts(questions) { const c = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }; questions.forEach(q => { c[exLevel(q.difficulty) || 0]++; }); return c; }
// Bốc ngẫu nhiên từ ngân hàng: counts = { 1: n, 2: n, 3: n, 4: n }. → { picked, short: { mức: số câu thiếu } }
function exDraw(bank, counts, rnd = Math.random) {
  const picked = [], short = {};
  for (const v of [1, 2, 3, 4]) {
    const want = Math.max(0, Math.floor(Number(counts[v]) || 0)), pool = bank.filter(q => exLevel(q.difficulty) === v);
    picked.push(...exShuffle(pool, rnd).slice(0, want));
    if (want > pool.length) short[v] = want - pool.length;
  }
  return { picked, short };
}
// Khoá nhận biết câu trùng (nội dung + tập lựa chọn, không phân biệt thứ tự lựa chọn)
const exQKey = q => String(q.question || '').trim() + '\u0001' + (q.options || []).map(o => String(o).trim()).sort().join('\u0001');
// Bản sao một câu (từ đề hoặc ngân hàng) để ghép vào đề / lưu vào ngân hàng — chỉ giữ trường nội dung
const exCopyQ = q => ({ question: q.question, options: [...q.options], correct: [...q.correct], explanation: q.explanation || '', difficulty: exLevel(q.difficulty), ...(q.tags ? { tags: exTagsOf(q) } : {}) });

// ── Nhãn (tag) của câu trong ngân hàng ──
const EX_TAG = { count: 10, len: 30 };
// "ngữ pháp, N3; kanji" → ['ngữ pháp', 'N3', 'kanji']: tách theo , ; 、 và xuống dòng; gọn khoảng trắng; bỏ rỗng; bỏ trùng (không phân biệt hoa thường, giữ cách viết đầu tiên)
function exParseTags(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(/[,;，、；\n]+/), seen = new Set(), out = [];
  list.forEach(t => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(), k = s.toLowerCase(); if (s && !seen.has(k)) { seen.add(k); out.push(s); } });
  return out;
}
// '' nếu hợp lệ, ngược lại là câu báo lỗi. Khớp ràng buộc exam_tags_ok của schema.
function exValidateTags(tags) {
  if (tags.length > EX_TAG.count) return `mỗi câu tối đa ${EX_TAG.count} nhãn`;
  const long = tags.find(t => t.length > EX_TAG.len);
  return long ? `nhãn “${long.slice(0, 12)}…” dài quá ${EX_TAG.len} ký tự` : '';
}
const exTagsOf = q => exParseTags((q && q.tags) || []);
const exHasTag = (q, tag) => !tag || exTagsOf(q).some(t => t.toLowerCase() === String(tag).toLowerCase());
const exFilterTag = (questions, tag) => questions.filter(q => exHasTag(q, tag));
// Các nhãn đang dùng trong ngân hàng: [{ tag, n }] — nhiều câu nhất trước, bằng nhau thì theo tên
function exAllTags(bank) {
  const m = new Map();
  bank.forEach(q => exTagsOf(q).forEach(t => { const k = t.toLowerCase(), r = m.get(k) || { tag: t, n: 0 }; r.n++; m.set(k, r); }));
  return [...m.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag, 'vi'));
}

// ═══ DỮ LIỆU ═══════════════════════════════════════════════════════════════
const EX = { loaded: false, loading: false, error: '', exams: [], qn: {}, qlv: {}, attempts: [], tab: 'exams', pendingSaved: 0, lv: '', bank: null, bankLoading: false, blv: '', btag: '', sel: new Set(), shares: {}, pub: {} };
const exMissing = e => !!e && (['42P01', 'PGRST205', 'PGRST202', '42883'].includes(e.code) || /schema cache|does not exist/i.test(e.message || ''));
const exErr = e => (exMissing(e) ? EX_NEED : (e && e.message) || String(e));

async function exFlushPending() {   // bài đã nộp nhưng chưa lưu được (mất mạng) — thử lưu lại
  const all = LS.get(EX_PENDING_KEY, []), mine = all.filter(x => x.uid === S.user?.id); if (!mine.length) return;
  const keep = all.filter(x => x.uid !== S.user?.id);
  for (const p of mine) {
    try { await mut(sb.from('exam_attempts').insert(p.row)); EX.pendingSaved++; }
    catch (e) { console.warn('exam pending', e); if (!/^23/.test(e.code || '')) keep.push(p); }   // lỗi ràng buộc (23xxx) = dữ liệu hỏng, bỏ; còn lại (mạng, thiếu schema) giữ lại thử sau
  }
  LS.set(EX_PENDING_KEY, keep);
}
async function exLoad() {
  if (EX.loading) return; EX.loading = true; EX.error = '';
  try {
    await exFlushPending();
    const [exams, qs, atts, shares, pubs] = await Promise.all([
      fetchAll('exams', q => q, 'id'),
      fetchAll('exam_questions', q => q, 'id', 'id,exam_id,difficulty'),
      fetchAll('exam_attempts', q => q, 'id', 'id,exam_id,exam_title,total,score,duration_sec,timed_out,created_at'),
      fetchAll('exam_shares', q => q, 'id', 'exam_id,token').catch(() => []),   // thiếu schema 22 thì chỉ mất tính năng chia sẻ
      fetchAll('community_exams', q => q.eq('created_by', S.user.id), 'id', 'id,source_exam,published').catch(() => []),   // thiếu schema 23 thì chỉ mất tính năng đăng lên cộng đồng
    ]);
    EX.pub = {}; pubs.forEach(r => { if (r.source_exam) EX.pub[r.source_exam] = { id: r.id, published: r.published }; });
    EX.shares = {}; shares.forEach(r => { EX.shares[r.exam_id] = r.token; });
    EX.exams = exams.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    EX.qn = {}; EX.qlv = {}; qs.forEach(q => { EX.qn[q.exam_id] = (EX.qn[q.exam_id] || 0) + 1; (EX.qlv[q.exam_id] = EX.qlv[q.exam_id] || []).push(q.difficulty); });
    EX.attempts = atts.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    EX.loaded = true;
  } catch (e) { console.error(e); EX.error = exErr(e); }
  finally { EX.loading = false; if (NAV.sub && NAV.sub.name === 'exam') softRender() || setTimeout(() => NAV.sub && NAV.sub.name === 'exam' && softRender(), 400); }
}
async function exQuestions(examId) {
  return must(sb.from('exam_questions').select('*').eq('exam_id', examId).order('position'));
}
const exLast = id => EX.attempts.find(a => a.exam_id === id);
const exDate = iso => { try { return new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const exLvBadge = v => (exLevel(v) ? `<span class="ex-lv lv${exLevel(v)}">${EX_LEVELS[exLevel(v) - 1].name}</span>` : '');
const exLimitText = m => (m ? `${m} phút` : 'không giới hạn giờ');

// ═══ DANH SÁCH ĐỀ + LỊCH SỬ ════════════════════════════════════════════════
ACT.examOpen = () => { EX.loaded = false; EX.error = ''; EX.tab = 'exams'; ACT.sub({ dataset: { name: 'exam' } }); };
function exResumeInfo() { const r = LS.get(EX_RUN_KEY, null); return r && r.uid === S.user?.id ? r : null; }

function viewExam() {
  if (!EX.loaded && !EX.loading && !EX.error) setTimeout(exLoad, 0);
  const topBtn = EX.tab === 'exams' ? '<button class="btn" data-act="exImportExams">Nhập file</button><button class="btn primary" data-act="exNew">+ Đề mới</button>' : EX.tab === 'bank' ? '<button class="btn" data-act="exImportBank">Nhập file</button><button class="btn primary" data-act="exBNew">+ Câu mới</button>' : '';
  const top = pageTop('Phòng thi thử', true, EX.loaded ? topBtn : '');
  if (EX.error) return `<div class="page">${top}<div class="card small">${esc(EX.error)}</div><div class="sp"></div><button class="btn block" data-act="exRetry">Thử lại</button></div>`;
  if (!EX.loaded) return `<div class="page">${top}<div class="empty"><div class="g jp">試</div><p>Đang tải…</p></div></div>`;
  const tabs = `<div class="chips"><button class="chip${EX.tab === 'exams' ? ' on' : ''}" data-act="exTab" data-tab="exams">Đề thi (${EX.exams.length})</button><button class="chip${EX.tab === 'bank' ? ' on' : ''}" data-act="exTab" data-tab="bank">Ngân hàng${EX.bank ? ` (${EX.bank.length})` : ''}</button><button class="chip${EX.tab === 'cx' ? ' on' : ''}" data-act="exTab" data-tab="cx">Cộng đồng${EXC.loaded ? ` (${EXC.list.filter(x => x.published).length})` : ''}</button><button class="chip${EX.tab === 'hist' ? ' on' : ''}" data-act="exTab" data-tab="hist">Lịch sử (${EX.attempts.length})</button></div>`;
  const run = exResumeInfo();
  const banner = run ? `<div class="card" style="margin-bottom:10px;border-color:var(--accent)"><div class="t"><b>Bài đang làm dở</b></div><div class="small mute">${esc(run.title)} · đã trả lời ${run.answers.filter(a => a.length).length}/${run.items.length} câu</div>
    <div class="row" style="margin-top:8px"><button class="btn primary grow" data-act="exResume">Tiếp tục</button><button class="btn danger" data-act="exDropRun">Bỏ bài này</button></div></div>` : '';
  let body;
  if (EX.tab === 'hist') {
    body = `<div class="list">${EX.attempts.map(a => `<button class="item" data-act="exAttempt" data-id="${a.id}"><span class="big" style="font-size:20px;min-width:64px">${a.score}/${a.total}</span>
      <span class="grow"><span class="t">${esc(a.exam_title)}</span><br><span class="s">${exPct(a.score, a.total)}% · ${exFmtDur(a.duration_sec)} · ${exDate(a.created_at)}${a.timed_out ? ' · hết giờ' : ''}</span></span><span class="mute">›</span></button>`).join('')
      || emptyBox('歴', 'Chưa có bài thi nào', 'Làm một đề để thấy kết quả ở đây.')}</div>`;
  } else if (EX.tab === 'bank') {
    body = exBankBody();
  } else if (EX.tab === 'cx') {
    body = exCxBody();
  } else {
    const lvOf = x => exExamLevel(x, EX.qlv[x.id]), shown = EX.exams.filter(x => EX.lv === '' || (EX.lv === '0' ? !lvOf(x) : lvOf(x) === Number(EX.lv)));
    const filt = EX.exams.length ? `<div class="chips" style="margin:10px 0 0">${[['', 'Mọi mức'], ...EX_LEVELS.map(l => [String(l.v), l.name]), ['0', 'Chưa có mức']].map(([v, t]) => `<button class="chip${EX.lv === v ? ' on' : ''}" data-act="exLv" data-v="${v}">${t}</button>`).join('')}</div>` : '';
    body = `${filt}<div class="list" style="margin-top:10px">${shown.map(x => { const n = EX.qn[x.id] || 0, l = exLast(x.id);
      return `<div class="item" style="align-items:flex-start;flex-wrap:wrap"><span class="grow" style="min-width:160px"><span class="t" style="white-space:normal">${esc(x.title)}</span> ${exLvBadge(lvOf(x))}<br>
        <span class="s">${n} câu · ${exLimitText(x.time_limit_min)}${EX.shares[x.id] ? ' · đang chia sẻ' : ''}${EX.pub[x.id] ? ' · đã đăng cộng đồng' : ''}${l ? ` · gần nhất ${l.score}/${l.total} (${exPct(l.score, l.total)}%)` : ''}</span>${x.description ? `<br><span class="s mute">${esc(x.description.length > 90 ? x.description.slice(0, 90) + '…' : x.description)}</span>` : ''}</span>
        <span class="row"><button class="btn primary" data-act="exStart" data-id="${x.id}"${n ? '' : ' disabled'}>Thi</button><button class="btn${EX.pub[x.id] ? ' ex-shared' : ''}" data-act="exPublish" data-id="${x.id}" aria-label="${EX.pub[x.id] ? 'Đề đã đăng lên cộng đồng — quản lý' : 'Đăng đề lên cộng đồng'}" title="${EX.pub[x.id] ? 'Đã đăng lên cộng đồng' : 'Đăng lên cộng đồng'}">🌐</button><button class="btn${EX.shares[x.id] ? ' ex-shared' : ''}" data-act="exShare" data-id="${x.id}" aria-label="${EX.shares[x.id] ? 'Đề đang được chia sẻ — quản lý link' : 'Chia sẻ đề'}" title="${EX.shares[x.id] ? 'Đang chia sẻ' : 'Chia sẻ'}">🔗</button><button class="btn" data-act="exEdit" data-id="${x.id}">Sửa</button><button class="btn danger" data-act="exDel" data-id="${x.id}" aria-label="Xóa đề">✕</button></span></div>`; }).join('')
      || emptyBox('試', EX.exams.length ? 'Không có đề nào ở mức này' : 'Chưa có đề thi nào', EX.exams.length ? 'Chọn “Mọi mức” để xem lại tất cả.' : 'Bấm “+ Đề mới” để soạn câu hỏi trắc nghiệm (2–4 lựa chọn, 1–2 đáp án đúng).')}</div>`;
  }
  return `<div class="page">${top}${banner}${tabs}${body}</div>`;
}
ACT.exRetry = () => { EX.error = ''; EX.loaded = false; render(); };
ACT.exTab = el => { EX.tab = el.dataset.tab; render(); };
ACT.exLv = el => { EX.lv = el.dataset.v; render(); };
ACT.exDel = async el => {
  const x = EX.exams.find(e => e.id === el.dataset.id); if (!x) return;
  if (!await confirmBox(`Xóa đề “${x.title}”? Lịch sử các lần thi vẫn được giữ.${EX.shares[x.id] ? ' Link chia sẻ của đề này cũng sẽ ngừng hoạt động.' : ''}${EX.pub[x.id] ? ' Bản đã đăng lên cộng đồng vẫn giữ nguyên (gỡ ở tab Cộng đồng).' : ''}`, 'Xóa', true)) return;
  if (await guard(() => mut(sb.from('exams').delete().eq('id', x.id)), 'Đã xóa đề') !== undefined) {
    EX.exams = EX.exams.filter(e => e.id !== x.id); delete EX.qn[x.id]; delete EX.shares[x.id]; delete EX.pub[x.id]; EX.attempts.forEach(a => { if (a.exam_id === x.id) a.exam_id = null; });
    const r = exResumeInfo(); if (r && r.exam_id === x.id) LS.set(EX_RUN_KEY, null);
    render();
  }
};

// ═══ SOẠN ĐỀ ════════════════════════════════════════════════════════════════
ACT.exNew = () => {
  if (EX.exams.length >= EX_MAX.exams) return toast(`Mỗi tài khoản tối đa ${EX_MAX.exams} đề`, true);
  exOpenEditor({ id: null, title: '', description: '', time_limit_min: '', show_count: true, shuffle_questions: false, shuffle_options: false, difficulty: null, questions: [exBlankQuestion()] });
};
ACT.exEdit = async el => {
  const x = EX.exams.find(e => e.id === el.dataset.id); if (!x) return;
  const qs = await guard(() => exQuestions(x.id)); if (qs === undefined) return;
  exOpenEditor({ id: x.id, title: x.title, description: x.description || '', time_limit_min: x.time_limit_min ?? '', show_count: x.show_count, shuffle_questions: x.shuffle_questions, shuffle_options: x.shuffle_options, difficulty: exLevel(x.difficulty),
    questions: qs.map(exCopyQ) });
};

// Trình soạn dùng cho 2 chế độ: đề thi (ed.bank = false) và câu trong ngân hàng (ed.bank = true; mỗi câu có thể mang bank_id khi sửa)
function exOpenEditor(ed) {
  let dirty = false, busy = false;
  const bankMode = !!ed.bank, fixedOne = bankMode && ed.questions.length === 1 && !!ed.questions[0].bank_id;   // sửa 1 câu có sẵn: không thêm/xóa/đổi chỗ
  const snap = () => JSON.stringify(ed), start = snap();
  const win = openFull('', { onClose: () => render() });
  const lvSel = (val, qi) => `<select class="input ex-lvsel" data-f="difficulty"${qi === undefined ? '' : ` data-qi="${qi}"`} aria-label="${qi === undefined ? 'Mức độ của đề' : `Mức độ câu ${qi + 1}`}">`
    + `<option value=""${val ? '' : ' selected'}>${qi === undefined ? 'Tự tính từ các câu' : 'Chưa gán mức'}</option>`
    + EX_LEVELS.map(l => `<option value="${l.v}"${exLevel(val) === l.v ? ' selected' : ''}>${l.name}</option>`).join('') + '</select>';
  const autoName = () => exLevelName(exAutoLevel(ed.questions.map(q => q.difficulty)));
  const tagField = (q, qi) => {
    const cur = exTagsOf(q), have = new Set(cur.map(t => t.toLowerCase())), sug = exAllTags(EX.bank || []).filter(t => !have.has(t.tag.toLowerCase())).slice(0, 10);
    return `<label class="field" style="margin:8px 0 0"><span class="small mute">Nhãn (cách nhau bằng dấu phẩy, tối đa ${EX_TAG.count} nhãn)</span><input class="input" data-f="tags" data-qi="${qi}" value="${esc(cur.join(', '))}" placeholder="vd. ngữ pháp, N3" aria-label="Nhãn của câu ${qi + 1}"></label>`
      + (sug.length ? `<div class="chips" style="margin:6px 0 0">${sug.map(t => `<button class="chip" data-ea="tagadd" data-qi="${qi}" data-tag="${esc(t.tag)}">+ ${esc(t.tag)}</button>`).join('')}</div>` : '');
  };
  const optRow = (q, qi, oi) => `<div class="row" style="margin-top:6px"><label class="ex-tick" title="Đáp án đúng"><input type="checkbox" data-ea="tick" data-qi="${qi}" data-oi="${oi}"${q.correct.includes(oi) ? ' checked' : ''} aria-label="Lựa chọn ${oi + 1} là đáp án đúng"><span>${'ABCD'[oi]}</span></label>
    <input class="grow input" data-f="opt" data-qi="${qi}" data-oi="${oi}" maxlength="${EX_MAX.opt}" value="${esc(q.options[oi])}" placeholder="Lựa chọn ${'ABCD'[oi]}" aria-label="Lựa chọn ${'ABCD'[oi]} của câu ${qi + 1}">
    ${q.options.length > 2 ? `<button class="iconbtn" data-ea="optdel" data-qi="${qi}" data-oi="${oi}" aria-label="Xóa lựa chọn">✕</button>` : ''}</div>`;
  const qCard = (q, qi) => `<div class="card ex-q" data-q="${qi}" style="margin-top:12px"><div class="row"><b class="grow">${bankMode ? 'Câu hỏi' : 'Câu'} ${fixedOne ? '' : qi + 1}</b>
      ${fixedOne ? '' : `<button class="iconbtn" data-ea="qup" data-qi="${qi}" aria-label="Chuyển lên"${qi ? '' : ' disabled'}>↑</button><button class="iconbtn" data-ea="qdown" data-qi="${qi}" aria-label="Chuyển xuống"${qi < ed.questions.length - 1 ? '' : ' disabled'}>↓</button>
      <button class="iconbtn" data-ea="qdup" data-qi="${qi}" aria-label="Nhân đôi câu"${ed.questions.length >= EX_MAX.questions ? ' disabled' : ''}>⧉</button><button class="iconbtn" data-ea="qdel" data-qi="${qi}" aria-label="Xóa câu">✕</button>`}</div>
    <div class="row" style="margin-top:8px"><span class="small mute">Mức độ</span>${lvSel(q.difficulty, qi)}</div>
    ${bankMode ? tagField(q, qi) : ''}
    <textarea class="input" data-f="question" data-qi="${qi}" rows="2" maxlength="${EX_MAX.q}" placeholder="Nội dung câu hỏi" aria-label="Nội dung câu ${qi + 1}" style="margin-top:8px;min-height:64px">${esc(q.question)}</textarea>
    <div class="small mute" style="margin-top:8px">Lựa chọn — tick ô vuông ở đầu dòng cho đáp án đúng (1–2 đáp án)</div>
    ${q.options.map((_, oi) => optRow(q, qi, oi)).join('')}
    ${q.options.length < 4 ? `<button class="btn ghost" data-ea="optadd" data-qi="${qi}" style="margin-top:6px">+ Thêm lựa chọn</button>` : ''}
    <textarea class="input" data-f="explanation" data-qi="${qi}" rows="2" maxlength="${EX_MAX.expl}" placeholder="Giải thích (không bắt buộc) — hiện sau khi nộp bài" aria-label="Giải thích câu ${qi + 1}" style="margin-top:8px"></textarea>
    ${bankMode ? '' : `<button class="btn ghost" data-ea="qbank" data-qi="${qi}" style="margin-top:6px">▤ Lưu câu này vào ngân hàng</button>`}</div>`;
  const paint = () => {
    const sc = win.el.scrollTop, n = ed.questions.length;
    win.set(`<div class="page"><div class="topbar"><button class="iconbtn" data-ea="close" aria-label="Đóng">✕</button><h1>${bankMode ? (fixedOne ? 'Sửa câu hỏi' : 'Thêm câu vào ngân hàng') : ed.id ? 'Sửa đề thi' : 'Đề thi mới'}</h1><button class="btn primary" data-ea="save">${bankMode ? 'Lưu' : 'Lưu đề'}</button></div>
      ${bankMode ? '' : `<label class="field"><span>Tên đề</span><input class="input" data-f="title" maxlength="${EX_MAX.title}" value="${esc(ed.title)}" placeholder="vd. JLPT N5 — Từ vựng bài 1"></label>
      <label class="field"><span>Mô tả (không bắt buộc)</span><textarea class="input" data-f="description" rows="2" maxlength="${EX_MAX.desc}"></textarea></label>
      <label class="field"><span>Thời gian làm bài (phút) — để trống nếu không giới hạn</span><input class="input" data-f="time_limit_min" type="number" inputmode="numeric" min="1" max="${EX_MAX.minutes}" value="${esc(String(ed.time_limit_min))}" placeholder="không giới hạn"></label>
      <label class="field"><span>Mức độ của đề</span>${lvSel(ed.difficulty)}<span class="small mute" id="ex-auto">Đang tự tính: ${autoName()}</span></label>
      <div class="card" style="padding:6px 14px">
        <label class="ex-sw"><input type="checkbox" data-f="show_count"${ed.show_count ? ' checked' : ''}><span>Hiện “Chọn 1” / “Chọn 2” khi làm bài</span></label>
        <label class="ex-sw"><input type="checkbox" data-f="shuffle_questions"${ed.shuffle_questions ? ' checked' : ''}><span>Trộn thứ tự câu hỏi mỗi lần thi</span></label>
        <label class="ex-sw"><input type="checkbox" data-f="shuffle_options"${ed.shuffle_options ? ' checked' : ''}><span>Trộn thứ tự lựa chọn mỗi lần thi</span></label></div>
      <div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn grow" data-ea="pick">+ Thêm từ ngân hàng</button><button class="btn grow" data-ea="draw">🎲 Bốc ngẫu nhiên theo mức</button></div>`}
      ${ed.questions.map(qCard).join('')}
      ${fixedOne ? '' : `<button class="btn block" data-ea="qadd" style="margin-top:14px"${n >= EX_MAX.questions ? ' disabled' : ''}>+ Thêm câu hỏi (${n}/${EX_MAX.questions})</button>`}
      ${bankMode ? '' : '<button class="btn ghost block" data-ea="allbank" style="margin-top:8px">▤ Lưu tất cả câu của đề vào ngân hàng</button>'}<div class="sp"></div></div>`);
    if (!bankMode) win.$('[data-f="description"]').value = ed.description;
    win.el.querySelectorAll('textarea[data-f="explanation"]').forEach(t => { t.value = ed.questions[+t.dataset.qi].explanation; });
    win.el.scrollTop = sc;
  };
  const mark = () => { dirty = snap() !== start; };
  const refreshAuto = () => { const a = win.$('#ex-auto'); if (a) a.textContent = `Đang tự tính: ${autoName()}`; };
  win.el.addEventListener('input', e => {
    const t = e.target, f = t.dataset.f; if (!f) return;
    if (f === 'difficulty') { const v = t.value === '' ? null : Number(t.value); if (t.dataset.qi !== undefined) ed.questions[+t.dataset.qi].difficulty = v; else ed.difficulty = v; refreshAuto(); }
    else if (f === 'tags') ed.questions[+t.dataset.qi].tags = exParseTags(t.value);
    else if (f === 'opt') ed.questions[+t.dataset.qi].options[+t.dataset.oi] = t.value;
    else if (f === 'question' || f === 'explanation') ed.questions[+t.dataset.qi][f] = t.value;
    else if (t.type === 'checkbox') ed[f] = t.checked;
    else ed[f] = t.value;
    mark();
  });
  win.el.addEventListener('change', e => {   // ô tick đáp án đúng
    const t = e.target; if (t.dataset.ea !== 'tick') return;
    const q = ed.questions[+t.dataset.qi], oi = +t.dataset.oi;
    if (t.checked) {
      if (q.correct.length >= 2) { t.checked = false; return toast('Mỗi câu tối đa 2 đáp án đúng', true); }
      if (q.correct.length + 1 >= q.options.length) { t.checked = false; return toast('Phải có ít nhất 1 lựa chọn sai', true); }
      q.correct = [...q.correct, oi].sort((a, b) => a - b);
    } else q.correct = q.correct.filter(i => i !== oi);
    mark();
  });
  const isBlankQ = q => !String(q.question).trim() && q.options.every(o => !String(o).trim());
  const addQuestions = list => {   // ghép câu (bản sao) vào đề; bỏ câu trống chưa nhập gì
    const qs = ed.questions.filter(q => !isBlankQ(q)), room = EX_MAX.questions - qs.length;
    if (list.length > room) { toast(`Đề chỉ nhận thêm ${room} câu (tối đa ${EX_MAX.questions})`, true); list = list.slice(0, Math.max(0, room)); }
    ed.questions = qs.concat(list.map(exCopyQ)); if (!ed.questions.length) ed.questions = [exBlankQuestion()];
    paint(); mark();
    if (list.length) toast(`Đã thêm ${list.length} câu vào đề`);
  };
  win.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-ea]'); if (!b || b.dataset.ea === 'tick') return;
    const a = b.dataset.ea, qi = +b.dataset.qi, oi = +b.dataset.oi, qs = ed.questions;
    if (a === 'close') { if (dirty && !await confirmBox('Đóng mà không lưu? Những thay đổi chưa lưu sẽ mất.', 'Đóng', true)) return; return win.close(); }
    if (a === 'save') return save();
    if (a === 'pick') return exPickFromBank(qs.filter(q => !isBlankQ(q)), addQuestions);
    if (a === 'draw') return exDrawSheet(EX_MAX.questions - qs.filter(q => !isBlankQ(q)).length, addQuestions, qs.filter(q => !isBlankQ(q)));
    if (a === 'qbank') return exSaveToBank([qs[qi]]);
    if (a === 'allbank') return exSaveToBank(qs);
    if (a === 'qadd') { if (qs.length >= EX_MAX.questions) return; qs.push(exBlankQuestion()); paint(); mark(); const c = win.el.querySelectorAll('.ex-q'); c[c.length - 1]?.scrollIntoView({ block: 'center' }); return; }
    if (a === 'qdel') { if (qs.length === 1) return toast(bankMode ? 'Cần ít nhất 1 câu' : 'Đề cần ít nhất 1 câu', true); qs.splice(qi, 1); }
    else if (a === 'qup' && qi > 0) [qs[qi - 1], qs[qi]] = [qs[qi], qs[qi - 1]];
    else if (a === 'qdown' && qi < qs.length - 1) [qs[qi + 1], qs[qi]] = [qs[qi], qs[qi + 1]];
    else if (a === 'qdup') { if (qs.length >= EX_MAX.questions) return; const c = JSON.parse(JSON.stringify(qs[qi])); delete c.bank_id; qs.splice(qi + 1, 0, c); }
    else if (a === 'optadd') { if (qs[qi].options.length < 4) qs[qi].options.push(''); }
    else if (a === 'tagadd') qs[qi].tags = exParseTags([...exTagsOf(qs[qi]), b.dataset.tag]);
    else if (a === 'optdel') {
      const q = qs[qi]; q.options.splice(oi, 1);
      q.correct = q.correct.filter(i => i !== oi).map(i => (i > oi ? i - 1 : i));
      while (q.correct.length >= q.options.length) q.correct.pop();
    } else return;
    paint(); mark();
  });
  const save = async () => {
    if (busy) return;
    if (bankMode) {
      busy = true; const btn = win.$('[data-ea="save"]'); if (btn) btn.disabled = true;
      const ok = await exBankSave(ed, i => win.el.querySelector(`.ex-q[data-q="${i}"]`)?.scrollIntoView({ block: 'center' }));
      busy = false; if (btn) btn.disabled = false;
      if (ok) { dirty = false; win.close(); }
      return;
    }
    const r = exValidate(ed);
    if (r.error) { toast(r.error, true); if (r.at >= 0) win.el.querySelector(`.ex-q[data-q="${r.at}"]`)?.scrollIntoView({ block: 'center' }); return; }
    if (!ed.id && EX.exams.length >= EX_MAX.exams) return toast(`Mỗi tài khoản tối đa ${EX_MAX.exams} đề`, true);
    busy = true; const btn = win.$('[data-ea="save"]'); if (btn) btn.disabled = true;
    const id = await guard(() => rpcOrThrow('save_exam', { p: r.payload }).catch(e => { throw new Error(exErr(e)); }), 'Đã lưu đề');
    busy = false; if (btn) btn.disabled = false;
    if (id === undefined) return;
    dirty = false; EX.loaded = false; win.close();
  };
  paint();
}

// ═══ LÀM BÀI ════════════════════════════════════════════════════════════════
// Hộp "Bắt đầu thi": x = đề (title, description, time_limit_min, show_count, …), qs = các câu; go(sub, title) được gọi khi bấm Bắt đầu
// (sub = các câu sẽ thi sau khi lọc mức; title có thêm tên mức nếu chỉ thi một phần). Dùng chung cho đề của mình và đề nhận qua link.
function exStartSheet(x, qs, go) {
  const cnt = exLevelCounts(qs), present = [1, 2, 3, 4, 0].filter(v => cnt[v] > 0), pick = new Set(present);
  const filterable = present.length > 1 && present.some(v => v > 0);   // chỉ hỏi chọn mức khi đề có từ 2 nhóm mức trở lên
  const body = () => {
    const n = exFilterLevels(qs, pick).length;
    return `<h2>${esc(x.title)} ${exLvBadge(exExamLevel(x, qs.map(q => q.difficulty)))}</h2>${x.description ? `<p class="mute small" style="white-space:pre-wrap">${esc(x.description)}</p>` : ''}
    ${filterable ? `<div class="small mute" style="margin:6px 0">Chỉ thi các câu thuộc mức:</div><div class="chips" style="margin:0 0 8px">${present.map(v => `<button class="chip${pick.has(v) ? ' on' : ''}" data-lv="${v}">${v ? EX_LEVELS[v - 1].name : 'Chưa gán'} (${cnt[v]})</button>`).join('')}</div>` : ''}
    <p>${n} câu · ${exLimitText(x.time_limit_min)}</p>
    <ul class="small mute" style="margin:0 0 12px;padding-left:18px"><li>Một câu có thể có 1 hoặc 2 đáp án đúng; phải chọn đủ và đúng mới được điểm.</li><li>Được quay lại sửa đáp án; đúng/sai chỉ hiện sau khi nộp bài.</li>${x.time_limit_min ? '<li>Hết giờ bài sẽ tự nộp.</li>' : ''}</ul>
    <div class="row"><button class="btn grow" data-close>Hủy</button><button class="btn primary grow" id="ex-go"${n ? '' : ' disabled'}>Bắt đầu</button></div>`;
  };
  const s = openSheet(body());
  const wire = () => {
    s.el.querySelectorAll('[data-lv]').forEach(c => { c.onclick = () => { const v = Number(c.dataset.lv); pick.has(v) ? pick.delete(v) : pick.add(v); s.sheet.innerHTML = '<div class="grab"></div>' + body(); wire(); }; });
    s.$('#ex-go').onclick = () => {
      const sub = exFilterLevels(qs, pick), partial = sub.length !== qs.length;
      const names = [...pick].sort((p, q) => (p || 9) - (q || 9)).map(v => (v ? EX_LEVELS[v - 1].name : 'Chưa gán')).join(' + ');
      s.close(); go(sub, (partial ? `${x.title} · ${names}` : x.title).slice(0, EX_MAX.title));
    };
  };
  wire();
}
ACT.exStart = async el => {
  const x = EX.exams.find(e => e.id === el.dataset.id); if (!x) return;
  if (exResumeInfo() && !await confirmBox('Đang có một bài làm dở. Bắt đầu đề mới sẽ bỏ bài đó.', 'Bắt đầu đề mới', true)) return;
  const qs = await guard(() => exQuestions(x.id)); if (qs === undefined) return;
  if (!qs.length) return toast('Đề này chưa có câu hỏi', true);
  exStartSheet(x, qs, (sub, title) => {
    const items = exBuildRun(x, sub), now = Date.now();
    const run = { uid: S.user.id, exam_id: x.id, title, limit_min: x.time_limit_min || null, show_count: !!x.show_count, items, answers: items.map(() => []), i: 0, started: now, deadline: x.time_limit_min ? now + x.time_limit_min * 60000 : null };
    LS.set(EX_RUN_KEY, run); setTimeout(() => exRun(run, () => ACT.exStart({ dataset: { id: x.id } })), 120);
  });
};
ACT.exResume = () => { const r = exResumeInfo(); if (r) exRun(r, r.random ? () => exRandomSheet() : null); };
ACT.exDropRun = async () => { if (await confirmBox('Bỏ bài đang làm dở? Các đáp án đã chọn sẽ mất.', 'Bỏ bài', true)) { LS.set(EX_RUN_KEY, null); render(); } };

// opts (dùng khi làm đề nhận qua link, không đăng nhập): { shared: true, onExit(), saveAttempt(row) } — không đụng tới bài đang làm dở / lịch sử của app
function exRun(run, againFn, opts = {}) {
  let timer = null, finished = false;
  const persist = () => { if (!opts.shared) LS.set(EX_RUN_KEY, run); };
  const win = openFull('', { onClose: () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); opts.shared ? opts.onExit && opts.onExit() : render(); } });
  const left = () => (run.deadline ? Math.max(0, Math.ceil((run.deadline - Date.now()) / 1000)) : null);
  const timeTxt = () => { const l = left(); return l === null ? '' : exFmtDur(l); };
  function tick() {
    const l = left(), t = win.$('#ex-time');
    if (t && l !== null) { t.textContent = exFmtDur(l); t.classList.toggle('low', l <= 60); }
    if (l === 0 && !finished) submit(true);
  }
  const paint = () => {
    const n = run.items.length, it = run.items[run.i], ans = run.answers[run.i], max = exMaxPick(it, run.show_count);
    const hint = run.show_count ? (it.c.length === 1 ? 'Chọn 1 đáp án' : `Chọn ${it.c.length} đáp án`) : '';
    const grid = run.items.map((_, k) => `<button class="ex-n${k === run.i ? ' cur' : ''}${run.answers[k].length ? ' done' : ''}" data-ea="goto" data-k="${k}" aria-label="Câu ${k + 1}${run.answers[k].length ? ' (đã trả lời)' : ''}">${k + 1}</button>`).join('');
    win.set(`<div class="page"><div class="studybar"><button class="iconbtn" data-ea="leave" aria-label="Tạm thoát (bài được giữ lại)">✕</button><div class="grow small mute">${esc(run.title)} · ${run.i + 1}/${n}</div>${run.deadline ? `<b id="ex-time" class="ex-time">${timeTxt()}</b>` : ''}</div>
      <div class="card" style="margin-top:14px"><div class="mute small">Câu ${run.i + 1}${hint ? ` · ${hint}` : ''} ${exLvBadge(it.d)}</div><div class="jp" style="font-size:20px;margin-top:6px;white-space:pre-wrap">${esc(it.q)}</div></div>
      <div style="display:grid;gap:8px;margin-top:12px" role="group" aria-label="Các lựa chọn">${it.o.map((o, k) => `<button class="btn block ex-opt${ans.includes(k) ? ' on' : ''}" data-ea="pick" data-k="${k}" role="${max === 1 ? 'radio' : 'checkbox'}" aria-checked="${ans.includes(k)}" style="text-align:left;white-space:normal;min-height:48px"><span class="ex-mk">${ans.includes(k) ? '✓' : ''}</span><span class="jp">${esc(o)}</span></button>`).join('')}</div>
      ${!run.show_count && ans.length >= max && max > 1 ? '<p class="small mute" style="margin:8px 2px 0">Tối đa 2 lựa chọn — chọn thêm sẽ thay lựa chọn cũ nhất.</p>' : ''}
      <div class="row" style="margin-top:14px"><button class="btn grow" data-ea="prev"${run.i ? '' : ' disabled'}>← Câu trước</button><button class="btn grow" data-ea="next"${run.i < n - 1 ? '' : ' disabled'}>Câu sau →</button></div>
      <div class="ex-grid" style="margin-top:14px">${grid}</div>
      <button class="btn primary block" data-ea="submit" style="margin-top:14px;min-height:48px">Nộp bài (${run.answers.filter(a => a.length).length}/${n} câu đã trả lời)</button><div class="sp"></div></div>`);
  };
  win.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-ea]'); if (!b || finished) return;
    const a = b.dataset.ea;
    if (a === 'pick') { const k = +b.dataset.k; run.answers[run.i] = exToggle(run.answers[run.i], k, exMaxPick(run.items[run.i], run.show_count)); persist(); paint(); }
    else if (a === 'prev' && run.i > 0) { run.i--; persist(); paint(); win.el.scrollTop = 0; }
    else if (a === 'next' && run.i < run.items.length - 1) { run.i++; persist(); paint(); win.el.scrollTop = 0; }
    else if (a === 'goto') { run.i = +b.dataset.k; persist(); paint(); win.el.scrollTop = 0; }
    else if (a === 'leave') {
      if (opts.shared) { if (await confirmBox('Thoát bài thi? Bài làm sẽ không được lưu.', 'Thoát', true)) win.close(); return; }
      toast('Đã giữ bài làm — vào Phòng thi thử để tiếp tục'); win.close();
    }
    else if (a === 'submit') {
      const blank = run.answers.filter(x => !x.length).length;
      if (!await confirmBox(blank ? `Còn ${blank} câu chưa trả lời. Nộp bài ngay?` : 'Nộp bài ngay?', 'Nộp bài')) return;
      if (!finished) submit(false);
    }
  });
  async function submit(timedOut) {
    if (finished) return; finished = true; clearInterval(timer);
    document.querySelectorAll('.scrim').forEach(s => s.querySelector('[data-close]')?.click());   // đóng hộp xác nhận đang mở (nếu hết giờ lúc đó)
    const total = run.items.length, score = exScore(run.items, run.answers);
    const dur = Math.min(86400, Math.max(0, Math.round((Date.now() - run.started) / 1000)));
    const lim = run.limit_min || null, shown = timedOut && lim ? Math.min(dur, lim * 60) : dur;
    const row = { exam_id: run.exam_id, exam_title: run.title, total, score, duration_sec: shown, limit_min: lim, timed_out: !!timedOut, detail: exDetail(run.items, run.answers) };
    let saved = true;
    if (opts.shared) { if (opts.saveAttempt) await Promise.resolve(opts.saveAttempt(row)).catch(() => { }); }   // đã đăng nhập thì thử ghi vào lịch sử, lỗi thì bỏ qua
    else {
      LS.set(EX_RUN_KEY, null);
      try { await mut(sb.from('exam_attempts').insert(row)); EX.loaded = false; }
      catch (err) {
        saved = false; console.error(err);
        LS.set(EX_PENDING_KEY, [...LS.get(EX_PENDING_KEY, []), { uid: S.user.id, row }]);
      }
    }
    const again = againFn || (opts.shared ? null : (run.exam_id && EX.exams.some(e => e.id === run.exam_id) ? () => ACT.exStart({ dataset: { id: run.exam_id } }) : null));
    exResult(win, row, saved, again ? () => { win.close(); again(); } : null);
  }
  paint(); tick(); timer = run.deadline ? setInterval(tick, 1000) : null;
  document.addEventListener('visibilitychange', tick);
}

// ═══ KẾT QUẢ / XEM LẠI ═════════════════════════════════════════════════════
function exReviewHtml(detail, onlyWrong) {
  const rows = detail.map((d, i) => ({ d, i, ok: exDetailOk(d) })).filter(r => !onlyWrong || !r.ok);
  if (!rows.length) return '<p class="mute" style="text-align:center">Không có câu sai nào 🎉</p>';
  return rows.map(({ d, i, ok }) => `<div class="card ex-rv ${ok ? 'ok' : 'bad'}" style="margin-top:10px"><div class="row"><b class="${ok ? 'ex-ok' : 'ex-no'}">${ok ? '✔ Đúng' : '✘ Sai'}</b><span class="mute small">Câu ${i + 1}</span>${exLvBadge(d.d)}</div>
    <div class="jp" style="margin:6px 0;white-space:pre-wrap">${esc(d.q)}</div>
    ${d.o.map((o, k) => { const right = d.c.includes(k), pick = d.a.includes(k);
      return `<div class="ex-rvo${right ? ' right' : ''}${pick && !right ? ' wrong' : ''}"><span class="ex-mk">${pick ? '●' : '○'}</span><span class="grow jp">${esc(o)}</span><span class="small">${right ? (pick ? '✔ đúng' : 'đáp án đúng') : pick ? '✘ bạn chọn' : ''}</span></div>`; }).join('')}
    ${!d.a.length ? '<div class="small mute">Bạn chưa trả lời câu này.</div>' : ''}
    ${d.e ? `<div class="small" style="margin-top:8px;white-space:pre-wrap"><span class="mute">Giải thích:</span> ${esc(d.e)}</div>` : ''}</div>`).join('');
}
function exSummaryHtml(r) {
  const pct = exPct(r.score, r.total);
  return `<div class="jp" style="font-size:38px;margin-top:6px">${pct >= 80 ? '素晴らしい' : pct >= 50 ? 'よくできました' : 'がんばって'}</div><div class="score" style="margin:14px 0 4px">${r.score}/${r.total}</div>
    <p class="mute" style="margin:0">${pct}% · ${exFmtDur(r.duration_sec)}${r.limit_min ? ` / ${r.limit_min} phút` : ''}${r.timed_out ? ' · hết giờ, bài đã tự nộp' : ''}</p>${exStatsHtml(r.detail)}`;
}
// Kết quả theo mức độ: "Dễ 4/5 · Khó 1/3" (chỉ hiện khi bài có câu được gán mức)
function exStatsHtml(detail) {
  const st = exLevelStats(detail); if (!st.length) return '';
  return `<div class="ex-stats">${st.map(r => `<span class="ex-st"><span class="ex-lv lv${r.v || 0}">${r.v ? EX_LEVELS[r.v - 1].name : 'Chưa gán'}</span> <b>${r.ok}/${r.total}</b> <span class="mute small">${exPct(r.ok, r.total)}%</span></span>`).join('')}</div>`;
}
function exResult(win, row, saved, again, opts = {}) {
  let only = false;
  const paint = () => win.set(`<div class="page">${opts.head || ''}<div class="result" style="text-align:center">${exSummaryHtml(row)}</div>
    ${saved ? '' : '<div class="card small" style="margin-top:12px;border-color:var(--bad)">Chưa lưu được kết quả lên máy chủ (có thể mất mạng). Bài đã được giữ trên máy này và sẽ tự lưu lại khi bạn mở Phòng thi thử lần sau.</div>'}
    <div class="chips" style="margin-top:14px"><button class="chip${only ? '' : ' on'}" data-ea="all">Tất cả (${row.total})</button><button class="chip${only ? ' on' : ''}" data-ea="wrong">Chỉ câu sai (${row.detail.filter(d => !exDetailOk(d)).length})</button></div>
    ${exReviewHtml(row.detail, only)}
    <div class="row" style="margin-top:14px"><button class="btn grow" data-close>Đóng</button>${again ? '<button class="btn primary grow" data-ea="again">Làm lại</button>' : ''}</div><div class="sp"></div></div>`);
  win.el.onclick = e => {
    const b = e.target.closest('[data-ea]'); if (!b) return;
    const a = b.dataset.ea;
    if (a === 'again') return again();
    if (a === 'all' || a === 'wrong') { only = a === 'wrong'; paint(); } else opts.onAct?.(a);
  };
  paint(); win.el.scrollTop = 0; FX.result && FX.result(win.el);
}
ACT.exAttempt = async el => {
  const a = EX.attempts.find(x => x.id === el.dataset.id); if (!a) return;
  const rows = await guard(() => must(sb.from('exam_attempts').select('*').eq('id', a.id))); if (rows === undefined) return;
  if (!rows[0]) { toast('Không tìm thấy bài thi này (có thể đã bị xóa)', true); EX.loaded = false; return render(); }
  const win = openFull('', { onClose: () => render() }), r = rows[0];
  exResult(win, r, true, null, {
    head: `<div class="topbar"><button class="iconbtn" data-close aria-label="Đóng">←</button><h1 style="font-size:16px">${esc(r.exam_title)}</h1><button class="btn danger" data-ea="delattempt">Xóa</button></div><p class="small mute" style="margin:0 2px">${exDate(r.created_at)}</p>`,
    onAct: async act => {
      if (act !== 'delattempt') return;
      if (!await confirmBox('Xóa bài thi này khỏi lịch sử?', 'Xóa', true)) return;
      if (await guard(() => mut(sb.from('exam_attempts').delete().eq('id', a.id)), 'Đã xóa bài thi') !== undefined) { EX.attempts = EX.attempts.filter(x => x.id !== a.id); win.close(); }
    },
  });
};
