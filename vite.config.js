import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // The Node adapter also needs the public directory settings; all provider
  // credentials remain unprefixed and are never exposed by Vite to the client.
  for (const key of [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'OPENAI_API_KEY',
    'OPENAI_MODEL',
    'ASSISTANT_ALLOWED_ORIGINS',
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
    'ASSISTANT_DAILY_BUDGET_USD',
    'ASSISTANT_MAX_CALL_USD',
    'ASSISTANT_BUDGET_ALERT_URL',
  ]) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }
  return {
    plugins: [
      react(),
      {
        name: 'puntoax-assistant-dev',
        configureServer(server) {
          process.env.ASSISTANT_LOCAL_DEV = '1'
          if (env.VITE_DIRECTORY_METRICS === '1') {
            process.env.VITE_DIRECTORY_METRICS = '1'
            server.middlewares.use('/api/directory-metric', async (req, res) => {
              const { default: handler } = await import('./api/directory-metric.js')
              handler(req, res)
            })
          }
          server.middlewares.use('/api/chat', async (req, res) => {
            try {
              const { default: handler } = await import('./api/chat.js')
              await handler(req, res)
            } catch {
              if (!res.writableEnded) {
                res.statusCode = 500
                res.setHeader('Content-Type', 'application/json')
                res.end(
                  JSON.stringify({
                    error: 'No pudimos atender la consulta. Puedes usar la guía local.',
                  }),
                )
              }
            }
          })
        },
      },
    ],
    base: '/',
  }
})
