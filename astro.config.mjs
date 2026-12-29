// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_BASE lets the same source build the staging copy under /preview/.
// The live site is the org's root Pages site, so its base is '/'.
const base = process.env.SITE_BASE || '/';

export default defineConfig({
  site: 'https://accountech-ai.github.io',
  base,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    sitemap({
      // the hand-made pages in public/ (checkin, rsvp) never reach the sitemap; admin is noindex, ey only forwards
      filter: (page) => !/\/(admin|ey)\//.test(page),
    }),
  ],
  devToolbar: { enabled: false },
});
