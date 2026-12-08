/* fake-supabase.js — thay cho vendor/supabase.js trong test giao diện.
   Mô phỏng đủ phần của supabase-js mà app dùng: auth, from().select/insert/update/upsert/delete + eq/in/gte/order/range, rpc().
   Dữ liệu nằm trong window.__DB (test đọc/ghi trực tiếp để kiểm tra). Dữ liệu ban đầu: window.__SEED. */
(() => {
  const TABLES = ['cards', 'decks', 'deck_categories', 'deck_cards', 'radicals', 'radical_cards', 'user_decompositions', 'study_sessions', 'starter_decks', 'starter_cards', 'starter_suggestions', 'grammar_points', 'grammar_categories', 'conj_forms', 'conj_verbs', 'conj_cells', 'translations', 'vaults', 'card_groups', 'exams', 'exam_questions', 'exam_attempts', 'exam_bank', 'exam_shares', 'community_exams', 'community_exam_reports'];
  const seed = window.__SEED || {};
  const DB = window.__DB = { n: 0, calls: [], me: seed.me || { role: 'user', status: 'active' }, fail: null };
  for (const t of TABLES) DB[t] = JSON.parse(JSON.stringify(seed[t] || []));
  if (!seed.oldSchema && DB.decks) DB.decks.forEach(d => { if (!('vault_id' in d)) d.vault_id = null; });   // cột decks.vault_id (schema 14)
  if (seed.oldSchema) { delete DB.grammar_points; delete DB.grammar_categories; delete DB.conj_forms; delete DB.conj_verbs; delete DB.conj_cells; delete DB.translations; delete DB.vaults; delete DB.card_groups; }   // mô phỏng máy chủ chưa chạy schema v7
  const USER = { id: '11111111-1111-4111-8111-111111111111', email: seed.email || 'test@example.com' };
  const nowIso = () => new Date().toISOString();
  const bump = () => { DB.n++; };
  const KEYS = { deck_cards: ['deck_id', 'card_id'], radical_cards: ['radical_id', 'card_id'], user_decompositions: ['character'], conj_cells: ['verb_id', 'form_id'], cards: ['id'] };
  const keyOf = (t, r) => (KEYS[t] || ['id']).map(k => r[k]).join('|');
  const err = (message, code = 'XX000') => ({ data: null, error: { message, code } });
  const tagsOk = t => Array.isArray(t) && t.length <= 10 && t.every(x => typeof x === 'string' && x === x.trim() && x.length >= 1 && x.length <= 30) && new Set(t.map(x => x.toLowerCase())).size === t.length;   // exam_tags_ok

  class Q {
    constructor(table) { this.t = table; this.op = 'select'; this.filters = []; this.orders = []; this.rng = null; this.sel = false; this.opts = {}; }
    select(cols, opts = {}) { if (this.op === 'select') { this.cols = cols; this.opts = opts; } else this.sel = true; return this; }
    insert(rows) { this.op = 'insert'; this.rows = [].concat(rows); return this; }
    update(patch) { this.op = 'update'; this.patch = patch; return this; }
    upsert(rows, o = {}) { this.op = 'upsert'; this.rows = [].concat(rows); this.o = o; return this; }
    delete() { this.op = 'delete'; return this; }
    eq(c, v) { this.filters.push(r => r[c] === v); return this; }
    is(c, v) { this.filters.push(r => (r[c] ?? null) === v); return this; }
    or(expr) {   // chỉ hỗ trợ dạng "cot.ilike.%tu%,cot2.ilike.%tu%" (đủ cho tìm đề cộng đồng); từ khóa đã được làm sạch nên không chứa dấu phẩy
      const parts = String(expr).split(',').map(p => { const m = /^([a-z_]+)\.ilike\.(.*)$/.exec(p); if (!m) throw new Error('fake or(): không hỗ trợ ' + p); return [m[1], m[2].replace(/^%|%$/g, '').toLowerCase()]; });
      this.filters.push(r => parts.some(([c, t]) => String(r[c] ?? '').toLowerCase().includes(t))); return this;
    }
    in(c, vs) { this.filters.push(r => vs.includes(r[c])); return this; }
    gte(c, v) { this.filters.push(r => r[c] >= v); return this; }
    order(c, o = {}) { this.orders.push([c, o.ascending !== false]); return this; }
    range(a, b) { this.rng = [a, b]; return this; }
    then(res, rej) { return Promise.resolve().then(() => this.run()).then(res, rej); }
    run() {
      if (DB.fail && DB.fail.table === this.t && DB.fail.op === this.op) return DB.fail.result;
      DB.calls.push([this.op, this.t]);
      if (this.denied) return err('permission denied for table ' + this.t, '42501');   // chưa đăng nhập: không đọc/ghi được bảng nào (như RLS)
      const tab = DB[this.t]; if (!tab) return err('relation "' + this.t + '" does not exist', '42P01');
      const match = r => this.filters.every(f => f(r));
      if ((this.t === 'community_exams' || this.t === 'community_exam_reports') && this.op !== 'select') return err('permission denied for table ' + this.t, '42501');   // ghi chỉ qua hàm (schema 23)
      if (this.op === 'select') {
        let rows = tab.filter(match);
        if (this.t === 'community_exams') rows = rows.filter(r => r.published || r.created_by === USER.id || DB.me.role === 'admin');   // RLS: đề bị ẩn chỉ chủ đề và admin thấy
        if (this.t === 'community_exam_reports' && DB.me.role !== 'admin') rows = [];
        if (this.opts.head) return { data: null, error: null, count: rows.length };
        for (const [c, asc] of [...this.orders].reverse()) rows = [...rows].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
        if (this.rng) rows = rows.slice(this.rng[0], this.rng[1] + 1);
        return { data: JSON.parse(JSON.stringify(rows)), error: null, count: rows.length };
      }
      if (this.op === 'insert' || this.op === 'upsert') {
        const out = [];
        for (const raw of this.rows) {
          const row = { deleted_at: null, version: 1, created_at: nowIso(), updated_at: nowIso(), user_id: USER.id, ...raw };
          if (this.t === 'cards') Object.assign(row, { srs_interval: 1, srs_ease: 2.5, srs_due_date: null, status: 'new', is_favorite: false, ...raw });
          if (this.t === 'translations') row.glossary = row.glossary ?? null;   // cột có từ schema v12
          if ((this.t === 'cards' || this.t.startsWith('exam')) && !row.id) row.id = crypto.randomUUID();
          if (this.t === 'exam_bank') { row.tags = row.tags ?? []; if (!tagsOk(row.tags)) return err('new row for relation "exam_bank" violates check constraint "exam_bank_tags"', '23514'); }
          if (this.t === 'vaults' && this.op === 'insert' && tab.some(r => String(r.name).trim().toLowerCase() === String(row.name).trim().toLowerCase())) return err('duplicate key value violates unique constraint "vaults_user_name"', '23505');
          const k = keyOf(this.t, row), i = tab.findIndex(r => keyOf(this.t, r) === k);
          if (i >= 0) {
            if (this.op === 'insert') return err('duplicate key value violates unique constraint', '23505');
            if (this.o && this.o.ignoreDuplicates) continue;
            tab[i] = { ...tab[i], ...raw, version: (tab[i].version || 1) + 1, updated_at: nowIso() }; out.push(tab[i]);
          } else {
            if (this.t === 'cards' && tab.some(r => !r.deleted_at && r.character === row.character && r.type === row.type && r.id !== row.id) && false) return err('duplicate', '23505');
            tab.push(row); out.push(row);
          }
        }
        bump(); return { data: this.sel || this.op === 'upsert' ? JSON.parse(JSON.stringify(out)) : null, error: null };
      }
      if (this.op === 'update') {
        if (this.t === 'exam_bank' && this.patch && 'tags' in this.patch && !tagsOk(this.patch.tags)) return err('new row for relation "exam_bank" violates check constraint "exam_bank_tags"', '23514');
        const hit = tab.filter(match); hit.forEach(r => { Object.assign(r, this.patch, { version: (r.version || 1) + 1, updated_at: nowIso() }); });
        if (hit.length) bump(); return { data: this.sel ? JSON.parse(JSON.stringify(hit)) : null, error: null };
      }
      if (this.op === 'delete') {
        const gone = tab.filter(match), keep = tab.filter(r => !match(r)); if (keep.length !== tab.length) bump(); DB[this.t] = keep;
        if (this.t === 'vaults' && DB.cards) DB.cards.forEach(c => { if (gone.some(g => g.id === c.vault_id)) c.vault_id = null; });
        if (this.t === 'vaults' && DB.decks) DB.decks.forEach(c => { if (gone.some(g => g.id === c.vault_id)) c.vault_id = null; });   // on delete set null
        if (this.t === 'exams') {   // schema 20: câu hỏi xóa theo đề (cascade), lịch sử giữ lại (set null)
          DB.exam_questions = DB.exam_questions.filter(q => !gone.some(g => g.id === q.exam_id));
          DB.exam_shares = DB.exam_shares.filter(q => !gone.some(g => g.id === q.exam_id));
          DB.exam_attempts.forEach(a => { if (gone.some(g => g.id === a.exam_id)) a.exam_id = null; });
        }
        const cascade = { conj_forms: ['conj_cells', 'form_id'], conj_verbs: ['conj_cells', 'verb_id'] }[this.t];   // on delete cascade như schema.sql
        if (cascade && DB[cascade[0]]) DB[cascade[0]] = DB[cascade[0]].filter(r => !gone.some(g => g.id === r[cascade[1]]));
        return { data: null, error: null };
      }
      return err('unsupported ' + this.op);
    }
  }

  // log_study: cập nhật SRS + ghi study_sessions giống hàm SQL (cùng công thức làm tròn .5 về chẵn)
  const half = x => { const f = Math.floor(x), d = x - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1); };
  function logStudy(a) {
    const c = DB.cards.find(r => r.id === a.p_card); if (!c) return err('card not found', 'P0002');
    if (DB.me.status === 'blocked') return err('Tài khoản đang bị khóa', '42501');
    if (DB.study_sessions.some(s => s.id === a.p_id)) return { data: c, error: null };
    const ok = a.p_result === 'correct', iv = c.srs_interval || 1, ez = c.srs_ease || 2.5;
    const ne = ok ? Math.min(ez + 0.1, 2.8) : Math.max(ez - 0.2, 1.3), ni = ok ? Math.min(Math.max(iv + 1, half(iv * ne)), 90) : 1;
    const d = new Date(a.p_today + 'T00:00:00'); d.setDate(d.getDate() + ni);
    const due = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    Object.assign(c, { srs_interval: ni, srs_ease: Math.round(ne * 10) / 10, srs_due_date: due, study_count: ok ? (c.study_count || 0) + 1 : Math.max(0, (c.study_count || 0) - 1), version: c.version + 1 });
    c.status = c.study_count <= 0 ? 'new' : c.study_count < 20 ? 'learning' : 'known';
    DB.study_sessions.push({ id: a.p_id, card_id: c.id, result: a.p_result, studied_at: a.p_at, user_id: USER.id }); bump();
    return { data: JSON.parse(JSON.stringify(c)), error: null };
  }
  const session = () => ({ access_token: 'fake', refresh_token: 'fake', expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER });
  const RPC = {
    jp_schema_version: () => ({ data: seed.oldSchema ? 6 : 14, error: null }),
    jp_sync_sig: () => ({ data: 'sig-' + DB.n, error: null }),
    jp_me: () => ({ data: [DB.me], error: null }),
    log_study: logStudy,
    // Phòng thi thử (schema 20): lưu đề + câu hỏi trong một lần, kiểm tra như hàm SQL save_exam
    save_exam: a => {
      const p = a.p || {}, t = String(p.title || '').trim(), qs = p.questions || [];
      if (!t) return err('Chưa đặt tên đề thi'); if (!qs.length) return err('Đề cần ít nhất 1 câu hỏi');
      for (let i = 0; i < qs.length; i++) {
        const q = qs[i], o = q.options || [], c = q.correct || [];
        if (!String(q.question || '').trim() || o.length < 2 || o.length > 4 || new Set(o.map(x => String(x).trim())).size !== o.length || o.some(x => !String(x).trim())
          || (q.difficulty != null && ![1, 2, 3, 4].includes(q.difficulty)) || c.length < 1 || c.length > 2 || c.length >= o.length || c.some(x => x < 0 || x >= o.length) || new Set(c).size !== c.length) return err('Câu ' + (i + 1) + ': cần 2–4 lựa chọn khác nhau, 1–2 đáp án đúng');
      }
      let ex = p.id ? DB.exams.find(x => x.id === p.id) : null;
      if (p.id && !ex) return err('Không tìm thấy đề thi');
      if (p.difficulty != null && ![1, 2, 3, 4].includes(p.difficulty)) return err('Mức độ của đề phải từ 1 (dễ) đến 4 (rất khó)');
      const f = { difficulty: p.difficulty ?? null, title: t, description: p.description || '', time_limit_min: p.time_limit_min ?? null, show_count: p.show_count !== false, shuffle_questions: !!p.shuffle_questions, shuffle_options: !!p.shuffle_options, updated_at: nowIso() };
      if (ex) Object.assign(ex, f); else { if (DB.exams.length >= 50) return err('Mỗi tài khoản tối đa 50 đề thi'); ex = { id: crypto.randomUUID(), user_id: USER.id, created_at: nowIso(), ...f }; DB.exams.push(ex); }
      DB.exam_questions = DB.exam_questions.filter(q => q.exam_id !== ex.id);
      qs.forEach((q, i) => DB.exam_questions.push({ id: crypto.randomUUID(), exam_id: ex.id, user_id: USER.id, position: i + 1, question: q.question, options: q.options, correct: q.correct, explanation: q.explanation || '', difficulty: q.difficulty ?? null }));
      bump(); return { data: ex.id, error: null };
    },
    // Chia sẻ đề (schema 22): link công khai, người lạ chỉ gọi được get_shared_exam
    share_exam: a => {
      if (!DB.isIn()) return err('Chưa đăng nhập'); const ex = DB.exams.find(x => x.id === a.p_exam && x.user_id === USER.id); if (!ex) return err('Không tìm thấy đề thi');
      let sh = DB.exam_shares.find(x => x.exam_id === ex.id);
      if (!sh) { sh = { id: crypto.randomUUID(), user_id: USER.id, exam_id: ex.id, token: Array.from({ length: 24 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join(''), created_at: nowIso() }; DB.exam_shares.push(sh); bump(); }
      return { data: sh.token, error: null };
    },
    get_shared_exam: a => {
      const sh = /^[0-9a-f]{24}$/.test(a.p_token || '') ? DB.exam_shares.find(x => x.token === a.p_token) : null; if (!sh) return { data: null, error: null };
      const ex = DB.exams.find(x => x.id === sh.exam_id); if (!ex) return { data: null, error: null };
      const qs = DB.exam_questions.filter(q => q.exam_id === ex.id).sort((x, y) => x.position - y.position).map(q => ({ question: q.question, options: q.options, correct: q.correct, explanation: q.explanation, difficulty: q.difficulty ?? null }));
      return { data: JSON.parse(JSON.stringify({ title: ex.title, description: ex.description, time_limit_min: ex.time_limit_min, show_count: ex.show_count, shuffle_questions: ex.shuffle_questions, shuffle_options: ex.shuffle_options, difficulty: ex.difficulty ?? null, questions: qs })), error: null };
    },
    import_shared_exam: a => { if (!DB.isIn()) return err('Chưa đăng nhập'); const r = RPC.get_shared_exam(a); if (!r.data) return err('Link chia sẻ không tồn tại hoặc đã bị thu hồi'); return RPC.save_exam({ p: r.data }); },
    // Đăng đề lên cộng đồng (schema 23)
    publish_community_exam: a => {
      if (!DB.isIn()) return err('Chưa đăng nhập'); const ex = DB.exams.find(x => x.id === a.p_exam && x.user_id === USER.id); if (!ex) return err('Không tìm thấy đề thi của bạn');
      const qs = DB.exam_questions.filter(q => q.exam_id === ex.id).sort((x, y) => x.position - y.position); if (!qs.length) return err('Đề chưa có câu hỏi nào để đăng');
      let cx = DB.community_exams.find(x => x.created_by === USER.id && x.source_exam === ex.id);
      if (!cx && DB.community_exams.filter(x => x.created_by === USER.id).length >= 30) return err('Mỗi người đăng tối đa 30 đề — hãy gỡ bớt đề cũ');
      const lvs = qs.map(q => q.difficulty).filter(Boolean), lv = ex.difficulty ?? (lvs.length ? Math.min(4, Math.max(1, Math.floor(lvs.reduce((p, c) => p + c, 0) / lvs.length + 0.5))) : null);
      const f = { title: ex.title, description: ex.description || '', time_limit_min: ex.time_limit_min, show_count: ex.show_count, shuffle_questions: ex.shuffle_questions, shuffle_options: ex.shuffle_options, difficulty: lv,
        owner_name: String(a.p_display_name || '').trim().slice(0, 40) || USER.email.split('@')[0], n_questions: qs.length, updated_at: nowIso(),
        questions: qs.map(q => ({ question: q.question, options: q.options, correct: q.correct, explanation: q.explanation, difficulty: q.difficulty ?? null })) };
      if (cx) Object.assign(cx, f); else { cx = { id: crypto.randomUUID(), created_by: USER.id, source_exam: ex.id, published: true, created_at: nowIso(), ...f }; DB.community_exams.push(cx); }
      bump(); return { data: cx.id, error: null };
    },
    unpublish_community_exam: a => {
      const i = DB.community_exams.findIndex(x => x.id === a.p_id && (x.created_by === USER.id || DB.me.role === 'admin')); if (i < 0) return err('Không tìm thấy đề hoặc bạn không có quyền gỡ');
      DB.community_exams.splice(i, 1); bump(); return { data: null, error: null };
    },
    report_community_exam: a => {
      const x = DB.community_exams.find(e => e.id === a.p_id && e.published && e.created_by !== USER.id); if (!x) return err('Không báo cáo được đề này');
      if (!String(a.p_reason || '').trim()) return err('Hãy nhập lý do báo cáo');
      const r = DB.community_exam_reports.find(e => e.exam_id === x.id && e.reporter === USER.id); if (r) r.reason = a.p_reason; else DB.community_exam_reports.push({ exam_id: x.id, reporter: USER.id, reason: a.p_reason });
      if (DB.community_exam_reports.filter(e => e.exam_id === x.id).length >= 3) x.published = false; bump(); return { data: null, error: null };
    },
    admin_set_community_exam: a => {
      if (DB.me.role !== 'admin') return err('Không có quyền quản trị'); const x = DB.community_exams.find(e => e.id === a.p_id); if (x) x.published = !!a.p_published;
      if (a.p_published) DB.community_exam_reports = DB.community_exam_reports.filter(e => e.exam_id !== a.p_id); bump(); return { data: null, error: null };
    },
    admin_community_exam_reports: () => {
      if (DB.me.role !== 'admin') return err('Không có quyền quản trị'); const m = {};
      DB.community_exam_reports.forEach(r => { (m[r.exam_id] = m[r.exam_id] || { exam_id: r.exam_id, n: 0, reasons: [] }).n++; m[r.exam_id].reasons.push(r.reason); });
      return { data: Object.values(m), error: null };
    },
    // Chế độ cộng đồng (schema 17) — mô phỏng đơn giản hành vi của các hàm máy chủ
    starter_counts: () => { const n = {}; DB.starter_cards.forEach(c => { n[c.deck_id] = (n[c.deck_id] || 0) + 1; }); return { data: Object.entries(n).map(([deck_id, c]) => ({ deck_id, n: c })), error: null }; },
    publish_community_deck: a => {
      const d = DB.decks.find(x => x.id === a.p_deck && !x.deleted_at); if (!d) return err('Không tìm thấy bộ thẻ của bạn');
      const ids = DB.deck_cards.filter(x => x.deck_id === d.id && !x.deleted_at).map(x => x.card_id);
      const cs = DB.cards.filter(c => ids.includes(c.id) && !c.deleted_at && !c.vault_id); if (!cs.length) return err('Bộ thẻ chưa có thẻ nào để đăng');
      let sd = DB.starter_decks.find(x => x.kind === 'community' && x.created_by === USER.id && x.source_deck === d.id);
      if (sd) { DB.starter_cards = DB.starter_cards.filter(c => c.deck_id !== sd.id); Object.assign(sd, { name: a.p_title || d.name, description: a.p_description, owner_name: a.p_display_name || 'test', level: a.p_level }); }
      else { sd = { id: 'sd-' + (DB.starter_decks.length + 1), name: a.p_title || d.name, description: a.p_description, icon: d.icon, color: d.color, level: a.p_level, kind: 'community', owner_name: a.p_display_name || 'test', source_deck: d.id, created_by: USER.id, published: true, created_at: nowIso() }; DB.starter_decks.push(sd); }
      const cat = DB.deck_categories.find(x => x.id === d.category_id); sd.category_name = cat ? cat.name : null; sd.category_icon = cat ? cat.icon : null;
      cs.forEach((c, i) => DB.starter_cards.push({ id: 'sc-' + sd.id + '-' + i, deck_id: sd.id, type: c.type, character: c.character, meaning_vi: c.meaning_vi, sort_order: i }));
      bump(); return { data: sd.id, error: null };
    },
    publish_community_category: a => {
      const ds = DB.decks.filter(d => d.category_id === a.p_category && !d.deleted_at && DB.deck_cards.some(x => x.deck_id === d.id && !x.deleted_at));
      if (!ds.length) return err('Danh mục chưa có bộ thẻ nào có thẻ để đăng');
      ds.forEach(d => RPC.publish_community_deck({ p_deck: d.id, p_display_name: a.p_display_name, p_level: a.p_level })); return { data: ds.length, error: null };
    },
    import_starter_category: a => {
      const sds = DB.starter_decks.filter(x => x.kind === 'community' && x.published && x.created_by === a.p_owner && x.category_name === a.p_category);
      if (!sds.length) return err('Không tìm thấy danh mục này'); let added = 0, linked = 0;
      sds.forEach(x => { const r = RPC.import_starter_deck({ p_starter: x.id }).data; added += r.added; linked += r.linked; }); return { data: { decks: sds.length, added, linked }, error: null };
    },
    suggest_starter_card: a => {
      const sd = DB.starter_decks.find(x => x.id === a.p_starter && x.kind === 'community' && x.published); if (!sd) return err('Không tìm thấy bộ cộng đồng này');
      if (sd.created_by === USER.id) return err('Đây là bộ của bạn — hãy sửa trực tiếp rồi đăng lại');
      const c = a.p_card || {}; if (!c.character || !c.meaning_vi) return err('Nghĩa tiếng Việt bắt buộc');
      if (!a.p_target_type && DB.starter_cards.some(x => x.deck_id === sd.id && x.type === c.type && x.character === c.character)) return err('Thẻ này đã có trong bộ — hãy đề xuất sửa thẻ đó');
      const row = { id: 'sg-' + (DB.starter_suggestions.length + 1), starter_id: sd.id, author: USER.id, author_name: a.p_display_name || 'test', kind: a.p_target_type ? 'edit' : 'add', target_type: a.p_target_type || null, target_character: a.p_target_character || null, ...c, note: a.p_note, status: 'pending', created_at: nowIso() };
      for (const k of Object.keys(row)) if (row[k] === '') row[k] = null;
      DB.starter_suggestions.push(row); return { data: row.id, error: null };
    },
    withdraw_suggestion: a => { const r = DB.starter_suggestions.find(x => x.id === a.p_id && x.author === USER.id && x.status === 'pending'); if (!r) return err('Không có đề xuất đang chờ để rút'); r.status = 'withdrawn'; return { data: null, error: null }; },
    decide_suggestion: a => {
      const r = DB.starter_suggestions.find(x => x.id === a.p_id && x.status === 'pending'); if (!r) return err('Đề xuất không còn chờ duyệt');
      const sd = DB.starter_decks.find(x => x.id === r.starter_id); if (!sd || sd.created_by !== USER.id) return err('Chỉ chủ bộ mới duyệt được đề xuất');
      if (!a.p_accept) { r.status = 'rejected'; return { data: { status: 'rejected', local: false }, error: null }; }
      const F = ['type', 'character', 'reading_on', 'reading_kun', 'reading_kana', 'reading_hanviet', 'romaji', 'meaning_vi', 'meaning_en', 'example_jp', 'example_vi', 'stroke_count', 'jlpt_level', 'pos'];
      let local = false;
      if (r.kind === 'add') {
        DB.starter_cards.push({ id: 'sc-n' + DB.starter_cards.length, deck_id: sd.id, sort_order: 999, ...Object.fromEntries(F.map(k => [k, r[k]])) });
        if (sd.source_deck) { let c = DB.cards.find(x => x.type === r.type && x.character === r.character && !x.deleted_at);
          if (!c) { c = { id: 'oc-' + (DB.cards.length + 1), user_id: USER.id, version: 1, study_count: 0, status: 'new', srs_interval: 1, srs_ease: 2.5, created_at: nowIso(), updated_at: nowIso(), deleted_at: null, vault_id: null, ...Object.fromEntries(F.map(k => [k, r[k]])) }; DB.cards.push(c); }
          DB.deck_cards.push({ id: 'odc-' + DB.deck_cards.length, user_id: USER.id, deck_id: sd.source_deck, card_id: c.id, added_at: nowIso(), updated_at: nowIso(), deleted_at: null }); local = true; }
      } else {
        const oc = DB.starter_cards.find(x => x.deck_id === sd.id && x.type === r.target_type && x.character === r.target_character); if (!oc) return err('Thẻ gốc không còn trong bộ');
        const lc = DB.cards.find(x => x.type === oc.type && x.character === oc.character && !x.deleted_at);
        F.forEach(k => { oc[k] = r[k]; }); if (lc) { F.forEach(k => { lc[k] = r[k]; }); lc.version++; lc.updated_at = nowIso(); local = true; }
      }
      r.status = 'accepted'; bump(); return { data: { status: 'accepted', local }, error: null };
    },
    publish_community_cards: a => {
      const cs = DB.cards.filter(c => (a.p_cards || []).includes(c.id) && !c.deleted_at && !c.vault_id); if (!cs.length) return err('Chưa chọn thẻ nào đăng được');
      const sd = { id: 'sd-c' + (DB.starter_decks.length + 1), name: a.p_title, description: a.p_description, icon: '🗂', color: '#4A90D9', level: a.p_level, kind: 'community', owner_name: a.p_display_name || 'test', source_deck: null, created_by: USER.id, published: true, created_at: nowIso() };
      DB.starter_decks.push(sd); cs.forEach((c, i) => DB.starter_cards.push({ id: 'sc-' + sd.id + '-' + i, deck_id: sd.id, type: c.type, character: c.character, meaning_vi: c.meaning_vi, sort_order: i })); bump(); return { data: sd.id, error: null };
    },
    unpublish_community_deck: a => { const sd = DB.starter_decks.find(x => x.id === a.p_id && x.kind === 'community' && x.created_by === USER.id); if (!sd) return err('Không tìm thấy bộ thẻ hoặc bạn không có quyền gỡ'); DB.starter_decks = DB.starter_decks.filter(x => x !== sd); DB.starter_cards = DB.starter_cards.filter(c => c.deck_id !== sd.id); return { data: null, error: null }; },
    report_starter: a => { const sd = DB.starter_decks.find(x => x.id === a.p_id && x.kind === 'community'); if (!sd || sd.created_by === USER.id) return err('Không báo cáo được bộ thẻ này'); (DB.reports = DB.reports || []).push({ id: a.p_id, reason: a.p_reason }); return { data: null, error: null }; },
    import_starter_deck: a => {
      const sd = DB.starter_decks.find(x => x.id === a.p_starter && x.published); if (!sd) return err('Không tìm thấy bộ thẻ mẫu');
      const did = 'imp-' + (DB.decks.length + 1); let added = 0, linked = 0;
      let cat = sd.category_name ? DB.deck_categories.find(x => x.name === sd.category_name && !x.deleted_at) : null;
      if (sd.category_name && !cat) { cat = { id: 'cat-' + (DB.deck_categories.length + 1), user_id: USER.id, name: sd.category_name, icon: sd.category_icon || '🗂️', sort_order: DB.deck_categories.length, created_at: nowIso(), updated_at: nowIso(), deleted_at: null, version: 1 }; DB.deck_categories.push(cat); }
      DB.decks.push({ id: did, user_id: USER.id, name: sd.name, description: sd.description, icon: sd.icon, color: sd.color, category_id: cat ? cat.id : null, vault_id: null, created_at: nowIso(), updated_at: nowIso(), deleted_at: null });
      for (const r of DB.starter_cards.filter(c => c.deck_id === sd.id)) {
        let c = DB.cards.find(x => x.type === r.type && x.character === r.character && !x.deleted_at);
        if (!c) { c = { id: 'ic-' + (DB.cards.length + 1), user_id: USER.id, type: r.type, character: r.character, meaning_vi: r.meaning_vi, version: 1, study_count: 0, status: 'new', srs_interval: 1, srs_ease: 2.5, created_at: nowIso(), updated_at: nowIso(), deleted_at: null, vault_id: null }; DB.cards.push(c); added++; } else linked++;
        DB.deck_cards.push({ id: 'idc-' + DB.deck_cards.length, user_id: USER.id, deck_id: did, card_id: c.id, added_at: nowIso(), updated_at: nowIso(), deleted_at: null });
      }
      bump(); return { data: { deck_id: did, name: sd.name, added, linked }, error: null };
    },
  };
  window.supabase = {
    createClient() {
      let signedIn = localStorage.getItem('fake-session') !== 'out' && seed.signedIn !== false;
      DB.isIn = () => signedIn;
      return {
        auth: {
          async getSession() { return { data: { session: signedIn ? session() : null }, error: null }; },
          async signInWithPassword(c) { if (c.password === 'wrong-password') return { data: null, error: { message: 'Invalid login credentials', code: 'invalid_credentials' } }; signedIn = true; localStorage.removeItem('fake-session'); return { data: { session: session() }, error: null }; },
          async signUp() { return { data: { session: null }, error: null }; },
          async signOut() { signedIn = false; localStorage.setItem('fake-session', 'out'); return { error: null }; },
          async resetPasswordForEmail() { return { data: {}, error: null }; },
          async updateUser() { return { data: { user: USER }, error: null }; },
          async setSession() { return { data: { session: session() }, error: null }; },
        },
        from: t => { const q = new Q(t); q.denied = !signedIn; return q; },
        async rpc(name, args) { DB.calls.push(['rpc', name]); const f = RPC[name]; return f ? f(args || {}) : err('function ' + name + ' does not exist', '42883'); },
      };
    },
  };
})();
