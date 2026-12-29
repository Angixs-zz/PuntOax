# Administración de PuntOax

La consulta pública puede mostrar el directorio de referencia cuando no hay conexión. La administración requiere una base Supabase configurada, una sesión válida y un usuario registrado expresamente como administrador. No utiliza la copia de referencia para simular registros guardados.

## Preparar un proyecto nuevo

1. Crea el proyecto Supabase y configura su URL y clave **pública** en `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Nunca coloques `service_role`, claves secretas ni contraseñas de PostgreSQL en variables `VITE_*`.
2. Revisa y ejecuta `supabase/migrations/001_schema.sql` con el propietario de la base de datos, mediante el editor SQL de Supabase o tu proceso habitual de migraciones. El archivo crea las tablas, permisos, políticas y funciones; no contiene credenciales ni agrega administradores.
3. Crea tu cuenta desde la administración de usuarios de Supabase Auth. Copia su UUID y registra el acceso desde el editor SQL, sustituyendo el ejemplo:

   ```sql
   insert into private.admin_users (user_id)
   values ('UUID-DEL-USUARIO-DE-SUPABASE-AUTH')
   on conflict (user_id) do nothing;
   ```

4. **Instalación con el panel:** después de `001`, aplica `005_review.sql`, `006_reconcile_catalog.sql` y `007_transverso_y_restriccion.sql` (omite las semillas históricas `002`–`004`). Abre `/admin`, inicia sesión y, en la tabla vacía, pulsa **Importar puntos de referencia**.
5. **Instalación con SQL:** en un proyecto nuevo, aplica `001` a `007` en orden. `006` reconoce la semilla histórica intacta, incorpora el catálogo actual y marca como retiradas las dos fichas históricas sin borrarlas. El resultado público de ambos procedimientos son las mismas 35 fichas.
6. Comprueba el directorio y revisa los datos operativos antes de presentarlos como vigentes. La importación no constituye una nueva verificación de horarios, teléfonos o disponibilidad.

**Base en uso:** respalda y revisa el esquema y las políticas; aplica únicamente migraciones pendientes, una vez y en orden. Si ya tienes el esquema `001`, revisa `005` y `006` en pruebas antes de publicar el nuevo panel. No vuelvas a ejecutar `001` después de `005`. La conciliación compara los campos de las 19 filas históricas, excepto sus marcas temporales. En una base personalizada no se insertan centros ausentes ni se sobrescriben datos centrales: solo se completan metadatos faltantes de filas que coinciden exactamente con la copia de referencia. Revisa las diferencias restantes desde el panel.

**La migración histórica `002` hace actualizaciones por ID.** Ejecutarla sobre una base en uso puede reemplazar cambios editoriales. Para una tabla existente, aplica únicamente los cambios de esquema que hayas revisado; usa la interfaz para las modificaciones cotidianas.

### Actualizar la base publicada en agosto de 2026

**Aplicada el 29 de diciembre de 2026.** Se conserva como registro; el script rechaza la base ya actualizada.

Esa base es anterior a `001`: sus nombres y horarios no coinciden con la semilla histórica y el ID 20 pertenece a Transverso, así que `006` por sí sola no la concilia. Genera la actualización completa con:

```sh
node scripts/actualizacion-produccion.mjs > /tmp/actualizacion.sql
```

El script no se conecta a ninguna base. El SQL aplica todo en una sola transacción: se detiene si los 20 registros difieren de la copia revisada y se revierte si el resultado no son 35 fichas públicas, con la 6 y la 18 retiradas. Transverso pasa del ID 20 al 37. Descarga un respaldo antes de ejecutarlo; es de un solo uso.

El workflow `comprobar-base.yml` consulta la base cada dos días y falla si no responde. GitHub puede desactivar las tareas programadas de un repositorio público sin actividad; si ocurre, reactívala en Actions.

## Permisos y protección de datos

- `anon` y `authenticated` pueden consultar `public.puntos`.
- Solo una sesión autenticada cuyo UUID figure en `private.admin_users` puede crear, editar o eliminar puntos.
- `private.admin_users` no tiene permisos directos para clientes públicos ni usuarios autenticados. `public.is_admin()` es una función de seguridad definida por el propietario, con búsqueda de objetos restringida y comprobación del usuario de la sesión.
- Las políticas restrictivas de escritura también exigen el permiso de administrador cuando existan políticas permisivas antiguas sobre `puntos`.
- La lista de administradores se mantiene desde un entorno privilegiado. La aplicación no puede concederse este acceso a sí misma.
- Los campos obligatorios y rangos de coordenadas tienen restricciones en la tabla nueva; las marcas de actualización se mantienen mediante un trigger.

Para revocar una cuenta, elimina su UUID de `private.admin_users` desde el editor SQL. La siguiente escritura o llamada a una función protegida se rechazará aunque la sesión siga abierta. No elimines la cuenta de Auth si solo deseas retirar su permiso de administración.

## Importación atómica

El botón llama a `seed_catalog_points(points_json)`. El servidor comprueba permisos, bloquea las escrituras, exige una tabla vacía, valida las filas y conserva IDs, secuencia y metadatos en una sola transacción. Un panel nuevo con un esquema anterior falla explícitamente en lugar de importar una copia incompleta.

Los IDs del respaldo se conservan porque enlazan con los metadatos editoriales del directorio. La importación falla si recibe IDs repetidos, coordenadas fuera de rango o campos obligatorios vacíos. No existe un método alternativo desde la interfaz que omita estos controles.

Si no existe la función, comprueba `005_review.sql` y la disponibilidad de la RPC en Supabase. Si la tabla no está vacía, recarga el listado; no borres registros para forzar otra importación.

## Guardar y editar

Durante una escritura se bloquean la selección de otro registro, la eliminación, la importación, el formulario y el cierre de sesión. Esto evita que la respuesta de un guardado descarte otra edición. Los fallos liberan los controles, conservan el formulario cuando es posible y muestran el resultado. Una carga fallida ofrece reintento y no se presenta como una tabla vacía.

Las ediciones y eliminaciones comprueban la versión (`updated_at`) leída. Si otra sesión modificó la ficha, recarga el listado, revisa sus cambios y vuelve a editar.

**Revisión:** edita las pruebas, servicios y costo cuando corresponda. Para confirmar, registra una fuente HTTP(S), una fecha no futura y los campos realmente comprobados. La fecha editorial heredada se conserva aparte y no confirma toda la ficha. «Desactualizado» mantiene visible el registro con su estado; «Retirado» lo oculta al público sin borrarlo. El historial registra altas, ediciones y bajas desde `005`, con valores anteriores/posteriores, fecha y UUID del responsable obtenido de la sesión. Las operaciones de mantenimiento sin sesión quedan identificadas como tales. Solo los administradores pueden leer el historial; el cliente no puede escribirlo.

**Diagnóstico del directorio:** el navegador emite `puntoax:directory-load` con `{result, count}` por intento de carga. `live` indica éxito, `reference_only` el modo local intencionado, `fallback_configuration` una configuración inválida y `fallback_error` un fallo de consulta. Los dos últimos generan un aviso en consola. Por defecto, los contadores duran lo que la página y no envían telemetría.

En Vercel, `VITE_DIRECTORY_METRICS=1` en compilación y servidor activa el recuento central: agrupa los eventos `directory_load` por `result` en los logs del alojamiento. Se envía solo una de esas cuatro categorías al mismo origen, sin credenciales ni referente HTTP. El handler no registra la petición, el texto buscado, errores en bruto, coordenadas, identificadores ni datos sanitarios. Los logs de acceso de la infraestructura se configuran aparte. Deja el indicador vacío en alojamiento estático sin endpoint.

## Coordenadas y enlaces

Si cambias los datos de una ficha confirmada sin actualizar la evidencia de revisión, la base la marca como **desactualizada**. La comprobación anterior permanece en el historial. Tras verificar el cambio, registra la fuente y los campos revisados y vuelve a confirmar.

- Solo se aceptan enlaces HTTPS de los dominios autorizados de Google Maps, sin credenciales ni puertos especiales.
- Un pin específico o consulta con coordenadas proporciona una ubicación explícita; revísala antes de guardar.
- Un enlace con `@lat,lng` puede indicar únicamente el centro de la cámara. La interfaz mantiene esa ubicación como **aproximada** y solicita su comprobación.
- Un enlace de ruta puede contener un origen y varios destinos, por lo que no se utiliza como pin de un establecimiento.
- La búsqueda por dirección usa Nominatim/OpenStreetMap, restringida a México, y siempre devuelve una ubicación aproximada. Envía la dirección escrita a ese proveedor únicamente cuando se presiona el botón correspondiente.
- Puedes corregir el punto con los campos de coordenadas o con el mapa. Desmarca la aproximación solo después de confirmar el lugar.

Los enlaces cortos requieren desplegar `supabase/functions/resolve-map-link/index.ts` en tu proyecto. La función verifica `is_admin()` y valida el destino de **cada** redirección antes de solicitarlo; admite hasta cinco saltos y usa un límite total de diez segundos para las solicitudes de resolución. Nunca utiliza `service_role`. Si el enlace no se puede resolver, usa uno completo o marca la ubicación manualmente.

## Verificación

La suite local se ejecuta con:

```sh
node --test tests/coordinates.test.js
```

Cubre dominios permitidos, dominios engañosos, protocolo, credenciales, puertos, rangos, coordenadas cero, diferencias entre pin y cámara, rutas ambiguas, escapes malformados y respuestas de geocodificación. Los proveedores están simulados: no envía consultas externas.

`npm run test:db` crea un clúster PostgreSQL desechable en Linux (requiere `pg_config`, binarios del servidor y un usuario sin privilegios de root). Ejecuta ambas instalaciones y comprueba su equivalencia, conservación de una edición, restricciones de revisión, historial y RLS. Simula el contrato mínimo de Supabase Auth; la autenticación de extremo a extremo y la Edge Function se comprueban en una instancia de pruebas antes del despliegue. Casos mínimos:

1. Visitante: puede leer puntos; no puede escribir ni consultar la lista privada de administradores.
2. Usuario autenticado sin permiso: puede leer; CRUD, importación y resolución de enlaces cortos se rechazan.
3. Administrador: puede operar; importar sobre una tabla poblada falla sin cambios.
4. Dos importaciones simultáneas sobre tabla vacía: solo una se completa, con IDs originales y nuevas altas sin colisiones.
5. Un lote inválido: no deja registros parciales.
6. Una redirección hacia un dominio externo, una IP, HTTP o un puerto especial: se rechaza antes de hacer esa solicitud.

Esta actualización prepara los archivos y las pruebas locales. No aplica migraciones, no crea usuarios ni despliega funciones en la instancia remota.
