\set ON_ERROR_STOP 0
\set A '''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'''
\set B '''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'''
\set C '''cccccccc-cccc-4ccc-8ccc-cccccccccccc'''
insert into auth.users (id,email) values (:A,'a@x.com'),(:B,'b@x.com'),(:C,'c@x.com');
insert into decks (id,user_id,name) values ('d1111111-1111-4111-8111-111111111111',:A,'Bộ A');
insert into cards (id,user_id,type,character,meaning_vi,reading_kana) values
 ('c1111111-1111-4111-8111-111111111111',:A,'vocab','猫','mèo','ねこ'),
 ('c2222222-2222-4222-8222-222222222222',:A,'vocab','犬','chó','いぬ');
insert into deck_cards (user_id,deck_id,card_id) select :A,'d1111111-1111-4111-8111-111111111111',id from cards;
\echo == A đăng bộ
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select publish_community_deck('d1111111-1111-4111-8111-111111111111','Bộ cộng đồng',null,'A',null) as sid \gset
select :'sid' as sid;
\echo == B đề xuất THÊM thẻ mới
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select suggest_starter_card(:'sid', '{"type":"vocab","character":"鳥","meaning_vi":"chim","reading_kana":"とり"}'::jsonb, null, null, 'thêm từ', 'B') as s1 \gset
\echo == B đề xuất SỬA thẻ 猫
select suggest_starter_card(:'sid', '{"type":"vocab","character":"猫","meaning_vi":"con mèo","reading_kana":"ねこ","example_jp":"猫が好き"}'::jsonb, 'vocab', '猫', null, 'B') as s2 \gset
\echo == B đề xuất trùng thẻ có sẵn (phải lỗi)
select suggest_starter_card(:'sid', '{"type":"vocab","character":"犬","meaning_vi":"chó"}'::jsonb, null, null, null, 'B');
\echo == B đề xuất sửa thẻ không tồn tại (phải lỗi)
select suggest_starter_card(:'sid', '{"type":"vocab","character":"x","meaning_vi":"y"}'::jsonb, 'vocab', 'zzz', null, 'B');
\echo == dữ liệu sai (phải lỗi): nghĩa rỗng / jlpt sai / loại sai
select suggest_starter_card(:'sid', '{"type":"vocab","character":"魚","meaning_vi":""}'::jsonb, null,null,null,'B');
select suggest_starter_card(:'sid', '{"type":"vocab","character":"魚","meaning_vi":"cá","jlpt_level":"N9"}'::jsonb, null,null,null,'B');
select suggest_starter_card(:'sid', '{"type":"zzz","character":"魚","meaning_vi":"cá"}'::jsonb, null,null,null,'B');
\echo == B không duyệt được (phải lỗi)
select decide_suggestion(:'s1', true);
\echo == C không thấy đề xuất (0 dòng); B thấy 2
set request.jwt.claim.sub = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
select count(*) as c_thay from starter_suggestions;
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select count(*) as b_thay from starter_suggestions;
\echo == A (chủ bộ) thấy 2, không tự đề xuất vào bộ mình
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select count(*) as a_thay from starter_suggestions;
select suggest_starter_card(:'sid', '{"type":"vocab","character":"魚","meaning_vi":"cá"}'::jsonb, null,null,null,'A');
\echo == A chấp nhận cả hai
select decide_suggestion(:'s1', true);
select decide_suggestion(:'s2', true);
select decide_suggestion(:'s2', true);
\echo == bộ cộng đồng sau khi duyệt
select character, meaning_vi, example_jp from starter_cards where deck_id = :'sid' order by sort_order;
\echo == thẻ + bộ gốc của A sau khi duyệt
select c.character, c.meaning_vi, c.example_jp, (dc.deck_id is not null) as in_deck from cards c left join deck_cards dc on dc.card_id=c.id and dc.deleted_at is null where c.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' order by 1;
\echo == A đăng lại: đóng góp không mất
select publish_community_deck('d1111111-1111-4111-8111-111111111111','Bộ cộng đồng',null,'A',null) is not null as republished;
select character, meaning_vi from starter_cards where deck_id = :'sid' order by 1;
\echo == từ chối + rút
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select suggest_starter_card(:'sid', '{"type":"vocab","character":"馬","meaning_vi":"ngựa"}'::jsonb, null,null,null,'B') as s3 \gset
select suggest_starter_card(:'sid', '{"type":"vocab","character":"牛","meaning_vi":"bò"}'::jsonb, null,null,null,'B') as s4 \gset
select withdraw_suggestion(:'s3');
select withdraw_suggestion(:'s3');
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select decide_suggestion(:'s4', false);
select status, count(*) from starter_suggestions group by 1 order by 1;
\echo == giới hạn 10 đề xuất chờ / bộ
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select count(suggest_starter_card(:'sid', jsonb_build_object('type','vocab','character','t'||g,'meaning_vi','m'), null,null,null,'B')) from generate_series(1,10) g;
\echo == (đề xuất thứ 11 phải lỗi)
select suggest_starter_card(:'sid', '{"type":"vocab","character":"t11","meaning_vi":"m"}'::jsonb, null,null,null,'B');
\echo == ghi trực tiếp bị chặn (phải lỗi)
insert into starter_suggestions (starter_id,author,kind,type,character,meaning_vi) values (:'sid',:B,'add','vocab','x','y');
update starter_cards set meaning_vi='hack' where deck_id=:'sid';
