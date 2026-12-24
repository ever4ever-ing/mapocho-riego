import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tramos, mediciones, INCIDENTES, ORIGEN, ORIGEN_ANDINA, DESTINO, DESTINO_ACONCAGUA } from './datos.js';
import { evaluar, evaluarTerritorio, recorrido, ubicarRiesgo, LIMITES } from './estado.js';
import { consultarRiegoOSM, validarVistaRiego } from './osm-riego.js';

const app = express();
const mapa = tramos.map(t => ({
  ...t,
  evidencia: t.evidencia || 'sin medición',
  estado: evaluar(tramos, mediciones, t.id),
  ruta: recorrido(tramos, t.id).reverse().map(id => tramos.find(x => x.id === id).nombre),
  desdeNombre: tramos.find(x => x.id === t.desde)?.nombre || null,
  haciaNombres: tramos.filter(x => x.desde === t.id).map(x => x.nombre),
  mediciones: mediciones.filter(m => m.tramo === t.id),
  incidentes: INCIDENTES.filter(i => i.tramo === t.id),
}));
const resumen = mapa.reduce((total, tramo) => {
  total[tramo.estado] = (total[tramo.estado] || 0) + 1;
  return total;
}, {});
const geocodificacion = new Map();

async function geocodificar(consulta) {
  const cache = geocodificacion.get(consulta.toLowerCase());
  if (cache) return cache;
  const params = new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: 'cl', q: `${consulta}, Chile` });
  const respuesta = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    headers: { 'User-Agent': 'VigiaHidrico/1.0 (consulta territorial de comunas)' },
    signal: AbortSignal.timeout(8000),
  });
  if (!respuesta.ok) throw new Error(`Geocodificador no disponible (${respuesta.status})`);
  const lugares = await respuesta.json();
  const lugar = lugares[0];
  if (!lugar) return null;
  const valor = {
    pos: [Number(lugar.lat), Number(lugar.lon)],
    nombre: lugar.name || consulta,
    descripcion: lugar.display_name,
    fuente: 'OpenStreetMap / Nominatim',
  };
  geocodificacion.set(consulta.toLowerCase(), valor);
  return valor;
}

app.get('/api/mapa', (req, res) => res.json({
  origen: ORIGEN,
  destino: DESTINO,
  origenes: [
    { ...ORIGEN, id: 'los-bronces', destino: DESTINO.nombre },
    { ...ORIGEN_ANDINA, id: 'andina', destino: DESTINO_ACONCAGUA.nombre },
  ],
  destinos: [DESTINO, DESTINO_ACONCAGUA],
  limites: LIMITES,
  resumen,
  ultimaMedicion: mediciones.reduce((fecha, m) => m.fecha > fecha ? m.fecha : fecha, ''),
  tramos: mapa,
}));

app.get('/api/salud', (req, res) => res.json({
  estado: 'ok',
  tramos: mapa.length,
  mediciones: mediciones.length,
}));

app.get('/api/consulta-territorial', async (req, res) => {
  const consulta = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (consulta.length < 2 || consulta.length > 80) {
    return res.status(400).json({ error: 'Ingresa una comuna de entre 2 y 80 caracteres.' });
  }
  const resultado = evaluarTerritorio(mapa, consulta);
  try {
    const ubicacion = await geocodificar(consulta);
    return res.json(ubicacion ? ubicarRiesgo(mapa, resultado, ubicacion) : {
      ...resultado,
      avisoUbicacion: 'No se encontró una ubicación geográfica para este nombre.',
    });
  } catch (error) {
    console.error('No fue posible geocodificar la consulta territorial:', error.message);
    return res.status(503).json({
      ...resultado,
      errorUbicacion: 'La evaluación de la red está disponible, pero el mapa de la zona no pudo cargarse.',
    });
  }
});

app.get('/api/riego-osm', async (req, res) => {
  try {
    const vista = validarVistaRiego(req.query);
    return res.json(await consultarRiegoOSM(vista));
  } catch (error) {
    const estado = error instanceof TypeError || error instanceof RangeError ? 400 : 503;
    return res.status(estado).json({ error: error.message });
  }
});
const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
if (existsSync(dist)) app.use(express.static(dist));
const puerto = process.env.PORT || 3001;
app.listen(puerto, () => console.log('http://localhost:' + puerto));
