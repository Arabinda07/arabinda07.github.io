import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://arabinda07.github.io',
  compressHTML: false,
  integrations: [react()],
});
