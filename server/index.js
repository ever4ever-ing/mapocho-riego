import { app } from './app.js';
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(['/aporte', '/noticias'], (req, res) => res.sendFile('index.html', { root: dist }));
}
const puerto = process.env.PORT || 3001;
app.listen(puerto, () => console.log('http://localhost:' + puerto));
