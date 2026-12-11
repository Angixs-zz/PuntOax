set role anon;
do $$
begin
  if (select count(*) from public.puntos) <> 34 then raise exception 'public directory'; end if;
  begin
    update public.puntos set nombre='Cambio' where id=1;
    raise exception 'anonymous write allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.historial_puntos;
    raise exception 'anonymous history allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$
begin
  if public.is_admin() then raise exception 'unexpected admin'; end if;
  update public.puntos set nombre='Cambio' where id=1;
  if found then raise exception 'ordinary user write allowed'; end if;
  if exists(select from public.historial_puntos) then raise exception 'audit leak'; end if;
  begin
    perform public.seed_catalog_points('[]');
    raise exception 'ordinary user import allowed';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$
begin
  begin
    update public.puntos set estado_revision='confirmado' where id=1;
    raise exception 'confirmed without evidence';
  exception when check_violation then null; end;
  update public.puntos set estado_revision='confirmado', fuente_revision='https://example.org',
    campos_verificados='{horario}', fecha_revision=current_date where id=1;
  update public.puntos set horario='Nuevo horario' where id=1;
  if not exists(select from public.puntos where id=1 and estado_revision='desactualizado')
    then raise exception 'stale confirmation after edit'; end if;
  update public.puntos set estado_revision='retirado' where id=1;
  if not exists(select from public.historial_puntos where responsable=auth.uid() and punto_id=1
    and anterior->>'estado_revision'='desactualizado' and posterior->>'estado_revision'='retirado')
    then raise exception 'missing audit event'; end if;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$ begin
  if exists(select from public.puntos where id=1) then raise exception 'retired point visible'; end if;
end $$;
