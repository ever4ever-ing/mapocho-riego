import express from 'express';
import { datosMapa, mapa, medicionesPublicadas } from './mapa.js';
import { evaluarTerritorio, ubicarRiesgo } from './estado.js';
import { consultarRiegoOSM, validarVistaRiego } from './osm-riego.js';
import { consultarNoticias, segundosRestantes } from './noticias.js';

export const app = express();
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
  if (geocodificacion.size >= 256) geocodificacion.delete(geocodificacion.keys().next().value);
  geocodificacion.set(consulta.toLowerCase(), valor);
  return valor;
}

app.get('/api/mapa', (req, res) => res.set(
  'Netlify-CDN-Cache-Control', 'public, durable, s-maxage=86400',
).json(datosMapa));

app.get('/api/salud', (req, res) => res.json({
  estado: 'ok',
  tramos: mapa.length,
  mediciones: medicionesPublicadas.length,
}));

app.get('/api/noticias', async (req, res) => {
  try {
    const datos = await consultarNoticias();
    return res.set('Netlify-CDN-Cache-Control', `public, durable, s-maxage=${segundosRestantes(datos.actualizado)}`)
      .set('Cache-Control', 'public, max-age=0, must-revalidate').json(datos);
  } catch (error) {
    console.error('No fue posible consultar Google Noticias:', error);
    return res.status(503).json({ error: 'No fue posible cargar las noticias. Inténtalo más tarde.' });
  }
});

app.get('/api/consulta-territorial', async (req, res) => {
  res.set('Netlify-Vary', 'query=q');
  const consulta = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (consulta.length < 2 || consulta.length > 80) {
    return res.status(400).json({ error: 'Ingresa una comuna de entre 2 y 80 caracteres.' });
  }
  const resultado = evaluarTerritorio(mapa, consulta);
  try {
    const ubicacion = await geocodificar(consulta);
    return res.set('Netlify-CDN-Cache-Control', 'public, durable, s-maxage=3600')
      .json(ubicacion ? ubicarRiesgo(mapa, resultado, ubicacion) : {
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
  res.set('Netlify-Vary', 'query');
  try {
    const vista = validarVistaRiego(req.query);
    const datos = await consultarRiegoOSM(vista, app.locals.tiempoConsultaRiego);
    return res.set(
      'Netlify-CDN-Cache-Control', 'public, durable, s-maxage=900, stale-while-revalidate=3600',
    ).set('Cache-Control', 'public, max-age=60').json(datos);
  } catch (error) {
    const estado = error instanceof TypeError || error instanceof RangeError ? 400 : 503;
    return res.status(estado).json({ error: error.message });
  }
});
