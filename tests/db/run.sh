#!/usr/bin/env bash
# Isolated cluster: no project credentials, database URL, or external connections.
set -euo pipefail
export PATH="$(pg_config --bindir):$PATH"
scratch=$(mktemp -d)
export PGHOST="$scratch" PGUSER=puntoax_test PGDATABASE=postgres PGPORT=5432
export PGOPTIONS='-c client_min_messages=warning'
unset PGSERVICE
initdb -D "$scratch/data" -U "$PGUSER" --no-locale -E UTF8 -A trust >/dev/null
pg_ctl -D "$scratch/data" -o "-k $scratch -c listen_addresses=''" -w start >/dev/null
trap 'pg_ctl -D "$scratch/data" -m fast -w stop >/dev/null; rm -r -- "$scratch"' EXIT
sql=(psql -Xq -v ON_ERROR_STOP=1)
"${sql[@]}" -f tests/db/bootstrap.sql
createdb -T postgres produccion
"${sql[@]}" -d produccion -f tests/db/produccion-agosto.sql
"${sql[@]}" -f supabase/migrations/001_schema.sql
createdb -T postgres panel
for migration in supabase/migrations/00{2,3,4}*; do "${sql[@]}" -f "$migration"; done
createdb -T postgres edited
"${sql[@]}" -d edited -c "update public.puntos set horario = 'Cambio del administrador' where id=1"
for database in postgres panel edited; do
  for migration in supabase/migrations/00{5,6,7}*; do "${sql[@]}" -d "$database" -f "$migration"; done
done
node --input-type=module <<'NODE' | "${sql[@]}" -d panel
import {getReferencePoints,toDatabasePoint} from './src/lib/pointModel.js'
const records = getReferencePoints().map(p => ({id:p.id,...toDatabasePoint(p)}))
console.log(`insert into auth.users values ('00000000-0000-0000-0000-000000000001');
insert into private.admin_users(user_id) select id from auth.users;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.seed_catalog_points($release$${JSON.stringify(records)}$release$::jsonb);`)
NODE
for database in postgres panel; do
  "${sql[@]}" -d "$database" -Atc "set role anon; select (to_jsonb(p)-'created_at'-'updated_at')::text from public.puntos p order by id" > "$scratch/$database.rows"
done
diff -u "$scratch/panel.rows" "$scratch/postgres.rows"
test "$(wc -l < "$scratch/postgres.rows")" -eq 35
test "$("${sql[@]}" -d edited -Atc 'select horario from public.puntos where id=1')" = 'Cambio del administrador'
# Base publicada: los datos distintos se rechazan sin cambios; la copia exacta queda igual que una nueva.
node scripts/actualizacion-produccion.mjs > "$scratch/actualizacion.sql"
createdb -T produccion distinta
"${sql[@]}" -d distinta -c "update public.puntos set horario='Otro' where id=2"
if "${sql[@]}" -d distinta -f "$scratch/actualizacion.sql" 2>"$scratch/error"; then echo 'Se aceptó una base distinta'; exit 1; fi
grep -q 'no coincide con la copia revisada' "$scratch/error"
test "$("${sql[@]}" -d distinta -Atc "select count(*) from public.puntos")" -eq 20
"${sql[@]}" -d produccion -f "$scratch/actualizacion.sql" >/dev/null
"${sql[@]}" -d produccion -Atc "set role anon; select (to_jsonb(p)-'created_at'-'updated_at')::text from public.puntos p order by id" > "$scratch/produccion.rows"
diff -u "$scratch/postgres.rows" "$scratch/produccion.rows"
"${sql[@]}" -d produccion -f tests/db/roles.sql
"${sql[@]}" -d panel -f tests/db/roles.sql
echo "OK: instalaciones y base publicada equivalentes, edición preservada, revisión, historial y permisos."
