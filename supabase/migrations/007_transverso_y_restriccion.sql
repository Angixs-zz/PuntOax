-- Recupera dos datos que solo existían en la base publicada.
begin;
do $$
begin
  -- Una tabla vacía se llena después desde el panel, con estos datos incluidos.
  if not exists (select from public.puntos) then return; end if;

  update public.puntos set restricciones = 'Solo mujeres y adolescentes'
    where id = 15 and municipio = 'Juchitán de Zaragoza' and restricciones is null;

  if not exists (select from public.puntos where id = 37 or lower(btrim(nombre)) = 'transverso') then
    insert into public.puntos (id, nombre, institucion, municipio, direccion, lat, lng,
      region, tipo, coordenada_aproximada, enlace_referencia, catalogo)
    values (37, 'Transverso', 'ViveLibre', 'Oaxaca de Juárez',
      'Vega 121, Centro, 68000 Oaxaca de Juárez, Oaxaca.', 17.0534509, -96.725925421,
      'Oaxaca y zona metropolitana', 'fijo', false, 'https://maps.app.goo.gl/CZ571a7hnGb9bNrY6',
      '{"procedencia":"Directorio editorial PuntOax"}');
    perform setval(pg_get_serial_sequence('public.puntos','id'),
      greatest((select max(id) from public.puntos),
        pg_sequence_last_value(pg_get_serial_sequence('public.puntos','id')::regclass)));
  end if;
end $$;
commit;
