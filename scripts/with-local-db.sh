#!/bin/sh
set -eu

container=l5r-postgres-test
export DATABASE_URL=postgresql://l5r:l5r_local_test@127.0.0.1:5433/l5r_test

docker start "$container" >/dev/null
for attempt in $(seq 1 30); do
  if docker exec "$container" pg_isready -q -h 127.0.0.1 -U l5r -d l5r_test; then
    exec "$@"
  fi
  sleep 1
done

echo "PostgreSQL indisponible après 30 tentatives. Vérifie docker logs $container." >&2
exit 1
