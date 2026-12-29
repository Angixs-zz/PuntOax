# Asistente PuntOax

El chat empieza como **Guía local**, una búsqueda en el catálogo cargado en el navegador. No se presenta como IA ni envía conversaciones al servidor. Encuentra puntos por región, municipio, gratuidad y servicios registrados; muestra requisitos, horarios registrados y fuentes. No interpreta resultados ni ofrece diagnóstico o tratamiento.

**Activar IA** es una acción explícita. Borra la conversación visible anterior, abre una conversación nueva y explica que las consultas nuevas se envían a OpenAI. No comparte coordenadas, favoritos ni otros datos del navegador. La conversación se mantiene solamente en memoria de la página; cerrar el panel conserva esa memoria, borrar la conversación o salir de la página la elimina. No se escribe en localStorage, cookies o Supabase. No se deben introducir datos personales ni de salud.

## Configuración

Se necesita Node.js 22.12 o posterior y un servidor para `/api/chat`.

| Variable | Dónde | Uso |
| --- | --- | --- |
| `OPENAI_API_KEY` | Servidor, secreta | Clave de un proyecto de OpenAI con acceso y saldo para la API. Nunca usar prefijo `VITE_`. |
| `OPENAI_MODEL` | Servidor | Opcional; por defecto `gpt-4.1-mini`. Debe admitir Responses API y salidas estructuradas. |
| `ASSISTANT_ALLOWED_ORIGINS` | Servidor | Opcional; orígenes externos exactos separados por coma, sin barra final. Ejemplo: `https://directorio.example`. |
| `VITE_ASSISTANT_URL` | Compilación del frontend, pública | Opcional; URL HTTPS completa del endpoint cuando la web es estática. Por defecto, `/api/chat` bajo `BASE_URL`. |

En Vercel, publica el repositorio con su función `api/chat.js`, configura las variables secretas en el panel del proyecto y vuelve a desplegar. La regla de navegación de la SPA debe excluir `/api/*`; las solicitudes al chat deben llegar a la función, no a `index.html`. Para desarrollo, el middleware de Vite adapta `/api/chat` al mismo handler: admite `IncomingMessage` sin procesar y `req.body` ya analizado. El handler responde mediante `statusCode`, `setHeader` y `end`, sin requerir Express.

Para hosting estático (por ejemplo GitHub Pages), despliega **el backend por separado** en Vercel u otro servidor Node compatible. Compila la web con `VITE_ASSISTANT_URL=https://backend.example/api/chat`; en ese backend permite únicamente el origen real del frontend en `ASSISTANT_ALLOWED_ORIGINS`. La clave permanece exclusivamente en el backend. Una web estática sin backend conserva toda la Guía local; el chat muestra un error de conexión si se intenta activar IA. Un backend sin clave devuelve `503 AI_NOT_CONFIGURED` y la interfaz pasa a Guía local de forma explícita.

## Datos y límites

