-- Kịch bản tự kiểm tra cho schema 20–23 (Phòng thi thử, mức độ, ngân hàng câu hỏi, nhãn, chia sẻ, cộng đồng). Mỗi dòng ra PASS hoặc FAIL; không được có FAIL.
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

-- ── Bản 22: nhãn ngân hàng ──
select t('nhãn: thêm câu có nhãn', $q$update exam_bank set tags = '{ngữ pháp,N3}' where question = 'bank2'$q$, false);
select chk('nhãn: đã lưu', (select tags = '{ngữ pháp,N3}' from exam_bank where question = 'bank2'));
select chk('nhãn: câu cũ mặc định không nhãn', (select tags = '{}' from exam_bank where question = '猫?'));
select t('nhãn: trùng không phân biệt hoa thường', $q$update exam_bank set tags = '{Kanji,kanji}' where question = 'bank2'$q$, true);
select t('nhãn: rỗng', $q$update exam_bank set tags = '{a,""}' where question = 'bank2'$q$, true);
select t('nhãn: chỉ khoảng trắng', $q$update exam_bank set tags = array['a',' '] where question = 'bank2'$q$, true);
select t('nhãn: thừa khoảng trắng đầu/cuối', $q$update exam_bank set tags = array[' a'] where question = 'bank2'$q$, true);
select t('nhãn: dài 31 ký tự', $q$update exam_bank set tags = array[repeat('x',31)] where question = 'bank2'$q$, true);
select t('nhãn: dài 30 ký tự', $q$update exam_bank set tags = array[repeat('x',30)] where question = 'bank2'$q$, false);
select t('nhãn: 11 nhãn', $q$update exam_bank set tags = (select array_agg('t'||i) from generate_series(1,11) i) where question = 'bank2'$q$, true);
select t('nhãn: 10 nhãn', $q$update exam_bank set tags = (select array_agg('t'||i) from generate_series(1,10) i) where question = 'bank2'$q$, false);
select t('nhãn: null', $q$update exam_bank set tags = null where question = 'bank2'$q$, true);
select t('nhãn: đặt lại ngữ pháp', $q$update exam_bank set tags = '{ngữ pháp,N3}' where question = 'bank2'$q$, false);

-- ── Bản 22: chia sẻ đề ──
select save_exam('{"title":"Đề chia sẻ","description":"mô tả","time_limit_min":10,"questions":[
  {"question":"q1","options":["a","b"],"correct":[0],"explanation":"giải thích","difficulty":1},
  {"question":"q2","options":["a","b","c"],"correct":[1,2],"difficulty":3}]}'::jsonb) as eid22 \gset
select share_exam(:'eid22') as tok \gset
select chk('share: token 24 ký tự hex', :'tok' ~ '^[0-9a-f]{24}$');
select chk('share: gọi lại ra cùng link', share_exam(:'eid22') = :'tok');
select chk('share: chỉ 1 dòng cho mỗi đề', (select count(*) = 1 from exam_shares where exam_id = :'eid22'));
select t('share: đề không tồn tại', $q$select share_exam('00000000-0000-4000-8000-000000000000')$q$, true);
select t('share: ghi trực tiếp vào exam_shares (phải lỗi)', format($q$insert into exam_shares (exam_id, token) values ('%s','aaaaaaaaaaaaaaaaaaaaaaaa')$q$, :'eid22'), true);
select t('share: sửa token trực tiếp (phải lỗi)', $q$update exam_shares set token = 'bbbbbbbbbbbbbbbbbbbbbbbb'$q$, true);
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select t('share: B chia sẻ đề của A (phải lỗi)', format($q$select share_exam('%s')$q$, :'eid22'), true);
select chk('share: B không thấy link của A', (select count(*) = 0 from exam_shares));
select t('share: B thu hồi link của A (không lỗi, không xóa gì)', $q$delete from exam_shares$q$, false);
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select chk('share: A vẫn còn link', (select count(*) = 1 from exam_shares));
reset role; set role anon; set request.jwt.claim.sub = '';
select chk('anon: lấy đề qua link', (select get_shared_exam(:'tok') is not null));
select chk('anon: đủ 2 câu, đúng thứ tự, có đáp án + giải thích + mức', (select jsonb_array_length(r->'questions') = 2 and r->'questions'->0->>'question' = 'q1'
  and r->'questions'->0->'correct' = '[0]'::jsonb and r->'questions'->0->>'explanation' = 'giải thích' and (r->'questions'->0->>'difficulty')::int = 1
  and r->'questions'->1->'correct' = '[1, 2]'::jsonb and r->>'title' = 'Đề chia sẻ' and (r->>'time_limit_min')::int = 10 from (select get_shared_exam(:'tok') r) x));
