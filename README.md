# PuntOax

Directorio de puntos de detección de ITS en Oaxaca. Permite encontrar centros, revisar la información registrada, explorar el mapa, guardar opciones y preparar una visita. Diseño adaptable a móvil, tableta y escritorio, con navegación y asistente compartidos.

## Iniciar el proyecto

Requiere Node.js 22.12 o superior.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Abre la dirección que indique Vite, normalmente `http://localhost:5173`. El directorio funciona sin credenciales mediante una **copia de referencia identificada en pantalla**. Esto no confirma que los datos estén vigentes. Si la base configurada responde con cero registros, se respeta esa lista vacía.

```bash
npm test        # pruebas de directorio, coordenadas y asistente
npm run build  # versión de producción en dist/
npm run check  # ESLint (incluye reglas de hooks), pruebas y compilación
npm run test:db # PostgreSQL local: migraciones, importación, historial y RLS
npm run test:quota # Redis local: cuotas concurrentes, alertas y cambio de día
npx playwright install chromium --only-shell
npm run test:browser # recorridos en Chromium
npm run preview
```

Las pruebas de navegador incluyen pantallas de 320, 390 y 430 px, separación del
comparador y el asistente, cambio lista/mapa y una altura reducida de 440 px.
También se comprueban el buscador horizontal a 16 px, las áreas táctiles de 44 px
en controles secundarios y la apertura del mapa desde una ficha.
En modo claro y oscuro se verifica que la página quepa sin desplazamiento
horizontal a 320, 701 y 1280 px y que el foco del teclado sea visible en el enlace activo.
El chat ajusta su tamaño al área visible y deja desplazables los avisos y mensajes,
sin esconder el campo de escritura ni el cierre. La emulación no sustituye una
comprobación final con el teclado de un teléfono real.

`npm run dev` incluye `/api/chat` para probar el asistente. `npm run preview` solo sirve los archivos estáticos: para probar el backend de producción utiliza Vercel o un servidor Node compatible.

La copia de referencia incorpora el catálogo ITS recuperado; consulta [la procedencia y las verificaciones](docs/CATALOGO-RECUPERADO.md). Para verla sin conectar una base, inicia el proyecto sin variables de Supabase.

## Qué incluye

- **Apariencia:** en la cabecera, también en móvil, pulsa el sol (Claro), la luna
  (Oscuro) o el monitor (Automático). Con el teclado, usa Tab para llegar al
  selector y las flechas para cambiar de modo.
  Automático sigue al sistema; la elección se guarda solo en este navegador con
  la clave `puntoax:appearance:v1` y se comparte entre sus pestañas.
  La navegación destaca la página actual con un borde redondeado. Las barras de
  desplazamiento de la página y los paneles siguen el tema elegido. Si el sistema
  fuerza los colores, se usan las barras nativas y el color de resaltado del
  sistema para el borde de la página activa.

- **Inicio:** búsqueda directa, cifras calculadas desde los datos cargados, accesos por región y preguntas frecuentes.
- **Directorio `/mapa`:** búsqueda por palabras sin acentos, filtros de región/sector/acceso, vistas de lista y mapa, fichas completas y enlaces compartibles.
- **Favoritos:** guardados solo en este navegador; acceso en `/mapa?favoritos=1` y borrado desde la guía.
- **Comparación:** hasta tres centros, tabla de horarios/costos/requisitos y descarga de resumen con fuentes.
- **Cercanía:** ubicación opcional, distancias en línea recta y posibilidad de borrar la ubicación de la sesión. No calcula tiempos de viaje.
- **Mapa:** ajuste a resultados, marcadores identificados, vista de todos los puntos, detalles y enlaces a rutas. Los pines aproximados y las ubicaciones registradas de servicios móviles se distinguen explícitamente.
- **Guía `/guia`:** checklist de preparación, explicación de datos y preferencias de privacidad.
- **Investigación `/investigacion`:** distribución calculada desde el directorio cargado, análisis de referencia y fuentes originales.
- **Asistente:** guía local útil sin credenciales e integración de IA activada explícitamente por la persona.
- **Administración `/admin`:** acceso autenticado, validación de permisos, alta/edición/borrado e importación atómica en una tabla vacía.
- Estados de carga, respaldo etiquetado, errores recuperables, navegación por teclado, diálogos accesibles, movimiento reducido y página no encontrada.

## Conectar la base de datos

En `.env.local`, configura las variables públicas de Supabase:

```dotenv
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=tu_clave_publica
```

No uses una clave `service_role`, contraseña de base de datos ni secretos en variables `VITE_`: se incluyen en el navegador. Reinicia Vite después de cambiar variables.

