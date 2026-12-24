import { XMLParser, XMLValidator } from 'fast-xml-parser';

const INTERVALO_MS = 15 * 60 * 1000;
const URL_NOTICIAS = new URL('https://news.google.com/rss/search');
URL_NOTICIAS.search = new URLSearchParams({
  q: 'Mapocho contaminación',
  hl: 'es-419',
  gl: 'CL',
  ceid: 'CL:es',
}).toString();

const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: false });
let cache;
let consultaEnCurso;

export function interpretarNoticias(xml) {
  if (xml.length > 1024 * 1024 || /<!DOCTYPE/i.test(xml) || XMLValidator.validate(xml) !== true) {
    throw new Error('El feed de Google Noticias no es válido.');
  }
  const canal = parser.parse(xml)?.rss?.channel;
  if (!canal || typeof canal !== 'object') throw new Error('El feed de Google Noticias no contiene un canal RSS.');
  const elementos = canal.item ? (Array.isArray(canal.item) ? canal.item : [canal.item]) : [];
  const vistos = new Set();
  const noticias = [];

  for (const item of elementos) {
    if (typeof item.title !== 'string' || typeof item.link !== 'string' || typeof item.pubDate !== 'string') continue;
    const fuente = typeof item.source?.['#text'] === 'string' ? item.source['#text'].trim() : '';
    const urlFuente = item.source?.['@_url'];
    const fecha = new Date(item.pubDate);
    let enlace;
    let dominio;
    try {
      enlace = new URL(item.link);
      dominio = new URL(urlFuente).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (!fuente || !item.title.trim() || Number.isNaN(fecha.getTime()) || enlace.protocol !== 'https:' || enlace.hostname !== 'news.google.com' || vistos.has(enlace.href)) continue;
    vistos.add(enlace.href);
    const sufijo = ` - ${fuente}`;
    const titulo = item.title.trim().endsWith(sufijo) ? item.title.trim().slice(0, -sufijo.length) : item.title.trim();
    if (!titulo) continue;
    noticias.push({
      titulo,
      fuente,
      enlace: enlace.href,
      fecha: fecha.toISOString(),
      preferida: ['biobiochile.cl', 'cooperativa.cl'].some(sitio => dominio === sitio || dominio.endsWith(`.${sitio}`)),
    });
  }
  return noticias.sort((a, b) => Number(b.preferida) - Number(a.preferida) || Date.parse(b.fecha) - Date.parse(a.fecha)).slice(0, 30);
}

export async function consultarNoticias() {
  if (cache && Date.now() - Date.parse(cache.actualizado) < INTERVALO_MS) return cache;
  if (!consultaEnCurso) {
    consultaEnCurso = (async () => {
      const respuesta = await fetch(URL_NOTICIAS, {
        headers: { Accept: 'application/rss+xml, application/xml' },
        signal: AbortSignal.timeout(10000),
      });
      if (!respuesta.ok) throw new Error(`Google Noticias respondió ${respuesta.status}.`);
      const noticias = interpretarNoticias(await respuesta.text());
      cache = { actualizado: new Date(Date.now()).toISOString(), noticias };
      return cache;
    })().finally(() => { consultaEnCurso = undefined; });
  }
  return consultaEnCurso;
}

export function segundosRestantes(actualizado) {
  return Math.max(0, Math.floor((Date.parse(actualizado) + INTERVALO_MS - Date.now()) / 1000));
}
