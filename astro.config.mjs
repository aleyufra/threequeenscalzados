// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// URL pública del sitio. Cambiala acá (o con la variable SITE_URL) cuando haya dominio propio.
const SITE_URL = process.env.SITE_URL ?? 'https://threequeens.aleyufra.workers.dev';

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  output: 'static',
  // Astro 7 usa por defecto reglas de espacios tipo JSX ('jsx'), que borran el salto de línea
  // entre un texto y un elemento ("complementa la<a>"). Prettier corta líneas asumiendo reglas
  // de HTML, así que usamos la compresión sin pérdida.
  compressHTML: true,
  // URLs sin barra final (/catalogo, /catalogo/zapatilla-x), igual que los links internos.
  // Con build.format 'file' Cloudflare las sirve sin redirecciones (ver wrangler.jsonc).
  trailingSlash: 'never',
  build: {
    format: 'file',
    // El CSS es chico (~10 KB, ~3 KB comprimido): inline evita un request que bloquea el render
    inlineStylesheets: 'always',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/admin'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
