import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { copyFileSync, readdirSync, readFileSync } from 'node:fs';

const general = JSON.parse(readFileSync(new URL('./src/content/ajustes/general.json', import.meta.url), 'utf8'));

// Copia el panel de edición (Decap CMS) a /admin para no depender de un CDN externo.
const panel = {
  name: 'panel-cms',
  hooks: {
    'astro:config:setup': () => {
      const dir = new URL('./node_modules/decap-cms/dist/', import.meta.url);
      for (const f of readdirSync(dir)) {
        if (f.endsWith('decap-cms.js')) copyFileSync(new URL(f, dir), new URL(`./public/admin/${f}`, import.meta.url));
      }
    },
  },
};

export default defineConfig({
  site: process.env.SITE_URL || 'https://drairiabusto.es',
  trailingSlash: 'always',
  integrations: [panel, ...(general.sitio_publico ? [sitemap()] : [])],
});
