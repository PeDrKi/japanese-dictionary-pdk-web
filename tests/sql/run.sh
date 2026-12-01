#!/bin/sh
# Chạy schema.sql + kịch bản cộng đồng trên Postgres THẬT (cần postgresql-16 cài sẵn, chạy bằng root).
# Dùng: sh tests/sql/run.sh   — đọc kết quả bằng mắt (các dòng "phải lỗi" phải ra ERROR, còn lại phải ra dữ liệu đúng).
set -e
D=/tmp/pgtest; B=/usr/lib/postgresql/16/bin; HERE=$(cd "$(dirname "$0")" && pwd)
rm -rf $D; mkdir -p $D; chown postgres $D
su postgres -c "$B/initdb -D $D/data -A trust >/dev/null && $B/pg_ctl -D $D/data -o '-p 5545 -k $D' -l $D/log start >/dev/null"; sleep 2
P="psql -q -h $D -p 5545 -U postgres"
$P -c "create database t"; $P -d t -f $HERE/stub.sql; $P -d t -f $HERE/../../schema.sql 2>&1 | grep -c ERROR || true
$P -d t -f $HERE/community.sql 2>&1
su postgres -c "$B/pg_ctl -D $D/data stop >/dev/null"
