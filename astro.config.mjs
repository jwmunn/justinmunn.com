import { defineConfig } from 'astro/config';
import { argv } from 'node:process';

export default defineConfig({
  site: 'https://justinmunn.com',
  base: argv.includes('dev') ? '/justinmunn.com' : '/',
  output: 'static',
  trailingSlash: 'always',
});
