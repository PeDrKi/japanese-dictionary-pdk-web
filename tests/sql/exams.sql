-- Kịch bản tự kiểm tra cho schema 20–21 (Phòng thi thử, mức độ, ngân hàng câu hỏi). Mỗi dòng ra PASS hoặc FAIL; không được có FAIL.
\set ON_ERROR_STOP 0
\set A '''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'''
\set B '''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'''
insert into auth.users (id,email) values (:A,'a@x.com'),(:B,'b@x.com') on conflict do nothing;

create or replace function public.t(label text, stmt text, expect_err boolean) returns void language plpgsql as $$
declare e text;
begin
  begin execute stmt; e := null; exception when others then e := sqlerrm; end;
  if expect_err and e is null then raise notice 'FAIL % (đáng lẽ phải lỗi)', label;
  elsif not expect_err and e is not null then raise notice 'FAIL % : %', label, e;
  else raise notice 'PASS % %', label, coalesce('[' || e || ']', ''); end if;
end $$;
create or replace function public.chk(label text, cond boolean) returns void language plpgsql as $$
begin raise notice '% %', case when coalesce(cond, false) then 'PASS' else 'FAIL' end, label; end $$;
grant execute on function public.t(text, text, boolean), public.chk(text, boolean) to authenticated;

set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- ── A lưu đề hợp lệ ──
select save_exam('{"title":"Thi thử N5","description":"Đề 1","time_limit_min":20,"show_count":true,"shuffle_questions":true,"shuffle_options":false,
  "questions":[
   {"question":"猫 nghĩa là gì?","options":["chó","mèo","chim","cá"],"correct":[1],"explanation":"neko = mèo"},
   {"question":"Chọn 2 từ chỉ động vật","options":["猫","水","犬"],"correct":[0,2]},
   {"question":"日 đọc là にち?","options":["Đúng","Sai"],"correct":[0]}]}'::jsonb) as eid \gset
select chk('lưu đề: có 3 câu đúng thứ tự', (select count(*) = 3 and min(position) = 1 and max(position) = 3 from exam_questions where exam_id = :'eid'));
select chk('lưu đề: tùy chọn được lưu', (select time_limit_min = 20 and show_count and shuffle_questions and not shuffle_options from exams where id = :'eid'));

