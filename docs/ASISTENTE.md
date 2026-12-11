# Asistente PuntOax

El chat empieza como **Guía local**, una búsqueda en el catálogo cargado en el navegador. No se presenta como IA ni envía conversaciones al servidor. Encuentra puntos por región, municipio, gratuidad y servicios registrados; muestra requisitos, horarios registrados y fuentes. No interpreta resultados ni ofrece diagnóstico o tratamiento.

**Activar IA** es una acción explícita. Borra la conversación visible anterior, abre una conversación nueva y explica que las consultas nuevas se envían a OpenAI. No comparte coordenadas, favoritos ni otros datos del navegador. La conversación se mantiene solamente en memoria de la página; cerrar el panel conserva esa memoria, borrar la conversación o salir de la página la elimina. No se escribe en localStorage, cookies o Supabase. No se deben introducir datos personales ni de salud.

## Configuración

Se necesita un entorno Node.js 20 o posterior con `fetch` y un servidor para `/api/chat`.

| Variable | Dónde | Uso |
| --- | --- | --- |
| `OPENAI_API_KEY` | Servidor, secreta | Clave de un proyecto de OpenAI con acceso y saldo para la API. Nunca usar prefijo `VITE_`. |
| `OPENAI_MODEL` | Servidor | Opcional; por defecto `gpt-4.1-mini`. Debe admitir Responses API y salidas estructuradas. |
| `ASSISTANT_ALLOWED_ORIGINS` | Servidor | Opcional; orígenes externos exactos separados por coma, sin barra final. Ejemplo: `https://directorio.example`. |
| `VITE_ASSISTANT_URL` | Compilación del frontend, pública | Opcional; URL HTTPS completa del endpoint cuando la web es estática. Por defecto, `/api/chat` bajo `BASE_URL`. |

En Vercel, publica el repositorio con su función `api/chat.js`, configura las variables secretas en el panel del proyecto y vuelve a desplegar. La regla de navegación de la SPA debe excluir `/api/*`; las solicitudes al chat deben llegar a la función, no a `index.html`. Para desarrollo, el middleware de Vite adapta `/api/chat` al mismo handler: admite `IncomingMessage` sin procesar y `req.body` ya analizado. El handler responde mediante `statusCode`, `setHeader` y `end`, sin requerir Express.

Para hosting estático (por ejemplo GitHub Pages), despliega **el backend por separado** en Vercel u otro servidor Node compatible. Compila la web con `VITE_ASSISTANT_URL=https://backend.example/api/chat`; en ese backend permite únicamente el origen real del frontend en `ASSISTANT_ALLOWED_ORIGINS`. La clave permanece exclusivamente en el backend. Una web estática sin backend conserva toda la Guía local; el chat muestra un error de conexión si se intenta activar IA. Un backend sin clave devuelve `503 AI_NOT_CONFIGURED` y la interfaz pasa a Guía local de forma explícita.

## Datos y límites

La IA usa la misma **copia de referencia** del directorio, formada en el servidor por `src/data/puntos.json` y `src/data/catalogoRecuperado.json` mediante la composición compartida de `src/lib/pointModel.js`. No acepta un catálogo enviado por el cliente y no asume que esta copia esté sincronizada con los cambios de Supabase. El aviso aparece en la interfaz y en cada respuesta de IA. Actualizar la copia y volver a desplegar es necesario para cambiar la información del asistente. Fechas de revisión mayores a 90 días aparecen como pendientes de actualización; incluso los datos recientes requieren confirmación antes de acudir.

OpenAI clasifica la intención y selecciona IDs mediante un esquema JSON estricto. El servidor valida esa selección y construye los textos y enlaces a partir de su catálogo: no muestra texto médico libre, HTML, direcciones web o teléfonos generados por el modelo. Los enlaces de fichas usan `/mapa?punto=ID`. Un ID desconocido o una respuesta incompleta produce un error recuperable. La IA puede equivocarse en la selección de centros o intención; sus resultados necesitan revisión y no equivalen a disponibilidad confirmada.

- Máximo 600 caracteres por consulta, 8 mensajes previos y 12 KB por solicitud.
- Máximo 700 tokens de salida y 4 puntos por respuesta. No hay herramientas de navegación web ni ejecución de código.
- Tiempo máximo del proveedor: 15 segundos; el cliente cancela a los 20 segundos. Cerrar o desmontar el chat aborta su solicitud; el servidor intenta abortar al desconectarse el cliente. Una solicitud ya procesada por el proveedor podría generar costo aun si se cierra el panel.
- Rate limit de 12 solicitudes por minuto e IP **por instancia**; memoria máxima de 5,000 entradas. Es una mitigación de mejor esfuerzo: se reinicia al reciclar la función, no se comparte entre instancias y no reemplaza un límite distribuido.
- CORS permite el mismo host y una lista opcional de orígenes exactos. CORS no autentica clientes ajenos al navegador. El endpoint es público. Para tráfico público elevado, añade rate limit distribuido, protección de abuso y límites de gasto del proveedor.
- No se registran mensajes, claves ni respuestas del proveedor en logs de la aplicación. `Cache-Control: no-store` evita almacenar las respuestas en caché HTTP. `store: false` desactiva el almacenamiento de la respuesta para su recuperación mediante la API; **no promete ausencia total de retención por parte del proveedor**. Revisa la política y controles de datos del proyecto OpenAI antes de producción.

## Accesibilidad y verificación

El componente usa un diálogo modal nativo: trampa de foco e interacción exterior inerte, cierre con Escape, devolución del foco al botón que lo abrió, controles etiquetados, log accesible, estado de carga y respeto a movimiento reducido. Funciona en móvil, permite reintentar y volver a la guía local, y evita solicitudes al abrir el panel o activar IA: el primer envío ocurre al enviar una consulta.

`node --test tests/assistant.test.js` comprueba búsqueda gratuita y por región, fuentes antiguas, guardas médicas, validación de consentimiento/roles/tamaño, IDs desconocidos, límites, privacidad del payload, CORS y respuesta sin clave. No realiza llamadas pagadas. La conexión real con OpenAI requiere una clave configurada y una prueba manual posterior. Evento de apertura desde cualquier página: `window.dispatchEvent(new Event('puntoax:open-assistant'))`.

## Documentación oficial consultada

- [Generación de texto con Responses API](https://developers.openai.com/api/docs/guides/text).
- [Salidas estructuradas y `text.format`](https://developers.openai.com/api/docs/guides/structured-outputs).
- [GPT-4.1 mini: compatibilidad con Responses y salidas estructuradas](https://developers.openai.com/api/docs/models/gpt-4.1-mini). Es el modelo pequeño elegido para esta clasificación limitada; su disponibilidad depende de la cuenta.
- [Controles de datos de la API](https://developers.openai.com/api/docs/guides/your-data).
