import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  use: { baseURL: 'http://127.0.0.1:4179' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4179 --strictPort',
    url: 'http://127.0.0.1:4179',
    env: { VITE_SUPABASE_URL: 'https://puntoax-test.invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', OPENAI_API_KEY: '', VITE_DIRECTORY_METRICS: '' },
  },
})
