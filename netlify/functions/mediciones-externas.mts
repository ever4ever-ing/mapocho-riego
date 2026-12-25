export const config = { path: '/mediciones-externas' };

const CSV_URL = 'https://alertasanitaria.cl/data/mediciones.csv';
// En plena emergencia, una lectura nueva no puede tardar un día en aparecer.
// Estaciones del expediente que corresponden a un tramo del mapa.
const ESTACIONES: Record<string, { tramo: string; punto: string }> = {
  'RM-LA': { tramo: 'mapocho-alto', punto: 'Río Mapocho en Los Almendros' },
  'SF-AYL': { tramo: 'san-francisco', punto: 'Río San Francisco, antes del Yerba Loca' },
};
const CACHE_DURACION_MS = 30 * 60 * 1000;
const CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=300',
  'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=1800, stale-while-revalidate=3600',
};
let cache: { actualizado: number; datos: object[] } | null = null;

function separarCSV(linea: string) {
  const columnas: string[] = [];
  let actual = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const caracter = linea[i];
    if (caracter === '"') {
      if (comillas && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else {
        comillas = !comillas;
      }
    } else if (caracter === ',' && !comillas) {
      columnas.push(actual);
      actual = '';
    } else {
      actual += caracter;
    }
  }
  columnas.push(actual);
  return columnas;
}

function analizarCSV(texto: string) {
  const lineas = texto.split(/\r?\n/).filter(Boolean);
  if (!lineas.length) return [];
  const encabezados = separarCSV(lineas[0]);
  return lineas.slice(1).map(linea => {
    const valores = separarCSV(linea);
    return Object.fromEntries(encabezados.map((encabezado, indice) => [encabezado, valores[indice] ?? '']));
  });
}

function normalizarParametro(parametro: string) {
  const nombre = parametro.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  if (nombre.includes('manganeso') && nombre.includes('total')) return 'manganeso';
  if (nombre.includes('cobre') && nombre.includes('total')) return 'cobre';
  if (nombre.includes('cadmio') && nombre.includes('total')) return 'cadmio';
  if (nombre.includes('arsenico') && nombre.includes('total')) return 'arsénico';
  if (nombre.includes('niquel') && nombre.includes('total')) return 'níquel';
  if (nombre.includes('cobalto') && nombre.includes('total')) return 'cobalto';
  if (nombre.includes('zinc') && nombre.includes('total')) return 'zinc';
  if (nombre.includes('hierro') && nombre.includes('total')) return 'hierro';
  if (nombre.includes('aluminio') && nombre.includes('total')) return 'aluminio';
  return null;
}

export default async function medicionesExternas(request: Request) {
  if (request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  }

  if (cache && Date.now() - cache.actualizado < CACHE_DURACION_MS) {
    return Response.json(cache.datos, {
      headers: CACHE_HEADERS,
    });
  }

  try {
    const respuesta = await fetch(CSV_URL, {
      headers: { 'User-Agent': 'Mapocho-Riego/1.0 (mediciones publicas)' },
      signal: AbortSignal.timeout(10000),
    });
    if (!respuesta.ok) throw new Error(`CSV externo no disponible (${respuesta.status})`);

    const filas = analizarCSV(await respuesta.text());
    const porMuestraYParametro = new Map<string, any>();

    for (const fila of filas) {
      if (!Object.hasOwn(ESTACIONES, fila.estacion)) continue;
      const metal = normalizarParametro(fila.parametro);
      const valor = Number(fila.valor_o_limite);
      if (!metal || !Number.isFinite(valor)) continue;
      const clave = `${fila.estacion}-${fila.fecha_utc}-${fila.muestra}-${metal}`;
      const actual = porMuestraYParametro.get(clave);
      if (!actual || fila.fecha_utc >= actual.fecha_utc) porMuestraYParametro.set(clave, fila);
    }

    const datos = [...porMuestraYParametro.values()].map(fila => {
      const metal = normalizarParametro(fila.parametro);
      const valor = Number(fila.valor_o_limite);
      return {
        externa: true,
        tramo: ESTACIONES[fila.estacion].tramo,
        fecha: fila.fecha_utc.slice(0, 10),
        matriz: 'agua',
        metal,
        valor,
        fuente: 'Expediente SMA, muestreo de Anglo American',
        puntoMuestreo: ESTACIONES[fila.estacion].punto,
        muestra: fila.muestra,
        bajoDeteccion: fila.operador === '<',
        url: /^https:\/\/snifa\.sma\.gob\.cl\//.test(fila.zip) ? fila.zip : null,
      };
    });

    cache = { actualizado: Date.now(), datos };
    return Response.json(datos, {
      headers: CACHE_HEADERS,
    });
  } catch (error) {
    console.error('No se pudieron consultar las mediciones externas:', error instanceof Error ? error.message : error);
    return Response.json({
      error: 'No se pudieron consultar las mediciones externas.',
      fuente: CSV_URL,
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
