import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// The app runs its own Vite dev server; `bun run dev` starts both and /app/ is passed through to it.
const APP_DEV = 'http://localhost:4322';

export default defineConfig({
  site: 'https://robots.flooper.me',
  trailingSlash: 'always',
  integrations: [sitemap()],
  markdown: { shikiConfig: { themes: { light: 'github-light-high-contrast', dark: 'github-dark' }, defaultColor: false } },
  vite: { server: { proxy: { '/app': { target: APP_DEV, ws: true } } } },
});
