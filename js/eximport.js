/* eximport.js — Nhập câu hỏi / đề thi từ file .xlsx hoặc .csv (có file mẫu tải về trong thư mục templates/).
   - Phần đầu là logic thuần (kiểm thử được): đọc CSV, đọc .xlsx (tự giải nén zip bằng DecompressionStream, không cần thư viện), nhận dạng cột, kiểm tra từng dòng.
   - Phần sau là giao diện: chọn chế độ (thêm vào ngân hàng / tạo đề thi), xem trước, báo lỗi theo dòng, nhập.
   Định dạng cột (không phân biệt hoa thường/dấu, thứ tự cột tùy ý): Đề thi | Câu hỏi | A | B | C | D | Đáp án đúng | Giải thích | Mức độ | Nhãn.
   Desktop dùng cùng định dạng (infrastructure/exam_import.py). */
'use strict';

const EXI_MAX = { bytes: 5 * 1024 * 1024, rows: 5000, unzip: 30 * 1024 * 1024 };

// ═══ ĐỌC FILE (logic thuần) ═════════════════════════════════════════════════
// Bỏ dấu + chữ thường + chỉ giữ chữ/số: "Đáp án đúng" → "dap an dung"
const exKey = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// CSV → mảng dòng (mảng ô). Tự nhận dấu phân cách , ; hoặc Tab; hỗ trợ ô có ngoặc kép, ngoặc kép đôi, xuống dòng trong ô, BOM.
function exParseCsv(text) {
  text = String(text).replace(/^﻿/, '');
  const head = text.split(/\r?\n/, 1)[0], cnt = { ',': 0, ';': 0, '\t': 0 }; let q = false;
  for (const ch of head) { if (ch === '"') q = !q; else if (!q && ch in cnt) cnt[ch]++; }
  const d = cnt[';'] > cnt[','] && cnt[';'] >= cnt['\t'] ? ';' : cnt['\t'] > cnt[','] ? '\t' : ',';
  const rows = []; let row = [], cur = '', inq = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inq) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inq = false; } else cur += c; }
    else if (c === '"' && cur === '') inq = true;
    else if (c === d) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

