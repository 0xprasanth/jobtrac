import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4175'
export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL, serviceWorkers: 'block', trace: 'retain-on-failure' },
  webServer: {
    command:
      'pnpm exec vite build --outDir .playwright-dist && pnpm exec vite preview --outDir .playwright-dist --host 127.0.0.1 --port 4175 --strictPort',
    url: baseURL,
    env: {
      VITE_SUPABASE_URL: 'https://jobtrac.invalid',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
    },
    reuseExistingServer: false,
  },
})
