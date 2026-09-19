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

4. Abre `/admin`, inicia sesión y, si la tabla está vacía, usa **Importar puntos de referencia**. El servidor valida la solicitud, conserva los IDs originales y actualiza la secuencia para las siguientes altas.
5. Como alternativa para una instalación nueva, aplica las migraciones `002_seed_puntos.sql`, `003_refresh_verified_point_details.sql` y `004_update_sanidad_detection_point.sql` en orden. No necesitas ejecutar la importación de la interfaz si ya cargaste los datos mediante SQL.
6. Comprueba el directorio y revisa los datos operativos antes de presentarlos como vigentes. La importación no constituye una nueva verificación de horarios, teléfonos o disponibilidad.

La migración `001` puede volver a ejecutarse sin borrar registros. Si la base ya existe, revisa su estructura y respaldo antes de aplicarla: se conserva el contenido, se actualizan los permisos de los objetos administrados y se agregan protecciones de escritura. La tabla existente debe tener una columna `id` con secuencia identity o serial y los campos del directorio. No se migra automáticamente una estructura distinta.

**La migración histórica `002` hace actualizaciones por ID.** Ejecutarla sobre una base en uso puede reemplazar cambios editoriales. Para una tabla existente, aplica únicamente los cambios de esquema que hayas revisado; usa la interfaz para las modificaciones cotidianas.

## Permisos y protección de datos

- `anon` y `authenticated` pueden consultar `public.puntos`.
- Solo una sesión autenticada cuyo UUID figure en `private.admin_users` puede crear, editar o eliminar puntos.
- `private.admin_users` no tiene permisos directos para clientes públicos ni usuarios autenticados. `public.is_admin()` es una función de seguridad definida por el propietario, con búsqueda de objetos restringida y comprobación del usuario de la sesión.
- Las políticas restrictivas de escritura también exigen el permiso de administrador cuando existan políticas permisivas antiguas sobre `puntos`.
- La lista de administradores se mantiene desde un entorno privilegiado. La aplicación no puede concederse este acceso a sí misma.
- Los campos obligatorios y rangos de coordenadas tienen restricciones en la tabla nueva; las marcas de actualización se mantienen mediante un trigger.

Para revocar una cuenta, elimina su UUID de `private.admin_users` desde el editor SQL. La siguiente escritura o llamada a una función protegida se rechazará aunque la sesión siga abierta. No elimines la cuenta de Auth si solo deseas retirar su permiso de administración.

## Importación atómica

El botón llama a `seed_initial_points(points_json)`. La función comprueba permisos, bloquea temporalmente las escrituras de la tabla, verifica que siga vacía, valida campos e identificadores, inserta el lote completo y ajusta la secuencia. Una segunda importación concurrente se rechaza cuando encuentra los datos de la primera. No mezcla registros ni actualiza una tabla poblada.

Los IDs del respaldo se conservan porque enlazan con los metadatos editoriales del directorio. La importación falla si recibe IDs repetidos, coordenadas fuera de rango o campos obligatorios vacíos. No existe un método alternativo desde la interfaz que omita estos controles.

Si el botón informa que no existe la función, revisa la aplicación de `001_schema.sql` y la disponibilidad de la RPC en Supabase. Si indica que la tabla no está vacía, recarga el listado; no borres registros para forzar otra importación.

## Guardar y editar

Durante una escritura se bloquean la selección de otro registro, la eliminación, la importación, el formulario y el cierre de sesión. Esto evita que la respuesta de un guardado descarte otra edición. Los fallos liberan los controles, conservan el formulario cuando es posible y muestran el resultado. Una carga fallida ofrece reintento y no se presenta como una tabla vacía.

No se implementa bloqueo entre administradores de distintas sesiones: si dos personas editan el mismo registro, la última escritura confirmada prevalece. Coordinen modificaciones simultáneas del mismo punto.

## Coordenadas y enlaces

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

La migración y la Edge Function deben comprobarse en una instancia de pruebas antes del despliegue. Casos mínimos:

1. Visitante: puede leer puntos; no puede escribir ni consultar la lista privada de administradores.
2. Usuario autenticado sin permiso: puede leer; CRUD, importación y resolución de enlaces cortos se rechazan.
3. Administrador: puede operar; importar sobre una tabla poblada falla sin cambios.
4. Dos importaciones simultáneas sobre tabla vacía: solo una se completa, con IDs originales y nuevas altas sin colisiones.
5. Un lote inválido: no deja registros parciales.
6. Una redirección hacia un dominio externo, una IP, HTTP o un puerto especial: se rechaza antes de hacer esa solicitud.

Esta actualización prepara los archivos y las pruebas locales. No aplica migraciones, no crea usuarios ni despliega funciones en la instancia remota.