select chk('anon: không lộ user_id / id', (select get_shared_exam(:'tok')::text !~ 'aaaaaaaa' and get_shared_exam(:'tok')::text !~ :'eid22'));
select chk('anon: token sai → null', (select get_shared_exam('000000000000000000000000') is null));
select chk('anon: token rác → null', (select get_shared_exam('x'' or 1=1 --') is null and get_shared_exam('') is null and get_shared_exam(null) is null));
select chk('anon: token viết hoa → null', (select get_shared_exam(upper(:'tok')) is null or upper(:'tok') = :'tok'));
select t('anon: đọc exam_shares', $q$select count(*) from exam_shares$q$, true);
select t('anon: đọc exams', $q$select count(*) from exams$q$, true);
select t('anon: đọc exam_questions', $q$select count(*) from exam_questions$q$, true);
select t('anon: share_exam', format($q$select share_exam('%s')$q$, :'eid22'), true);
select t('anon: import_shared_exam', format($q$select import_shared_exam('%s')$q$, :'tok'), true);
reset role; set role authenticated; set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select import_shared_exam(:'tok') as copy22 \gset
select chk('import: B nhận bản sao riêng của mình', (select count(*) = 1 and bool_and(user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') from exams where id = :'copy22'));
select chk('import: đủ 2 câu + mức + giải thích', (select count(*) = 2 and min(difficulty) = 1 and max(difficulty) = 3 and bool_or(explanation = 'giải thích') from exam_questions where exam_id = :'copy22'));
select chk('import: bản sao không tự có link chia sẻ', (select count(*) = 0 from exam_shares));
select t('import: link sai', $q$select import_shared_exam('000000000000000000000000')$q$, true);
select t('import: B xóa bản sao của mình', format($q$delete from exams where id = '%s'$q$, :'copy22'), false);
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select save_exam(jsonb_build_object('id', :'eid22', 'title', 'Đề chia sẻ v2', 'questions', '[{"question":"mới","options":["a","b"],"correct":[1]}]'::jsonb));
select chk('link: sửa đề thì link hiển thị nội dung mới', (select get_shared_exam(:'tok')->>'title' = 'Đề chia sẻ v2' and get_shared_exam(:'tok')->'questions'->0->>'question' = 'mới'));
select chk('link: vẫn cùng token sau khi sửa đề', (select share_exam(:'eid22') = :'tok'));
select t('thu hồi link', $q$delete from exam_shares$q$, false);
select chk('thu hồi: link cũ chết', (select get_shared_exam(:'tok') is null));
select chk('thu hồi: tạo lại ra link mới khác link cũ', (select share_exam(:'eid22') <> :'tok'));
select t('xóa đề → xóa luôn link', format($q$delete from exams where id = '%s'$q$, :'eid22'), false);
select chk('xóa đề: bảng link trống', (select count(*) = 0 from exam_shares));

-- ── v23: đăng đề lên cộng đồng ──
select save_exam('{"title":"Đề cộng đồng","description":"mô tả","time_limit_min":15,"show_count":false,"shuffle_questions":true,"shuffle_options":true,
  "questions":[{"question":"c1","options":["a","b"],"correct":[0],"explanation":"gt1","difficulty":1},
               {"question":"c2","options":["a","b","c"],"correct":[1,2],"difficulty":3},
               {"question":"c3","options":["a","b"],"correct":[1]}]}'::jsonb) as ceid \gset
select publish_community_exam(:'ceid', 'Cô A') as cx \gset
select chk('cx: đăng được, có 3 câu, tên người đăng', (select n_questions = 3 and owner_name = 'Cô A' and published and created_by = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' from community_exams where id = :'cx'));
select chk('cx: tùy chọn đề được chụp', (select title = 'Đề cộng đồng' and description = 'mô tả' and time_limit_min = 15 and not show_count and shuffle_questions and shuffle_options from community_exams where id = :'cx'));
select chk('cx: mức của đề tự tính (câu 1 và 3 → trung bình 2)', (select difficulty = 2 from community_exams where id = :'cx'));
select chk('cx: có đáp án đúng + giải thích trong bản chụp', (select questions->0->>'explanation' = 'gt1' and questions->1->'correct' = '[1, 2]'::jsonb and questions->0->>'question' = 'c1' and questions->2->>'question' = 'c3' from community_exams where id = :'cx'));
select chk('cx: đăng lại = cùng 1 dòng (cập nhật)', (select publish_community_exam(:'ceid', 'Cô A') = :'cx' and (select count(*) = 1 from community_exams where source_exam = :'ceid')));
select save_exam(jsonb_build_object('id', :'ceid', 'title', 'Đề cộng đồng v2', 'difficulty', 4, 'questions', '[{"question":"mới","options":["a","b"],"correct":[0]}]'::jsonb));
select chk('cx: sửa đề gốc KHÔNG đổi bản đã đăng', (select title = 'Đề cộng đồng' and n_questions = 3 from community_exams where id = :'cx'));
select publish_community_exam(:'ceid', null);
select chk('cx: đăng lại cập nhật nội dung + mức chọn tay + tên mặc định từ email', (select title = 'Đề cộng đồng v2' and n_questions = 1 and difficulty = 4 and owner_name = 'a' and questions->0->>'question' = 'mới' from community_exams where id = :'cx'));
select t('cx: ghi trực tiếp (phải lỗi)', $q$insert into community_exams (created_by, title, owner_name, n_questions, questions) values (auth.uid(), 'x', 'x', 1, '[]')$q$, true);
select t('cx: sửa trực tiếp (phải lỗi)', $q$update community_exams set title = 'hack'$q$, true);
select t('cx: xóa trực tiếp (phải lỗi)', $q$delete from community_exams$q$, true);
select t('cx: đăng đề không tồn tại (phải lỗi)', $q$select publish_community_exam('00000000-0000-4000-8000-000000000000')$q$, true);
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select t('cx: B đăng đề của A (phải lỗi)', format($q$select publish_community_exam('%s')$q$, :'ceid'), true);
select chk('cx: B thấy đề của A', (select count(*) = 1 from community_exams where id = :'cx'));
select chk('cx: B đọc được nội dung câu hỏi để thi', (select questions->0->>'question' = 'mới' from community_exams where id = :'cx'));
select t('cx: B gỡ đề của A (phải lỗi)', format($q$select unpublish_community_exam('%s')$q$, :'cx'), true);
select t('cx: B báo cáo (không lỗi)', format($q$select report_community_exam('%s', 'sai đáp án')$q$, :'cx'), false);
select t('cx: B báo cáo lại = cập nhật, không nhân đôi', format($q$select report_community_exam('%s', 'sai đáp án 2')$q$, :'cx'), false);
select t('cx: lý do rỗng (phải lỗi)', format($q$select report_community_exam('%s', '  ')$q$, :'cx'), true);
select chk('cx: B không thấy báo cáo của ai', (select count(*) = 0 from community_exam_reports));
select t('cx: B xem báo cáo admin (phải lỗi)', $q$select * from admin_community_exam_reports()$q$, true);
select t('cx: B ẩn đề bằng admin_set (phải lỗi)', format($q$select admin_set_community_exam('%s', false)$q$, :'cx'), true);
reset role; insert into auth.users (id,email) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','c@x.com'),('dddddddd-dddd-4ddd-8ddd-dddddddddddd','d@x.com') on conflict do nothing;
set role authenticated; set request.jwt.claim.sub = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
select report_community_exam(:'cx', 'spam');
select chk('cx: 2 báo cáo vẫn hiện', (select published from community_exams where id = :'cx'));
set request.jwt.claim.sub = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
select report_community_exam(:'cx', 'rác');
reset role; select chk('cx: đủ 3 báo cáo → tự ẩn', (select not published from community_exams where id = :'cx')); set role authenticated;
select chk('cx: người dùng khác không còn thấy đề bị ẩn', (select count(*) = 0 from community_exams where id = :'cx'));
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select chk('cx: chủ đề vẫn thấy đề bị ẩn của mình', (select count(*) = 1 and not bool_and(published) from community_exams where id = :'cx'));
select t('cx: chủ tự báo cáo đề mình (phải lỗi)', format($q$select report_community_exam('%s', 'x')$q$, :'cx'), true);
reset role; update profiles set role = 'admin', status = 'active' where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
set role authenticated; set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select chk('cx: admin thấy cả đề bị ẩn', (select count(*) = 1 from community_exams where id = :'cx'));
select chk('cx: admin xem được 3 báo cáo', (select n = 3 from admin_community_exam_reports() where exam_id = :'cx'));
select chk('cx: admin đọc được bảng báo cáo', (select count(*) = 3 from community_exam_reports));
select admin_set_community_exam(:'cx', true);
select chk('cx: admin hiện lại → đề hiện và báo cáo được xóa', (select published from community_exams where id = :'cx') and (select count(*) = 0 from community_exam_reports));
select t('cx: admin gỡ đề của người khác', format($q$select unpublish_community_exam('%s')$q$, :'cx'), false);
select chk('cx: đã gỡ', (select count(*) = 0 from community_exams));
reset role; update profiles set role = 'user' where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select publish_community_exam(:'ceid', 'A') as cx2 \gset
select t('cx: chủ gỡ đề của mình', format($q$select unpublish_community_exam('%s')$q$, :'cx2'), false);
select chk('cx: gỡ xong không còn', (select count(*) = 0 from community_exams));
select publish_community_exam(:'ceid', 'A') as cx3 \gset
select t('cx: xóa đề gốc', format($q$delete from exams where id = '%s'$q$, :'ceid'), false);
select chk('cx: xóa đề gốc KHÔNG gỡ bản đã đăng', (select count(*) = 1 from community_exams where id = :'cx3'));
select t('cx: đăng lại từ đề gốc đã xóa (phải lỗi)', format($q$select publish_community_exam('%s')$q$, :'ceid'), true);
select t('cx: gỡ', format($q$select unpublish_community_exam('%s')$q$, :'cx3'), false);
-- giới hạn 30 đề / người
select t('cx: tạo 31 đề tạm', $q$select save_exam(('{"title":"cxlim'||i||'","questions":[{"question":"q","options":["a","b"],"correct":[0]}]}')::jsonb) from generate_series(1,31) i$q$, false);
select t('cx: đăng 30 đề', $q$select publish_community_exam(id, 'A') from (select id from exams where title like 'cxlim%' order by title limit 30) x$q$, false);
select chk('cx: đang có đúng 30', (select count(*) = 30 from community_exams));
select t('cx: đề thứ 31 (phải lỗi)', $q$select publish_community_exam(id, 'A') from exams where title = 'cxlim9' or title = 'cxlim31' order by title desc limit 1$q$, true);
select chk('cx: vẫn 30 sau khi bị từ chối', (select count(*) = 30 from community_exams));
select t('cx: cập nhật đề đã đăng khi đủ 30 vẫn được', $q$select publish_community_exam(id, 'A') from exams where title = 'cxlim1'$q$, false);
select t('cx: dọn các đề đã đăng', $q$select unpublish_community_exam(id) from community_exams$q$, false);
select t('cx: dọn đề tạm', $q$delete from exams where title like 'cxlim%'$q$, false);
reset role; set role anon; set request.jwt.claim.sub = '';
select t('cx: anon đọc community_exams (phải lỗi)', $q$select count(*) from community_exams$q$, true);
select t('cx: anon gọi publish (phải lỗi)', $q$select publish_community_exam('00000000-0000-4000-8000-000000000000')$q$, true);
select t('cx: anon báo cáo (phải lỗi)', $q$select report_community_exam('00000000-0000-4000-8000-000000000000', 'x')$q$, true);
reset role; set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select t('cx: dọn các đề đã đăng', $q$select unpublish_community_exam(id) from community_exams$q$, false);
select chk('cx: đã dọn sạch', (select count(*) = 0 from community_exams));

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
select chk('jp_schema_version = 23', (select jp_schema_version() = 23));
select t('xóa tài khoản A: dọn sạch dữ liệu thi', $q$delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$q$, false);
select chk('sau khi xóa A không còn đề / câu / bài thi / ngân hàng', (select count(*) = 0 from exam_bank) and (select count(*) = 0 from exams) and (select count(*) = 0 from exam_questions) and (select count(*) = 0 from exam_attempts));
