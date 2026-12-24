import { tramos, mediciones, INCIDENTES, ORIGEN, DESTINO } from './datos.js';
import { evaluar, recorrido, LIMITES } from './estado.js';

const tramosPublicados = tramos.filter(t => t.evento !== 'andina');
export const medicionesPublicadas = mediciones.filter(m => tramosPublicados.some(t => t.id === m.tramo));
export const mapa = tramosPublicados.map(t => ({
  ...t,
  evidencia: t.evidencia || 'sin medición',
  estado: evaluar(tramosPublicados, medicionesPublicadas, t.id),
  ruta: recorrido(tramosPublicados, t.id).reverse().map(id => tramosPublicados.find(x => x.id === id).nombre),
  desdeNombre: tramosPublicados.find(x => x.id === t.desde)?.nombre || null,
  haciaNombres: tramosPublicados.filter(x => x.desde === t.id).map(x => x.nombre),
  mediciones: medicionesPublicadas.filter(m => m.tramo === t.id),
  incidentes: INCIDENTES.filter(i => i.tramo === t.id),
}));
const resumen = mapa.reduce((total, tramo) => {
  total[tramo.estado] = (total[tramo.estado] || 0) + 1;
  return total;
}, {});
export const datosMapa = {
  origen: ORIGEN,
  destino: DESTINO,
  origenes: [{ ...ORIGEN, id: 'los-bronces', destino: DESTINO.nombre }],
  destinos: [DESTINO],
  limites: LIMITES,
  resumen,
  ultimaMedicion: medicionesPublicadas.reduce((fecha, m) => m.fecha > fecha ? m.fecha : fecha, ''),
  tramos: mapa,
};
