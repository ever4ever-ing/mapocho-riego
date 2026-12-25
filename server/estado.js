// NCh 1333, agua de riego (mg/L). Verificar contra el texto oficial.
export const LIMITES = { manganeso:0.2, cobre:0.2, cadmio:0.01, 'arsénico':0.1, 'níquel':0.2, cobalto:0.05, zinc:2, hierro:5, aluminio:5 };

export function recorrido(tramos, id) {
  const porId = new Map(tramos.map(t => [t.id, t]));
  const ruta = [], vistos = new Set();
  for (let t = porId.get(id); t && !vistos.has(t.id); t = porId.get(t.desde)) { vistos.add(t.id); ruta.push(t.id); }
  return ruta;
}

export function evaluar(tramos, mediciones, id, origen = 'san-francisco') {
  if (tramos.find(t => t.id === id)?.contexto) return 'gris';
  const tramo = tramos.find(t => t.id === id);
  if (tramo?.incidente) return 'rojo';
  const conectado = recorrido(tramos, id).includes(tramo?.evento === 'andina' ? 'rio-blanco' : origen);
  const ultimas = new Map(); // última medición por matriz y metal
  for (const m of mediciones.filter(m => m.tramo === id).sort((a, b) => a.fecha.localeCompare(b.fecha))) ultimas.set(m.matriz + m.metal, m);
  const de = matriz => [...ultimas.values()].filter(m => m.matriz === matriz);
  const agua = de('agua');
  if (agua.some(m => m.valor > LIMITES[m.metal])) return 'rojo';
  if (!conectado) return 'gris';
  if (!agua.length) return 'naranjo';
  // Verde exige todos los metales en agua, más suelo y vegetal marcados como conformes.
  const completo = Object.keys(LIMITES).every(k => ultimas.has('agua' + k));
  const ok = matriz => de(matriz).length > 0 && de(matriz).every(m => m.conforme === true);
  return completo && ok('suelo') && ok('vegetal') ? 'verde' : 'amarillo';
}

export const normalizarLugar = valor => valor.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const GRAVEDAD = ['rojo', 'naranjo', 'amarillo', 'verde', 'gris'];

export function evaluarTerritorio(tramos, consulta) {
  const lugar = normalizarLugar(consulta);
  const vinculados = tramos.filter(tramo => !tramo.contexto && tramo.comunas.some(comuna => normalizarLugar(comuna) === lugar));

  if (!vinculados.length) {
    return {
      consulta: consulta.trim(),
      resultado: 'sin_vinculo_conocido',
      titulo: 'Sin conexión conocida con el río',
      detalle: 'Ningún cauce afectado de esta red cruza o riega la comuna. No equivale a agua segura: confirma el origen exacto del riego.',
      tramos: [],
      recomendacion: 'Verifica el canal, pozo o fuente exacta de riego y conserva la trazabilidad del cultivo.',
      confianza: 'moderada para ubicación',
    };
  }

  const medidos = vinculados.filter(tramo => tramo.estado === 'rojo');
  const incidentes = vinculados.filter(tramo => tramo.incidente);
  return {
    consulta: consulta.trim(),
    resultado: incidentes.length ? 'incidente_verificado' : medidos.length ? 'implicacion_posible_medicion' : 'implicacion_posible',
    titulo: incidentes.length
      ? 'Incidente ambiental oficial en la cuenca'
      : medidos.length ? 'Zona comprometida: metales sobre el límite de riego' : 'Zona en riesgo: conectada al río contaminado',
    detalle: incidentes.length
      ? 'La comuna figura en un tramo con un incidente ambiental fiscalizado. Esto no equivale, por sí solo, a una excedencia medida ni a contaminación confirmada de una cosecha.'
      : medidos.length
        ? `${medidos.map(tramo => tramo.nombre).join(' y ')}: metales sobre el límite de riego en la última medición.`
        : 'Un cauce conectado al río contaminado cruza o riega la comuna. No supera el límite o aún no tiene medición propia.',
    tramos: [...vinculados].sort((a, b) => GRAVEDAD.indexOf(a.estado) - GRAVEDAD.indexOf(b.estado)).map(({ id, nombre, tipo, estado }) => ({ id, nombre, tipo, estado })),
    recomendacion: 'Solicita el origen exacto del agua y análisis verificables del lote. No se debe inferir la condición del alimento solo por la comuna.',
    confianza: 'baja',
  };
}

const RAD = Math.PI / 180;
const EARTH_KM = 6371;

function distanciaKm(a, b) {
  const dLat = (b[0] - a[0]) * RAD;
  const dLon = (b[1] - a[1]) * RAD;
  const lat1 = a[0] * RAD;
  const lat2 = b[0] * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

function puntoCercanoEnSegmento(origen, a, b) {
  const latCos = Math.cos(origen[0] * RAD);
  const px = (origen[1] - a[1]) * latCos;
  const py = origen[0] - a[0];
  const vx = (b[1] - a[1]) * latCos;
  const vy = b[0] - a[0];
  const factor = Math.max(0, Math.min(1, (px * vx + py * vy) / (vx * vx + vy * vy || 1)));
  return [a[0] + factor * vy, a[1] + factor * (b[1] - a[1])];
}

export function ubicarRiesgo(tramos, resultado, ubicacion) {
  let masCercano = null;
  for (const tramo of tramos.filter(t => !t.contexto && ['rojo', 'naranjo'].includes(t.estado))) {
    for (let i = 1; i < tramo.linea.length; i += 1) {
      const punto = puntoCercanoEnSegmento(ubicacion.pos, tramo.linea[i - 1], tramo.linea[i]);
      const distancia = distanciaKm(ubicacion.pos, punto);
      if (!masCercano || distancia < masCercano.distanciaKm) {
        masCercano = { distanciaKm: distancia, punto, tramo: { id: tramo.id, nombre: tramo.nombre, estado: tramo.estado } };
      }
    }
  }

  if (!masCercano) return { ...resultado, ubicacion };
  return {
    ...resultado,
    ubicacion,
    distanciaRiesgo: {
      km: Math.round(masCercano.distanciaKm * 10) / 10,
      punto: masCercano.punto,
      tramo: masCercano.tramo,
    },
  };
}
