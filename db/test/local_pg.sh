#!/bin/sh
# Starts a throwaway local Postgres for the database tests (port 54329, data in /tmp/ecd-pg).
# CI uses a Postgres service container instead and skips this script.
set -e
PGBIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)
DATA=/tmp/ecd-pg
RUNAS=postgres
id "$RUNAS" >/dev/null 2>&1 || useradd -r "$RUNAS"
if [ ! -f "$DATA/PG_VERSION" ]; then
  mkdir -p "$DATA" && chown "$RUNAS" "$DATA"
  su "$RUNAS" -c "$PGBIN/initdb -D $DATA -U postgres --auth=trust -E UTF8 --locale=C.UTF-8" >/dev/null
fi
if ! su "$RUNAS" -c "$PGBIN/pg_ctl -D $DATA status" >/dev/null 2>&1; then
  su "$RUNAS" -c "$PGBIN/pg_ctl -D $DATA -o '-p 54329 -k /tmp -c listen_addresses=localhost' -l $DATA/log -w start" >/dev/null
fi
echo "postgresql://postgres@localhost:54329/postgres"
