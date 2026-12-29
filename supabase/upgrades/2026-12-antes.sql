-- Solo para la base publicada en agosto de 2026. Se detiene si los datos ya cambiaron.
lock table public.puntos in access exclusive mode;
do $$
begin
  if (select md5(string_agg((to_jsonb(p) - array['created_at','updated_at'])::text, '|' order by id))
      from public.puntos p) is distinct from 'cc8d4de7f4443d921d06cdd72a093c93' then
    raise exception 'La base no coincide con la copia revisada; no se aplicó ningún cambio.';
  end if;
end $$;
-- Las políticas equivalentes de 001 y 005 sustituyen a estas.
drop policy "Lectura pública de puntos" on public.puntos;
drop policy "Solo administradores pueden crear puntos" on public.puntos;
drop policy "Solo administradores pueden editar puntos" on public.puntos;
drop policy "Solo administradores pueden eliminar puntos" on public.puntos;
-- Transverso ocupa el ID 20 de una casa de salud; 007 lo repone con el ID 37.
delete from public.puntos where id = 20 and nombre = 'Transverso';
