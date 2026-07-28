import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

const site = 'https://cidrcalculate.com';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'always',
  vite: {
    plugins: [tailwindcss()],
  },
});
