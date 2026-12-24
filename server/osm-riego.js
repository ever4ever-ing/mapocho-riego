const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const cache = new Map();
const CACHE_MS = 15 * 60 * 1000;

export function validarVistaRiego(query) {
  const valores = ['sur', 'oeste', 'norte', 'este', 'zoom'].map(clave => Number(query[clave]));
  if (valores.some(valor => !Number.isFinite(valor))) throw new TypeError('Faltan coordenadas numéricas o zoom.');
  const [sur, oeste, norte, este, zoom] = valores;
  if (sur < -34.5 || norte > -31.5 || oeste < -72.5 || este > -69.5) throw new RangeError('La vista está fuera del área continental de Metropolitana/Valparaíso.');
  if (sur >= norte || oeste >= este) throw new TypeError('Las coordenadas de la vista no son válidas.');
  if (norte - sur > 2.5 || este - oeste > 2.5) throw new RangeError('Acerca el mapa antes de cargar la capa de regadíos.');
  if (zoom < 10) throw new RangeError('Acerca el mapa a zoom 10 o superior.');
  return { sur, oeste, norte, este, zoom };
}

function geometriaLineal(item) {
  const segmentos = item.geometry
    ? [item.geometry.map(p => [p.lat, p.lon])]
    : (item.members || []).filter(m => m.geometry).map(m => m.geometry.map(p => [p.lat, p.lon]));
  return segmentos.filter(puntos => puntos.length > 1);
}

function geometriaPoligonal(item) {
  const segmentos = [];
  if (item.geometry?.length) {
    segmentos.push(item.geometry.map(p => [p.lat, p.lon]));
  } else if (item.members?.length) {
    for (const miembro of item.members.filter(m => m.role === 'outer' && m.geometry)) {
      segmentos.push(miembro.geometry.map(p => [p.lat, p.lon]));
    }
  }
  return segmentos.filter(puntos => puntos.length >= 3);
}

export function normalizarRiegoOSM(datos) {
  const canales = [];
  const regadios = [];
  for (const item of datos.elements || []) {
    const tags = item.tags || {};
    const nombre = tags.name || (tags.waterway === 'canal' ? 'Canal sin nombre' : tags.waterway === 'ditch' ? 'Acequia o zanja' : 'Superficie agrícola');
    if (['canal', 'ditch'].includes(tags.waterway)) {
      for (const [indice, linea] of geometriaLineal(item).entries()) {
        canales.push({ id: `${item.type}-${item.id}-${indice}`, nombre, tipo: tags.waterway, linea });
      }
    }
    if (['farmland', 'orchard', 'greenhouse_horticulture'].includes(tags.landuse)) {
      for (const [indice, poligono] of geometriaPoligonal(item).entries()) {
        regadios.push({ id: `${item.type}-${item.id}-${indice}`, nombre, cultivo: tags.crop || null, poligono });
      }
    }
  }
  return { canales, regadios, fuente: 'OpenStreetMap', advertencia: 'Cobertura comunitaria; no certifica riego ni conectividad con la red afectada.' };
}

export async function consultarRiegoOSM(vista, tiempoPorEndpoint = 50000) {
  const bbox = [vista.sur, vista.oeste, vista.norte, vista.este].join(',');
  const clave = [bbox, vista.zoom].join('|');
  const guardado = cache.get(clave);
  if (guardado && Date.now() - guardado.fecha < CACHE_MS) return guardado.datos;

  const consulta = `[out:json][timeout:${Math.min(45, Math.floor((tiempoPorEndpoint - 1000) / 1000))}];
    (
      way["waterway"~"^(canal|ditch)$"](${bbox});
      relation["waterway"~"^(canal|ditch)$"](${bbox});
      way["landuse"~"^(farmland|orchard|greenhouse_horticulture)$"](${bbox});
      relation["landuse"~"^(farmland|orchard|greenhouse_horticulture)$"](${bbox});
    );
    out tags geom 5000;`;

  let ultimoError;
  for (const endpoint of ENDPOINTS) {
    try {
      const respuesta = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'VigiaHidrico/1.0' },
        body: new URLSearchParams({ data: consulta }),
        signal: AbortSignal.timeout(tiempoPorEndpoint),
      });
      if (!respuesta.ok) throw new Error(`Overpass respondió ${respuesta.status}`);
      const datos = normalizarRiegoOSM(await respuesta.json());
      cache.set(clave, { fecha: Date.now(), datos });
      return datos;
    } catch (error) {
      ultimoError = error;
    }
  }
  throw ultimoError || new Error('No fue posible consultar OpenStreetMap.');
}
