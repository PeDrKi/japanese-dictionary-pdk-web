#!/bin/sh
# Chạy schema.sql + các kịch bản trên Postgres THẬT (cần postgresql-16 cài sẵn, chạy bằng root).
# Dùng: sh tests/sql/run.sh
#   - schema.sql được nạp 2 lần (phải không lỗi → chạy lại an toàn)
#   - exams.sql tự kiểm tra: in PASS/FAIL, script thoát mã 1 nếu có FAIL
#   - community.sql: đọc kết quả bằng mắt (các dòng "phải lỗi" phải ra ERROR, còn lại phải ra dữ liệu đúng)
set -e
D=/tmp/pgtest; B=/usr/lib/postgresql/16/bin; HERE=$(cd "$(dirname "$0")" && pwd)
rm -rf $D; mkdir -p $D; chown postgres $D
su postgres -c "$B/initdb -D $D/data -A trust >/dev/null && $B/pg_ctl -D $D/data -o '-p 5545 -k $D' -l $D/log start >/dev/null"; sleep 2
P="psql -q -h $D -p 5545 -U postgres"
$P -c "create database t"; $P -c "create database c"; $P -d t -f $HERE/stub.sql; $P -d c -f $HERE/stub.sql
echo "== schema.sql lần 1: số dòng ERROR = $($P -d t -f $HERE/../../schema.sql 2>&1 | grep -c ERROR || true)"
echo "== schema.sql lần 2 (chạy lại): số dòng ERROR = $($P -d t -f $HERE/../../schema.sql 2>&1 | grep -c ERROR || true)"
$P -d t -f $HERE/exams.sql > $D/exams.out 2>&1 || true
cat $D/exams.out | grep -E "PASS|FAIL|ERROR" | sed 's/^psql:[^ ]* NOTICE:  //; s/^NOTICE:  //'
FAILS=$(grep -c "FAIL" $D/exams.out || true)
echo "== exams.sql: $(grep -c PASS $D/exams.out || true) PASS, $FAILS FAIL"
$P -d c -f $HERE/../../schema.sql >/dev/null 2>&1
$P -d c -f $HERE/community.sql 2>&1
su postgres -c "$B/pg_ctl -D $D/data stop >/dev/null"
[ "$FAILS" = "0" ]
