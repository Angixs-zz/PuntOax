begin;

alter table public.puntos
  add column catalogo jsonb check (jsonb_typeof(catalogo) = 'object'),
  add column estado_revision text not null default 'pendiente'
    check (estado_revision in ('pendiente','confirmado','desactualizado','retirado')),
  add column fuente_revision text check (fuente_revision ~* '^https?://[^[:space:]]+$'),
  add column fecha_revision date check (fecha_revision <= current_date),
  add column campos_verificados text[] not null default '{}'
    check (campos_verificados <@ array['direccion','coordenadas','horario','pruebas','servicios','costo','requisitos','contacto']),
  add check (estado_revision <> 'confirmado' or
    (fuente_revision is not null and fecha_revision is not null and cardinality(campos_verificados) > 0));

-- Keep previous evidence as historical when the underlying record changes.
create function private.expire_changed_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.estado_revision = 'confirmado' and new.estado_revision = 'confirmado'
    and (new.fecha_revision,new.fuente_revision,new.campos_verificados) is not distinct from
        (old.fecha_revision,old.fuente_revision,old.campos_verificados)
    and (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at')
  then new.estado_revision := 'desactualizado';
  end if;
  return new;
end $$;
revoke all on function private.expire_changed_review() from public, anon, authenticated;
create trigger puntos_expire_review before update on public.puntos
  for each row execute function private.expire_changed_review();

-- Keep the original atomic import/permissions checks and sequence handling.
alter function public.seed_initial_points(jsonb) set schema private;
revoke all on function private.seed_initial_points(jsonb) from public, anon, authenticated;
create function public.seed_catalog_points(points_json jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare imported integer;
begin
  imported := private.seed_initial_points(points_json);
  update public.puntos p set catalogo = r.catalogo
    from jsonb_to_recordset(points_json) as r(id bigint, catalogo jsonb)
    where p.id = r.id and r.catalogo is not null;
  return imported;
end $$;
revoke all on function public.seed_catalog_points(jsonb) from public, anon;
grant execute on function public.seed_catalog_points(jsonb) to authenticated;
-- Older clients can still import base rows. New clients require the version
-- that persists the documented services, rather than silently dropping them.
create function public.seed_initial_points(points_json jsonb) returns integer
language sql set search_path = '' as $$ select public.seed_catalog_points(points_json) $$;
revoke all on function public.seed_initial_points(jsonb) from public, anon;
grant execute on function public.seed_initial_points(jsonb) to authenticated;

create table public.historial_puntos (
  id bigint generated always as identity primary key,
  punto_id bigint not null, accion text not null,
  fecha timestamptz not null default clock_timestamp(),
  responsable uuid, anterior jsonb, posterior jsonb
);
create index historial_punto_fecha on public.historial_puntos(punto_id, fecha desc);
alter table public.historial_puntos enable row level security;
revoke all on public.historial_puntos from public, anon, authenticated;
grant select on public.historial_puntos to authenticated;
create policy historial_admin on public.historial_puntos for select to authenticated
  using ((select public.is_admin()));

create function private.record_point_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.historial_puntos(punto_id, accion, responsable, anterior, posterior)
    values (coalesce(new.id, old.id), tg_op, auth.uid(), to_jsonb(old), to_jsonb(new));
  return null;
end $$;
revoke all on function private.record_point_change() from public, anon, authenticated;
create trigger puntos_audit after insert or update or delete on public.puntos
  for each row execute function private.record_point_change();

-- Retired records remain available to administrators for review.
drop policy puntos_public_read on public.puntos;
create policy puntos_active_read on public.puntos for select to anon, authenticated using (estado_revision <> 'retirado');
create policy puntos_admin_read on public.puntos for select to authenticated using ((select public.is_admin()));
create policy puntos_anon_visibility on public.puntos as restrictive for select to anon using (estado_revision <> 'retirado');
create policy puntos_user_visibility on public.puntos as restrictive for select to authenticated
  using (estado_revision <> 'retirado' or (select public.is_admin()));
commit;
