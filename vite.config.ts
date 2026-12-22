import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** Só em desenvolvimento: recebe as fotos do simulador usadas no guia. */
const fotos = (): Plugin => ({
  name: 'fotos-do-guia',
  apply: 'serve',
  configureServer(s) {
    s.middlewares.use('/__foto', (req, res) => {
      const nome = new URL(req.url ?? '', 'http://x').searchParams.get('nome') ?? '';
      if (req.method !== 'POST' || !/^[a-z0-9-]+$/.test(nome)) { res.statusCode = 400; return res.end(); }
      const partes: Buffer[] = [];
      req.on('data', (p) => partes.push(p));
      req.on('end', async () => {
        await writeFile(resolve('public/guia', `${nome}.webp`), Buffer.from(Buffer.concat(partes).toString().split(',')[1], 'base64'));
        res.end('ok');
      });
    });
  },
});

export default defineConfig({
  base: './',
  plugins: [react(), fotos()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: ['index.html', 'guia.html', 'quimica.html', 'estudos.html'] },
  },
});