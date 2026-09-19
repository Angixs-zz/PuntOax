import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Only the server adapter reads these values; none use the VITE_ public prefix.
  for (const key of ['OPENAI_API_KEY', 'OPENAI_MODEL', 'ASSISTANT_ALLOWED_ORIGINS']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }
  return {
    plugins: [react(), {
      name: 'puntoax-assistant-dev',
      configureServer(server) {
        server.middlewares.use('/api/chat', async (req, res) => {
          try {
            const { default: handler } = await import('./api/chat.js')
            await handler(req, res)
          } catch {
            if (!res.writableEnded) { res.statusCode = 500; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ error: 'No pudimos atender la consulta. Puedes usar la guía local.' })) }
          }
        })
      },
    }],
    base: '/',
  }
})
