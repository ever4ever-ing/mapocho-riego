import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { datosMapa } from '../server/mapa.js';

const archivoMapa = 'datos/mapa.json';
const jsonMapa = JSON.stringify(datosMapa);

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'datos-mapa',
      configureServer(server) {
        server.middlewares.use('/' + archivoMapa, (_req, res) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(jsonMapa);
        });
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: archivoMapa, source: jsonMapa });
      },
    },
  ],
  server: { proxy: { '/api': 'http://localhost:3001' } },
});