-- ── Dữ liệu sai (phải lỗi) ──
select t('1 lựa chọn', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a"],"correct":[0]}]}')$q$, true);
select t('5 lựa chọn', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b","c","d","e"],"correct":[0]}]}')$q$, true);
select t('lựa chọn trùng', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","a"],"correct":[0]}]}')$q$, true);
select t('lựa chọn rỗng', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a"," "],"correct":[0]}]}')$q$, true);
select t('đáp án ngoài phạm vi', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b"],"correct":[2]}]}')$q$, true);
select t('đáp án âm', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b"],"correct":[-1]}]}')$q$, true);
select t('2 đáp án đúng trên 2 lựa chọn', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b"],"correct":[0,1]}]}')$q$, true);
select t('không có đáp án đúng', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b"],"correct":[]}]}')$q$, true);
select t('3 đáp án đúng', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b","c","d"],"correct":[0,1,2]}]}')$q$, true);
select t('đáp án đúng trùng nhau', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b","c"],"correct":[1,1]}]}')$q$, true);
select t('câu hỏi rỗng', $q$select save_exam('{"title":"x","questions":[{"question":"  ","options":["a","b"],"correct":[0]}]}')$q$, true);
select t('tên đề rỗng', $q$select save_exam('{"title":" ","questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')$q$, true);
select t('đề không có câu', $q$select save_exam('{"title":"x","questions":[]}')$q$, true);
select t('thời gian 0 phút', $q$select save_exam('{"title":"x","time_limit_min":0,"questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')$q$, true);
select t('thời gian 301 phút', $q$select save_exam('{"title":"x","time_limit_min":301,"questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')$q$, true);
select t('201 câu', $q$select save_exam(jsonb_build_object('title','x','questions',(select jsonb_agg(jsonb_build_object('question','q'||i,'options',jsonb_build_array('a','b'),'correct',jsonb_build_array(0))) from generate_series(1,201) i)))$q$, true);
select t('200 câu (đủ giới hạn, hợp lệ)', $q$select save_exam(jsonb_build_object('title','Đề 200 câu','questions',(select jsonb_agg(jsonb_build_object('question','q'||i,'options',jsonb_build_array('a','b'),'correct',jsonb_build_array(0))) from generate_series(1,200) i)))$q$, false);
select chk('đề lỗi không để lại đề nửa vời (chỉ có 2 đề: Thi thử N5 và Đề 200 câu)', (select count(*) = 2 from exams));

-- ── Sửa đề: thay toàn bộ câu hỏi ──
select save_exam(jsonb_build_object('id', :'eid', 'title', 'Thi thử N5 (sửa)', 'show_count', false,
  'questions', '[{"question":"Câu mới","options":["x","y","z"],"correct":[2]}]'::jsonb)) = :'eid'::uuid as same \gset
select chk('sửa đề: giữ nguyên id', :'same');
select chk('sửa đề: còn 1 câu, tùy chọn được cập nhật', (select (select count(*) from exam_questions where exam_id = :'eid') = 1 and title = 'Thi thử N5 (sửa)' and not show_count and time_limit_min is null from exams where id = :'eid'));

-- ── B không đụng được đề của A ──
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select chk('B không thấy đề của A', (select count(*) = 0 from exams));
select chk('B không thấy câu của A', (select count(*) = 0 from exam_questions));
select t('B sửa đề của A bằng save_exam', format($q$select save_exam('{"id":"%s","title":"hack","questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')$q$, :'eid'), true);
select t('B chèn câu vào đề của A', format($q$insert into exam_questions (exam_id, position, question, options, correct) values ('%s', 9, 'q', '{a,b}', '{0}')$q$, :'eid'), true);
select t('B xóa đề của A (không báo lỗi nhưng không xóa gì)', format($q$delete from exams where id = '%s'$q$, :'eid'), false);
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select chk('đề của A vẫn còn sau khi B xóa', (select count(*) = 1 from exams where id = :'eid'));
select t('chèn trực tiếp câu sai ràng buộc (1 lựa chọn)', format($q$insert into exam_questions (exam_id, position, question, options, correct) values ('%s', 9, 'q', '{a}', '{0}')$q$, :'eid'), true);

-- ── Lịch sử thi ──
select t('nộp bài hợp lệ', format($q$insert into exam_attempts (exam_id, exam_title, total, score, duration_sec, limit_min, detail)
  values ('%s', 'Thi thử N5 (sửa)', 1, 1, 65, null, '[{"q":"Câu mới","o":["x","y","z"],"c":[2],"a":[2],"e":""}]')$q$, :'eid'), false);
select t('điểm lớn hơn tổng', $q$insert into exam_attempts (exam_title, total, score, detail) values ('x', 1, 2, '[{}]')$q$, true);
select t('detail không khớp số câu', $q$insert into exam_attempts (exam_title, total, score, detail) values ('x', 2, 1, '[{}]')$q$, true);
select t('detail không phải mảng', $q$insert into exam_attempts (exam_title, total, score, detail) values ('x', 1, 1, '{"a":1}')$q$, true);
select t('thời lượng âm', $q$insert into exam_attempts (exam_title, total, score, duration_sec, detail) values ('x', 1, 1, -5, '[{}]')$q$, true);
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select t('B nộp bài gắn đề của A', format($q$insert into exam_attempts (exam_id, exam_title, total, score, detail) values ('%s', 'x', 1, 1, '[{}]')$q$, :'eid'), true);
select chk('B không thấy lịch sử của A', (select count(*) = 0 from exam_attempts));
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select chk('A thấy 1 bài thi', (select count(*) = 1 from exam_attempts));
delete from exams where id = :'eid';
select chk('xóa đề: câu hỏi bị xóa theo, lịch sử còn nhưng exam_id = null', (select count(*) = 0 from exam_questions where exam_id = :'eid') and (select count(*) = 1 and bool_and(exam_id is null) from exam_attempts));

-- ── Bản 21: mức độ ──
select save_exam('{"title":"Đề mức độ","difficulty":3,"questions":[
  {"question":"q1","options":["a","b"],"correct":[0],"difficulty":1},
  {"question":"q2","options":["a","b","c"],"correct":[1],"difficulty":4},
  {"question":"q3","options":["a","b"],"correct":[1]}]}'::jsonb) as did \gset
select chk('mức độ đề + từng câu được lưu (câu không gán = null)', (select difficulty = 3 from exams where id = :'did')
  and (select array_agg(difficulty order by position) = array[1,4,null]::smallint[] from exam_questions where exam_id = :'did'));
select save_exam(jsonb_build_object('id', :'did', 'title', 'Đề mức độ', 'questions', '[{"question":"q1","options":["a","b"],"correct":[0],"difficulty":2}]'::jsonb)) as did2 \gset
select chk('sửa đề không gửi difficulty → đề về tự tính (null)', (select difficulty is null from exams where id = :'did'));
select t('mức độ đề = 0', $q$select save_exam('{"title":"x","difficulty":0,"questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')$q$, true);
select t('mức độ đề = 5', $q$select save_exam('{"title":"x","difficulty":5,"questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')$q$, true);
select t('mức độ câu = 5', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b"],"correct":[0],"difficulty":5}]}')$q$, true);
select t('mức độ câu = 0', $q$select save_exam('{"title":"x","questions":[{"question":"q","options":["a","b"],"correct":[0],"difficulty":0}]}')$q$, true);
select t('ghi trực tiếp mức độ ngoài 1–4', format($q$update exam_questions set difficulty = 9 where exam_id = '%s'$q$, :'did'), true);

-- ── Bản 21: ngân hàng câu hỏi ──
select t('thêm câu vào ngân hàng', $q$insert into exam_bank (question, options, correct, explanation, difficulty) values ('猫?','{chó,mèo}','{1}','neko',1),('bank2','{a,b,c,d}','{0,3}','',4),('bank3','{a,b}','{0}','',null)$q$, false);
select chk('ngân hàng có 3 câu, mức độ đúng', (select count(*) = 3 and count(difficulty) = 2 from exam_bank));
select t('ngân hàng: 1 lựa chọn', $q$insert into exam_bank (question, options, correct) values ('q','{a}','{0}')$q$, true);
select t('ngân hàng: 2 đáp án đúng trên 2 lựa chọn', $q$insert into exam_bank (question, options, correct) values ('q','{a,b}','{0,1}')$q$, true);
select t('ngân hàng: lựa chọn trùng', $q$insert into exam_bank (question, options, correct) values ('q','{a,a}','{0}')$q$, true);
select t('ngân hàng: câu rỗng', $q$insert into exam_bank (question, options, correct) values (' ','{a,b}','{0}')$q$, true);
select t('ngân hàng: mức độ 5', $q$insert into exam_bank (question, options, correct, difficulty) values ('q','{a,b}','{0}',5)$q$, true);
select t('ngân hàng: sửa câu', $q$update exam_bank set difficulty = 2, question = 'bank3 (sửa)' where question = 'bank3'$q$, false);
select chk('ngân hàng: updated_at tự cập nhật, mức độ đã đổi', (select difficulty = 2 and updated_at >= created_at from exam_bank where question = 'bank3 (sửa)'));
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select chk('B không thấy ngân hàng của A', (select count(*) = 0 from exam_bank));
select t('B xóa câu ngân hàng của A (không báo lỗi, không xóa gì)', $q$delete from exam_bank$q$, false);
select t('B giả user_id của A khi thêm câu', $q$insert into exam_bank (user_id, question, options, correct) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','q','{a,b}','{0}')$q$, true);
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select chk('A vẫn còn 3 câu ngân hàng', (select count(*) = 3 from exam_bank));
select chk('xóa câu ngân hàng không ảnh hưởng đề đã ghép (sao chép)', (select count(*) = 1 from exam_questions where exam_id = :'did')
  and (select count(*) from exam_bank) = 3);
select t('lấp đầy 2000 câu ngân hàng', $q$insert into exam_bank (question, options, correct) select 'b'||i, '{a,b}', '{0}' from generate_series(1,1997) i$q$, false);
select t('câu thứ 2001 (phải lỗi)', $q$insert into exam_bank (question, options, correct) values ('quá','{a,b}','{0}')$q$, true);
select t('xóa 1 câu rồi thêm lại được', $q$delete from exam_bank where question = 'b1'; insert into exam_bank (question, options, correct) values ('lại','{a,b}','{0}')$q$, false);
select t('dọn ngân hàng giữ 3 câu đầu', $q$delete from exam_bank where question like 'b%' and question <> 'bank2' and question <> 'bank3 (sửa)'$q$, false);

delete from exams where id = :'did';
-- ── Giới hạn ──
select t('đủ 50 đề', $q$select save_exam(('{"title":"d'||i||'","questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')::jsonb) from generate_series(1,49) i$q$, false);
select chk('đang có 50 đề', (select count(*) = 50 from exams));
select t('đề thứ 51 (phải lỗi)', $q$select save_exam('{"title":"quá","questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')$q$, true);
select t('lấp đầy 500 bài thi', $q$insert into exam_attempts (exam_title, total, score, detail) select 'x', 1, 0, '[{}]' from generate_series(1,499)$q$, false);
select t('bài thi thứ 501 (phải lỗi)', $q$insert into exam_attempts (exam_title, total, score, detail) values ('x', 1, 0, '[{}]')$q$, true);
select chk('đổi tên đề đã có vẫn được khi đủ 50 đề', (select save_exam(jsonb_build_object('id', (select id from exams limit 1), 'title', 'đổi tên', 'questions', '[{"question":"q","options":["a","b"],"correct":[0]}]'::jsonb)) is not null));

-- ── anon không đụng được ──
reset role; set role anon;
select t('anon đọc exams', $q$select count(*) from exams$q$, true);
select t('anon đọc exam_bank', $q$select count(*) from exam_bank$q$, true);
select t('anon gọi save_exam', $q$select save_exam('{}')$q$, true);
reset role;
select chk('jp_schema_version = 21', (select jp_schema_version() = 21));
select t('xóa tài khoản A: dọn sạch dữ liệu thi', $q$delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$q$, false);
select chk('sau khi xóa A không còn đề / câu / bài thi / ngân hàng', (select count(*) = 0 from exam_bank) and (select count(*) = 0 from exams) and (select count(*) = 0 from exam_questions) and (select count(*) = 0 from exam_attempts));