La IA consulta Supabase desde el servidor usando `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, sin sesión ni permisos administrativos. Usa el mismo modelo público que el navegador, excluye retirados y respeta una base vacía. Configura la misma base en ambos despliegues. Sin conexión **configurada** usa la copia de referencia; si la base configurada falla, ofrece la guía local en vez de atribuir una respuesta a una base que no pudo leer. Cada respuesta de IA identifica su fuente. La guía local recuerda los centros de la conversación para preguntas de seguimiento y solicita aclaración cuando hay varias opciones.

OpenAI clasifica la intención y selecciona IDs mediante un esquema JSON estricto. El servidor valida esa selección y construye los textos y enlaces a partir de su catálogo: no muestra texto médico libre, HTML, direcciones web o teléfonos generados por el modelo. Los enlaces de fichas usan `/mapa?punto=ID`. Un ID desconocido o una respuesta incompleta produce un error recuperable. La IA puede equivocarse en la selección de centros o intención; sus resultados necesitan revisión y no equivalen a disponibilidad confirmada.

- Máximo 600 caracteres por consulta, 8 mensajes previos y 12 KB por solicitud.
- Máximo 700 tokens de salida y 4 puntos por respuesta. No hay herramientas de navegación web ni ejecución de código.
- Tiempo máximo del proveedor: 15 segundos; el cliente cancela a los 20 segundos. Cerrar o desmontar el chat aborta su solicitud; el servidor intenta abortar al desconectarse el cliente. Una solicitud ya procesada por el proveedor podría generar costo aun si se cierra el panel.
- Antes de cada llamada de pago, además del filtro por instancia, el servidor reserva cuota con una operación atómica en Redis REST (Upstash). Configura `UPSTASH_REDIS_REST_URL` (HTTPS) y `UPSTASH_REDIS_REST_TOKEN` **solo en el servidor**; todas las instancias deben compartir la misma base. Se permiten 12 reservas por minuto por origen de red y un máximo común por día UTC. Redis recibe contadores con caducidad y un HMAC diario, no la dirección IP ni el texto del chat. Sin configuración o sin Redis no hay llamada de pago. Solo `npm run dev` permite usar la protección local sin Redis.
- Configura `ASSISTANT_DAILY_BUDGET_USD` y `ASSISTANT_MAX_CALL_USD` (números positivos); el límite diario de llamadas es la parte entera del presupuesto dividida por el costo máximo estimado por llamada. Por ejemplo, `5` y `0.05` permiten 100 reservas, no una promesa de precio. Dimensiona la estimación según el modelo y su tarifa actual, con margen para hasta 64 KiB de solicitud y 700 tokens de salida. Cada intento consume una reserva incluso si se interrumpe. El límite estricto es de llamadas, **no de la factura del proveedor**.
- Al cruzar el 80 % o alcanzar el 100 % se emite `assistant_budget_threshold`. Si defines `ASSISTANT_BUDGET_ALERT_URL` (secreta, HTTPS), se envía allí un POST JSON con `event`, `reserved` y `dailyLimit`; un error de entrega queda registrado sin revelar la URL. Configura también los avisos de facturación y límites disponibles en tu proyecto de OpenAI. CORS no autentica clientes; la cuota global también se aplica a llamadas fuera del navegador.
- No se registran mensajes, claves ni respuestas del proveedor en logs de la aplicación. `Cache-Control: no-store` evita almacenar las respuestas en caché HTTP. `store: false` desactiva el almacenamiento de la respuesta para su recuperación mediante la API; **no promete ausencia total de retención por parte del proveedor**. Revisa la política y controles de datos del proyecto OpenAI antes de producción.

## Consultas urgentes

`src/lib/urgent.js` reconoce por patrones tres situaciones: agresión sexual, posible exposición al VIH (condón roto, relación sin protección, PEP, aguja) y crisis emocional. Responde con textos fijos, teléfonos y fuentes, sin depender del catálogo ni del modelo. Con la IA activada, el navegador no envía esas consultas ni las incluye en el historial posterior; el servidor repite la comprobación antes de llamar al proveedor.

La detección por patrones no reconoce todas las formas de pedir ayuda. Por eso el aviso médico general también menciona las 72 horas. Al cambiar un texto, conserva su fuente y revisa los teléfonos periódicamente. Consultadas el 29 de diciembre de 2026:

- Agresión sexual, urgencia médica y anticoncepción hasta 120 horas: [NOM-046](https://sidof.segob.gob.mx/notas/docFuente/5087256) (6.4.1 y 6.4.2.3) y [Secretaría de Salud](https://www.gob.mx/cms/uploads/attachment/file/267971/DipticoVIOLACION.pdf).
- PEP en las primeras 72 horas: [IMSS, 2021](https://www.imss.gob.mx/sites/all/statics/i2f_news/IMSS.%20Boleti%CC%81n%20545.pdf) y [CDC, 2025](https://www.cdc.gov/hiv/es/prevention/como-prevenir-el-vih-con-el-uso-de-pep.html).
- [Línea de las Mujeres 079, opción 1](https://www.gob.mx/mujeres/prensa/si-vives-violencia-de-genero-no-estas-sola-llama-a-la-linea-de-las-mujeres-079-opcion-1-y-recibe-acompanamiento-integral) (julio de 2026) y [Línea de la Vida](https://www.gob.mx/conasama/articulos/linea-de-la-vida-800-911-2000) (octubre de 2025).

Falta confirmar qué centros de Oaxaca entregan PEP y en qué horario.

## Accesibilidad y verificación

El componente usa un diálogo modal nativo: trampa de foco e interacción exterior inerte, cierre con Escape, devolución del foco al botón que lo abrió, controles etiquetados, log accesible, estado de carga y respeto a movimiento reducido. Funciona en móvil, permite reintentar y volver a la guía local, y evita solicitudes al abrir el panel o activar IA: el primer envío ocurre al enviar una consulta.

`node --test tests/assistant.test.js` comprueba búsqueda gratuita y por región, fuentes antiguas, guardas médicas, validación de consentimiento/roles/tamaño, IDs desconocidos, límites, privacidad del payload, CORS y respuesta sin clave. No realiza llamadas pagadas. La conexión real con OpenAI requiere una clave configurada y una prueba manual posterior. Evento de apertura desde cualquier página: `window.dispatchEvent(new Event('puntoax:open-assistant'))`.

## Documentación oficial consultada

- [Generación de texto con Responses API](https://developers.openai.com/api/docs/guides/text).
- [Salidas estructuradas y `text.format`](https://developers.openai.com/api/docs/guides/structured-outputs).
- [GPT-4.1 mini: compatibilidad con Responses y salidas estructuradas](https://developers.openai.com/api/docs/models/gpt-4.1-mini). Es el modelo pequeño elegido para esta clasificación limitada; su disponibilidad depende de la cuenta.
- [Controles de datos de la API](https://developers.openai.com/api/docs/guides/your-data).
