#!/usr/bin/env bash
set -euo pipefail
scratch=$(mktemp -d)
export TEST_REDIS_SOCKET="$scratch/redis.sock"
redis-server --port 0 --unixsocket "$TEST_REDIS_SOCKET" --dir "$scratch" \
  --save '' --appendonly no --daemonize yes --pidfile "$scratch/redis.pid" --logfile "$scratch/redis.log"
trap 'redis-cli -s "$TEST_REDIS_SOCKET" shutdown nosave >/dev/null; rm -r -- "$scratch"' EXIT
node --test tests/quota/distributed.js
