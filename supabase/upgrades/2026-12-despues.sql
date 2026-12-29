do $$
begin
  if (select count(*) from public.puntos where estado_revision <> 'retirado') <> 35
    or (select array_agg(id order by id) from public.puntos where estado_revision = 'retirado') is distinct from array[6,18]::bigint[]
    or not exists (select from public.puntos where id = 37 and nombre = 'Transverso')
    or not exists (select from public.puntos where id = 15 and restricciones = 'Solo mujeres y adolescentes')
    or not exists (select from private.admin_users)
  then raise exception 'El resultado no es el esperado; se revierten todos los cambios.';
  end if;
end $$;