Las migraciones y el procedimiento de administradores están en [docs/ADMINISTRACION.md](docs/ADMINISTRACION.md). La migración `001_schema.sql` permite instalar un proyecto nuevo; antes de aplicarla sobre una base existente hay que revisar su esquema y políticas. **Este cambio de código no ejecuta migraciones ni altera datos remotos.**

Las instalaciones SQL y desde `/admin` conservan el mismo catálogo público, incluidos pruebas, servicios, costo y procedencia. Los datos importados empiezan **pendientes**. El panel registra qué campos se comprobaron, con qué fuente y en qué fecha; el historial es privado. El asistente usa el directorio público de Supabase si su servidor tiene configurada la conexión, y la referencia local si no la tiene.

## Activar IA

La guía local funciona inmediatamente. Para habilitar el proveedor, configura **solo en el servidor**:

```dotenv
OPENAI_API_KEY=tu_clave_del_proveedor
OPENAI_MODEL=gpt-4.1-mini
```

La interfaz explica cuándo una consulta se enviará a OpenAI. El modelo selecciona centros e intenciones; el servidor construye la respuesta desde el catálogo permitido. No se muestran diagnósticos, tratamientos ni enlaces generados libremente. Sin clave, el servidor informa que la IA no está configurada y el chat vuelve a la guía local.

En producción también se requieren Redis REST y el presupuesto diario descritos en [docs/ASISTENTE.md](docs/ASISTENTE.md). Sin ellos no se hacen llamadas pagadas. Las pruebas usan un proveedor simulado y no generan consumo.

## Despliegue

### Vercel

Importa el repositorio con Vite, `npm run build` y salida `dist`. Vercel sirve `api/chat.js` como función Node y las rutas públicas desde `index.html`. Configura allí las variables de Supabase y `OPENAI_API_KEY`; esta última se mantiene fuera del frontend. Los encabezados de seguridad y las rutas están en `vercel.json`.

### GitHub Pages / alojamiento estático

El workflow `.github/workflows/deploy-pages.yml` prueba y compila en cada push a `main`, configura la subruta y ejecuta `scripts/paginas-estaticas.mjs`, que genera una página por ruta (para que `/mapa` y las demás respondan 200), los metadatos para compartir, `404.html` y `sitemap.xml`. Si cambias de dominio, define `SITE_URL` con la dirección completa, terminada en `/`. Configura Pages con GitHub Actions. Los secretos de Supabase son opcionales: sin ellos se publica el modo de referencia.

Pages no ejecuta `/api/chat`. Para usar IA, despliega el backend aparte y configura la variable de compilación `VITE_ASSISTANT_URL` con su URL completa. En ese backend define `ASSISTANT_ALLOWED_ORIGINS` con el origen exacto del frontend. El workflow toma `VITE_ASSISTANT_URL` de las variables de Actions. Sin backend externo, la guía local continúa disponible.

## Datos y privacidad

- El directorio es una selección informativa, no un censo ni una evaluación clínica. La ausencia de datos no implica ausencia de servicio.
- `puntos.json` es una copia de referencia. No se geocodifican centros al abrir la aplicación.
- La ubicación se solicita por acción explícita y queda en memoria, sin almacenarse en favoritos ni enviarse automáticamente al chat. Los mapas externos reciben las solicitudes necesarias para dibujar sus teselas.
- Favoritos guarda únicamente IDs en `localStorage` bajo `puntoax:favorites:v1`. Comparaciones y checklist permanecen en memoria.
- Las conversaciones no se guardan en el navegador; el proveedor de IA tiene sus propias condiciones de tratamiento de datos.
- Las distancias son geodésicas; las ubicaciones registradas de servicios móviles quedan excluidas de la búsqueda del centro fijo más cercano.
- El mapa usa OpenStreetMap con atribución visible. Los enlaces de rutas abren un servicio externo.

## Estructura

```text
src/
  components/       Navegación, mapa, fichas, diálogos y asistente
  context/          Carga compartida del directorio
  hooks/            Favoritos del navegador
  lib/              Datos, filtros, coordenadas y guía local
  pages/            Inicio, guía, investigación y administración
  styles/           Identidad visual, directorio y asistente
  data/             Copia de referencia y fuentes editoriales
api/                Endpoint de IA y validación del servidor
supabase/           Migraciones y resolución protegida de enlaces
scripts/            Geocodificación auxiliar (no se ejecuta al abrir la web)
tests/              Pruebas de comportamiento y validación
docs/               Administración, asistente y catálogo recuperado
```