// ── .xlsx = zip chứa XML ──
const exU16 = (u, i) => u[i] | (u[i + 1] << 8);
const exU32 = (u, i) => (u[i] | (u[i + 1] << 8) | (u[i + 2] << 16) | (u[i + 3] << 24)) >>> 0;
async function exInflateRaw(u8, limit) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này chưa hỗ trợ đọc .xlsx — hãy lưu file thành .csv (CSV UTF-8) rồi nhập lại.');
  const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(), rd = ds.readable.getReader(), parts = []; let n = 0;
  w.write(u8).catch(() => { }); w.close().catch(() => { });
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    n += value.length; if (n > limit) { rd.cancel().catch(() => { }); throw new Error('File .xlsx giải nén ra quá lớn.'); }
    parts.push(value);
  }
  const out = new Uint8Array(n); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; });
  return out;
}
function exZipIndex(u) {   // Map tên tệp → { method, csize, usize, off } theo thư mục trung tâm của zip
  let e = -1;
  for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (exU32(u, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Không phải file .xlsx hợp lệ (không đọc được cấu trúc zip).');
  const n = exU16(u, e + 10), map = new Map(), dec = new TextDecoder(); let p = exU32(u, e + 16);
  for (let k = 0; k < n; k++) {
    if (exU32(u, p) !== 0x02014b50) break;
    const nl = exU16(u, p + 28), xl = exU16(u, p + 30), cl = exU16(u, p + 32);
    map.set(dec.decode(u.subarray(p + 46, p + 46 + nl)), { method: exU16(u, p + 10), csize: exU32(u, p + 20), usize: exU32(u, p + 24), off: exU32(u, p + 42) });
    p += 46 + nl + xl + cl;
  }
  return map;
}
async function exZipText(u, ent) {
  if (exU32(u, ent.off) !== 0x04034b50) throw new Error('File .xlsx bị hỏng.');
  const start = ent.off + 30 + exU16(u, ent.off + 26) + exU16(u, ent.off + 28), raw = u.subarray(start, start + ent.csize);
  if (ent.usize > EXI_MAX.unzip) throw new Error('File .xlsx giải nén ra quá lớn.');
  const data = ent.method === 0 ? raw : ent.method === 8 ? await exInflateRaw(raw, EXI_MAX.unzip) : null;
  if (!data) throw new Error('File .xlsx dùng kiểu nén chưa hỗ trợ — hãy lưu lại bằng Excel.');
  return new TextDecoder('utf-8').decode(data);
}
const exXmlDec = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (m, g) => {
  if (g[0] === '#') { try { return String.fromCodePoint(g[1].toLowerCase() === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10)); } catch { return ''; } }
  return { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[g.toLowerCase()];
});
// Văn bản của <si> / <is>: nối các <t>, bỏ phần phiên âm <rPh>
const exSiText = x => [...x.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '').replace(/<(?:\w+:)?t\s*\/>/g, '').matchAll(/<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m => exXmlDec(m[1])).join('');
const exXmlAttr = (a, n) => { const m = new RegExp('(?:^|\\s)' + n + '="([^"]*)"').exec(a); return m ? exXmlDec(m[1]) : ''; };
function exSharedStrings(xml) {
  return [...xml.replace(/<(?:\w+:)?si\s*\/>/g, '<si></si>').matchAll(/<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(m => exSiText(m[1]));
}
const exColIndex = letters => [...letters.toUpperCase()].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
// XML của một sheet → mảng dòng (mảng ô dạng chuỗi), dòng/ô trống để '' (vị trí khớp số dòng/cột trong Excel)
function exSheetRows(xml, shared) {
  const rows = [];
  for (const rm of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    const ri = (Number(exXmlAttr(rm[1], 'r')) || rows.length + 1) - 1, cells = [];
    let next = 0;
    for (const cm of (rm[2] || '').matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = /^([A-Za-z]+)\d+$/.exec(exXmlAttr(cm[1], 'r')), ci = ref ? exColIndex(ref[1]) : next, t = exXmlAttr(cm[1], 't'), body = cm[2] || '';
      const vm = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/.exec(body), v = vm ? exXmlDec(vm[1]) : '';
      let val;
      if (t === 's') val = shared[Number(v)] ?? '';
      else if (t === 'inlineStr') { const im = /<(?:\w+:)?is\b[^>]*>([\s\S]*?)<\/(?:\w+:)?is>/.exec(body); val = im ? exSiText(im[1]) : ''; }
      else if (t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
      else if (t === 'e') val = '';
      else val = v;
      while (cells.length < ci) cells.push('');
      cells[ci] = val; next = ci + 1;
    }
    while (rows.length < ri) rows.push([]);
    rows[ri] = cells;
  }
  return rows;
}
// Đọc .xlsx (ArrayBuffer/Uint8Array) → { rows, sheet }. Ưu tiên sheet tên "Câu hỏi", không có thì sheet đầu tiên.
async function exReadXlsx(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), idx = exZipIndex(u);
  const text = async name => { const e = idx.get(name); return e ? exZipText(u, e) : null; };
  const wb = await text('xl/workbook.xml'), rels = await text('xl/_rels/workbook.xml.rels');
  if (wb === null) throw new Error('Không phải file Excel (.xlsx) hợp lệ.');
  const target = new Map(); (rels ? [...rels.matchAll(/<(?:\w+:)?Relationship\b([^>]*?)\/?>/g)] : []).forEach(m => {
    let t = exXmlAttr(m[1], 'Target'); t = t.startsWith('/') ? t.slice(1) : 'xl/' + t; while (/[^/]+\/\.\.\//.test(t)) t = t.replace(/[^/]+\/\.\.\//, '');
    target.set(exXmlAttr(m[1], 'Id'), t);
  });
  const sheets = [...wb.matchAll(/<(?:\w+:)?sheet\b([^>]*?)\/?>/g)].map(m => ({ name: exXmlAttr(m[1], 'name'), path: target.get(exXmlAttr(m[1], 'r:id') || exXmlAttr(m[1], '\\w+:id')) })).filter(s => s.path && idx.has(s.path));
  if (!sheets.length) { if (idx.has('xl/worksheets/sheet1.xml')) sheets.push({ name: 'Sheet1', path: 'xl/worksheets/sheet1.xml' }); else throw new Error('File Excel không có sheet nào.'); }
  const pick = sheets.find(s => exKey(s.name) === 'cau hoi') || sheets[0];
  const shared = exSharedStrings((await text('xl/sharedStrings.xml')) || '');
  return { rows: exSheetRows(await text(pick.path), shared), sheet: pick.name };
}

// ── Nhận dạng cột + kiểm tra từng dòng ──
const EXI_COLS = {
  exam: ['de thi', 'ten de', 'ten de thi', 'bo de', 'exam', 'exam title'],
  question: ['cau hoi', 'noi dung', 'noi dung cau hoi', 'question'],
  a: ['a', 'lua chon a', 'dap an a', 'option a'], b: ['b', 'lua chon b', 'dap an b', 'option b'],
  c: ['c', 'lua chon c', 'dap an c', 'option c'], d: ['d', 'lua chon d', 'dap an d', 'option d'],
  correct: ['dap an dung', 'dap an', 'correct', 'answer', 'correct answer', 'dung'],
  explanation: ['giai thich', 'explanation', 'ghi chu'],
  level: ['muc do', 'muc', 'level', 'difficulty', 'do kho'],
  tags: ['nhan', 'tag', 'tags', 'chu de', 'nhan cau hoi'],
};
const EXI_NAMES = { question: 'Câu hỏi', a: 'A', b: 'B', correct: 'Đáp án đúng' };
const exiLevels = { '1': 1, de: 1, easy: 1, '2': 2, 'trung binh': 2, tb: 2, medium: 2, '3': 3, kho: 3, hard: 3, '4': 4, 'rat kho': 4, 'very hard': 4, 'cuc kho': 4 };
function exParseLevel(s) {
  const t = String(s ?? '').trim().replace(/^(\d+)\.0+$/, '$1'), k = exKey(t);
  if (!k) return { v: null };
  return k in exiLevels ? { v: exiLevels[k] } : { err: `mức độ “${t.slice(0, 20)}” không hợp lệ (dùng Dễ, Trung bình, Khó, Rất khó hoặc 1–4)` };
}
// "B" → [1]; "A,C" / "AC" / "A;C" / "1,3" → [0, 2]
function exParseCorrect(s) {
  const t = String(s ?? '').trim().replace(/^(\d+)\.0+$/, '$1');
  if (!t) return { err: 'chưa ghi đáp án đúng' };
  if (!/^[A-Da-d1-4\s,;/|&+、，]+$/.test(t)) return { err: `đáp án đúng “${t.slice(0, 20)}” không hợp lệ — dùng A, B, C, D (vd. B hoặc A,C)` };
  return { idx: [...new Set([...t.matchAll(/[A-Da-d1-4]/g)].map(m => 'abcd1234'.indexOf(m[0].toLowerCase()) % 4))].sort((x, y) => x - y) };
}
// rows (mảng dòng) → { error, items: [{ line, exam, q, error }] }. q = { question, options, correct, explanation, difficulty, tags } đã chuẩn hoá. Dòng trống bị bỏ qua.
function exImportParse(rows) {
  const hi = rows.findIndex(r => r && r.some(c => String(c ?? '').trim()));
  if (hi < 0) return { error: 'File trống — không có dòng nào.', items: [] };
  const col = {}, keys = rows[hi].map(exKey);
  for (const [f, names] of Object.entries(EXI_COLS)) { const i = keys.findIndex(k => names.includes(k)); if (i >= 0) col[f] = i; }
  const miss = Object.keys(EXI_NAMES).filter(f => col[f] === undefined);
  if (miss.length) return { error: `Không thấy cột ${miss.map(f => `“${EXI_NAMES[f]}”`).join(', ')} ở dòng tiêu đề (dòng đầu tiên có chữ). Hãy dùng file mẫu để có đúng tên cột.`, items: [] };
  const items = [], get = (r, f) => (col[f] === undefined ? '' : String(r[col[f]] ?? '').trim());
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i] || []; if (!r.some(c => String(c ?? '').trim())) continue;
    const it = { line: i + 1, exam: get(r, 'exam').replace(/\s+/g, ' '), q: null, error: '' };
    items.push(it);
    const fail = m => { it.error = m; };
    const cor = exParseCorrect(get(r, 'correct')), lv = exParseLevel(get(r, 'level'));
    const raw = ['a', 'b', 'c', 'd'].map(f => get(r, f));
    if (!get(r, 'question')) { fail('chưa có nội dung câu hỏi'); continue; }
    if (cor.err) { fail(cor.err); continue; }
    const empty = cor.idx.find(k => !raw[k]); if (empty !== undefined) { fail(`đáp án đúng là ${'ABCD'[empty]} nhưng ô lựa chọn ${'ABCD'[empty]} đang trống`); continue; }
    if (lv.err) { fail(lv.err); continue; }
    const q = { ...exNormalize({ question: get(r, 'question'), options: raw, correct: cor.idx, explanation: get(r, 'explanation'), difficulty: lv.v }), tags: exParseTags(get(r, 'tags')) };
    const e = exValidateQuestion(q) || (exValidateTags(q.tags) && 'nhãn: ' + exValidateTags(q.tags));
    if (e) { fail(e); continue; }
    if (it.exam.length > EX_MAX.title) { fail(`tên đề quá dài (tối đa ${EX_MAX.title} ký tự)`); continue; }
    it.q = q;
  }
  if (!items.length) return { error: 'File chỉ có dòng tiêu đề, chưa có câu hỏi nào.', items };
  if (items.length > EXI_MAX.rows) return { error: `File có ${items.length} dòng — mỗi lần nhập tối đa ${EXI_MAX.rows} dòng.`, items: [] };
  return { error: '', items };
}
// Gom các dòng hợp lệ thành đề theo cột "Đề thi" (để trống → defaultTitle). → [{ title, questions, error }]
function exImportGroups(items, defaultTitle) {
  const m = new Map(), dt = (defaultTitle || 'Đề nhập từ file').slice(0, EX_MAX.title);
  items.filter(it => it.q).forEach(it => { const t = it.exam || dt; (m.get(t) || m.set(t, []).get(t)).push(it.q); });
  return [...m.entries()].map(([title, questions]) => ({ title, questions, error: questions.length > EX_MAX.questions ? `có ${questions.length} câu (mỗi đề tối đa ${EX_MAX.questions})` : '' }));
}
// Bỏ câu trùng (với ngân hàng đang có và trùng ngay trong file). → { fresh, dup }
function exImportDedupe(qs, bank) {
  const keys = new Set(bank.map(exQKey)), fresh = [];
  qs.forEach(q => { const k = exQKey(q); if (!keys.has(k)) { keys.add(k); fresh.push(q); } });
  return { fresh, dup: qs.length - fresh.length };
}
// Đọc File (xlsx/csv/txt) → { rows, sheet }
async function exReadFile(file) {
  if (file.size > EXI_MAX.bytes) throw new Error(`File quá lớn (tối đa ${Math.round(EXI_MAX.bytes / 1048576)} MB).`);
  const name = file.name.toLowerCase(), buf = await file.arrayBuffer();
  if (name.endsWith('.xlsx') || name.endsWith('.xlsm')) return exReadXlsx(buf);
  if (name.endsWith('.xls')) throw new Error('Chưa đọc được file .xls (Excel cũ) — hãy mở bằng Excel rồi “Lưu thành” .xlsx hoặc .csv.');
  let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { throw new Error('File .csv không phải mã hoá UTF-8 nên bị lỗi chữ. Hãy lưu lại bằng “CSV UTF-8 (được phân tách bằng dấu phẩy)”.'); }
  return { rows: exParseCsv(text), sheet: '' };
}

// ═══ GIAO DIỆN ══════════════════════════════════════════════════════════════
ACT.exImportBank = () => exImportOpen('bank');
ACT.exImportExams = () => exImportOpen('exams');
const exiRows = (items, n = 100) => `<ul class="ex-imp-err" aria-label="Các dòng lỗi">${items.slice(0, n).map(it => `<li>Dòng ${it.line}: ${esc(it.error)}</li>`).join('')}${items.length > n ? `<li>… và ${items.length - n} dòng lỗi khác</li>` : ''}</ul>`;

function exImportOpen(mode0) {
  const st = { mode: mode0, file: '', parsed: null, groups: [], bankToo: false, busy: false, bank: null };
  const win = openFull('', { onClose: () => render() });
  const tpl = '<p class="small" style="margin:8px 0 0"><a href="templates/mau-cau-hoi.xlsx" download>⬇ Tải file mẫu .xlsx</a> · <a href="templates/mau-cau-hoi.csv" download>⬇ Tải file mẫu .csv</a></p>';
  const chips = () => `<div class="chips" style="margin:6px 0 0"><button class="chip${st.mode === 'bank' ? ' on' : ''}" data-ea="mode" data-m="bank">Thêm vào ngân hàng</button><button class="chip${st.mode === 'exams' ? ' on' : ''}" data-ea="mode" data-m="exams">Tạo đề thi</button></div>`;
  const stepPick = msg => {
    win.set(`<div class="page"><div class="topbar"><button class="iconbtn" data-close aria-label="Đóng">✕</button><h1>Nhập từ file</h1></div>
      ${chips()}<p class="small mute" style="margin:10px 0 0">${st.mode === 'bank' ? 'Mỗi dòng của file là một câu, được thêm vào ngân hàng (câu trùng được bỏ qua).' : 'Các dòng cùng tên ở cột “Đề thi” được gom thành một đề; dòng để trống tên đề vào đề đặt theo tên file.'}</p>
      <div class="card" style="margin-top:12px"><label class="field" style="margin:0"><span>Chọn file .xlsx hoặc .csv (tối đa ${EXI_MAX.bytes / 1048576} MB)</span><input id="im-file" type="file" class="input" accept=".xlsx,.xlsm,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
      <div id="im-msg" class="small" role="alert" style="min-height:20px;margin-top:8px;color:var(--bad)">${esc(msg || '')}</div></div>${tpl}
      <ul class="small mute" style="margin:12px 0 0;padding-left:18px"><li>Cột bắt buộc: <b>Câu hỏi</b>, <b>A</b>, <b>B</b>, <b>Đáp án đúng</b>. Cột C, D, Giải thích, Mức độ, Nhãn, Đề thi là tùy chọn.</li><li>Đáp án đúng ghi chữ cái, vd. <b>B</b> hoặc <b>A,C</b> (tối đa 2 đáp án).</li><li>Mức độ: Dễ, Trung bình, Khó, Rất khó. Nhãn cách nhau bằng dấu chấm phẩy.</li></ul></div>`);
    win.$('#im-file').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) load(f); };
  };
  const load = async file => {
    const msg = win.$('#im-msg'); if (msg) { msg.style.color = 'var(--mute)'; msg.textContent = 'Đang đọc file…'; }
    try {
      const { rows, sheet } = await exReadFile(file), parsed = exImportParse(rows);
      if (parsed.error) return stepPick(parsed.error);
      st.file = file.name.replace(/\.[^.]+$/, ''); st.parsed = { ...parsed, sheet };
      st.bank = null;
      if (st.mode === 'bank' || st.bankToo) await guard(() => exLoadBankData()).then(b => { st.bank = b === undefined ? null : b; });
      stepPreview();
    } catch (e) { console.error(e); stepPick(e.message || String(e)); }
  };
  const stats = () => {
    const items = st.parsed.items, good = items.filter(i => i.q), bad = items.filter(i => i.error);
    st.groups = st.mode === 'exams' ? exImportGroups(items, st.file) : [];
    const bankQs = good.map(i => i.q), dd = st.bank ? exImportDedupe(bankQs, st.bank) : { fresh: bankQs, dup: 0 };
    return { items, good, bad, dd };
  };
  const stepPreview = () => {
    const { items, good, bad, dd } = stats(), p = st.parsed;
    let body = '', can = true, label = '';
    if (st.mode === 'bank') {
      const room = EX_BANK_MAX - (st.bank ? st.bank.length : 0), over = dd.fresh.length > room;
      body = `<p><b>${dd.fresh.length}</b> câu sẽ được thêm${dd.dup ? ` · bỏ qua <b>${dd.dup}</b> câu trùng` : ''}${bad.length ? ` · <b style="color:var(--bad)">${bad.length}</b> dòng lỗi (bị bỏ qua)` : ''}</p>${over ? `<p class="small" style="color:var(--bad)">Ngân hàng chỉ còn chỗ cho ${Math.max(0, room)} câu (tối đa ${EX_BANK_MAX}).</p>` : ''}`;
      can = dd.fresh.length > 0 && !over; label = `Nhập ${dd.fresh.length} câu`;
    } else {
      const okG = st.groups.filter(g => !g.error), room = EX_MAX.exams - EX.exams.length, over = okG.length > room;
      body = `<p>Sẽ tạo <b>${okG.length}</b> đề · <b>${good.length}</b> câu hợp lệ${bad.length ? ` · <b style="color:var(--bad)">${bad.length}</b> dòng lỗi (bị bỏ qua)` : ''}</p>
        <ul class="small ex-imp-ok" style="margin:0 0 8px;padding-left:18px">${st.groups.map(g => `<li>${esc(g.title)} — ${g.questions.length} câu${g.error ? ` <span style="color:var(--bad)">(${esc(g.error)} — bỏ qua)</span>` : ''}</li>`).join('')}</ul>
        ${over ? `<p class="small" style="color:var(--bad)">Chỉ tạo thêm được ${Math.max(0, room)} đề (tối đa ${EX_MAX.exams} đề / tài khoản).</p>` : ''}
        <label class="ex-sw"><input type="checkbox" id="im-bank"${st.bankToo ? ' checked' : ''}><span>Đồng thời lưu các câu vào ngân hàng (kèm mức độ và nhãn)</span></label>`;
      can = okG.length > 0 && !over; label = `Tạo ${okG.length} đề`;
    }
    win.set(`<div class="page"><div class="topbar"><button class="iconbtn" data-ea="back" aria-label="Chọn file khác">←</button><h1>Xem trước</h1><button class="btn primary" data-ea="go"${can && !st.busy ? '' : ' disabled'}>${label}</button></div>
      <p class="small mute" style="margin:0">${esc(st.file)}${p.sheet ? ` · sheet “${esc(p.sheet)}”` : ''} · ${items.length} dòng dữ liệu</p><div class="card" style="margin-top:10px">${body}</div>
      ${bad.length ? `<div class="small mute" style="margin-top:12px">Các dòng lỗi (sửa trong file rồi nhập lại, hoặc bỏ qua):</div>${exiRows(bad)}` : ''}
      ${good.length ? `<div class="small mute" style="margin-top:12px">Một vài câu hợp lệ:</div><ul class="small ex-imp-ok ex-imp-err" style="color:var(--text)">${good.slice(0, 5).map(i => `<li style="color:var(--text)">${esc(i.q.question.length > 70 ? i.q.question.slice(0, 70) + '…' : i.q.question)} ${exLvBadge(i.q.difficulty)} ${exTagChips(i.q)}</li>`).join('')}</ul>` : ''}<div class="sp"></div></div>`);
    const cb = win.$('#im-bank');
    if (cb) cb.onchange = async () => { st.bankToo = cb.checked; if (st.bankToo && !st.bank) { const b = await guard(() => exLoadBankData()); st.bank = b === undefined ? null : b; } };
  };
  const doImport = async () => {
    if (st.busy) return; st.busy = true; const btn = win.$('[data-ea="go"]'); if (btn) btn.disabled = true;
    try {
      const { good, dd } = stats(), rowOf = q => ({ question: q.question, options: q.options, correct: q.correct, explanation: q.explanation, difficulty: q.difficulty, tags: q.tags });
      const insertBank = async qs => { for (let i = 0; i < qs.length; i += 200) await mut(sb.from('exam_bank').insert(qs.slice(i, i + 200).map(rowOf))).catch(e => { throw new Error(exErr(e)); }); };
      if (st.mode === 'bank') {
        await insertBank(dd.fresh); EX.bank = null; win.close(); toast(`Đã nhập ${dd.fresh.length} câu vào ngân hàng${dd.dup ? ` (bỏ qua ${dd.dup} câu trùng)` : ''}`);
      } else {
        const okG = st.groups.filter(g => !g.error); let made = 0, failed = [];
        for (const g of okG) {
          try { await rpcOrThrow('save_exam', { p: { title: g.title, description: '', time_limit_min: null, show_count: true, shuffle_questions: false, shuffle_options: false, difficulty: null, questions: g.questions.map(({ tags, ...q }) => q) } }).catch(e => { throw new Error(exErr(e)); }); made++; }
          catch (e) { failed.push(`${g.title}: ${e.message}`); }
        }
        EX.loaded = false;
        let extra = '';
        if (st.bankToo && made) { try { const bank = st.bank || await exLoadBankData(), d2 = exImportDedupe(good.map(i => i.q), bank); await insertBank(d2.fresh); EX.bank = null; extra = ` · ${d2.fresh.length} câu vào ngân hàng`; } catch (e) { extra = ` · chưa lưu được vào ngân hàng (${e.message})`; } }
        if (failed.length) { st.busy = false; toast(`Đã tạo ${made} đề${extra}; lỗi: ${failed[0]}`, true); if (made) win.close(); else stepPreview(); return; }
        win.close(); toast(`Đã tạo ${made} đề${extra}`);
      }
    } catch (e) { console.error(e); toast(e.message || String(e), true); st.busy = false; stepPreview(); return; }
    st.busy = false;
  };
  win.el.addEventListener('click', e => {
    const b = e.target.closest('[data-ea]'); if (!b) return;
    const a = b.dataset.ea;
    if (a === 'mode') { st.mode = b.dataset.m; stepPick(); }
    else if (a === 'back') stepPick();
    else if (a === 'go') doImport();
  });
  stepPick();
}
