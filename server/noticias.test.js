import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consultarNoticias, interpretarNoticias, segundosRestantes } from './noticias.js';

const feed = `<?xml version="1.0"?>
<rss><channel>
  <item><title>Reporte reciente - Otro medio</title><link>https://news.google.com/rss/articles/otro</link><pubDate>Mon, 14 Dec 2026 12:00:00 GMT</pubDate><source url="https://otro.cl">Otro medio</source></item>
  <item><title>Reporte &amp; agua - BioBioChile</title><link>https://news.google.com/rss/articles/bio</link><pubDate>Sat, 12 Dec 2026 12:00:00 GMT</pubDate><source url="https://www.biobiochile.cl">BioBioChile</source></item>
  <item><title>Duplicado</title><link>https://news.google.com/rss/articles/bio</link><pubDate>Sat, 12 Dec 2026 12:00:00 GMT</pubDate><source url="https://www.biobiochile.cl">BioBioChile</source></item>
  <item><title>Enlace inválido</title><link>https://ejemplo.cl/otro</link><pubDate>Sat, 12 Dec 2026 12:00:00 GMT</pubDate><source url="https://ejemplo.cl">Ejemplo</source></item>
</channel></rss>`;

test('interpreta el RSS, prioriza fuentes y descarta enlaces inválidos o duplicados', () => {
  const noticias = interpretarNoticias(feed);
  assert.deepEqual(noticias.map(noticia => noticia.fuente), ['BioBioChile', 'Otro medio']);
  assert.equal(noticias[0].titulo, 'Reporte & agua');
  assert.equal(noticias[0].fecha, '2026-12-12T12:00:00.000Z');
  assert.throws(() => interpretarNoticias('<rss>'), /no es válido/);
  assert.throws(() => interpretarNoticias('<!DOCTYPE rss><rss/>'), /no es válido/);
});

test('reutiliza la consulta durante 15 minutos y vuelve a intentar después de un error', async t => {
  let ahora = Date.parse('2026-12-24T12:00:00Z');
  let peticiones = 0;
  t.mock.method(Date, 'now', () => ahora);
  t.mock.method(globalThis, 'fetch', async () => {
    peticiones++;
    if (peticiones === 2) return { ok: false, status: 503 };
    return { ok: true, text: async () => feed };
  });

  const [primera, simultanea] = await Promise.all([consultarNoticias(), consultarNoticias()]);
  assert.deepEqual(primera, simultanea);
  assert.equal(peticiones, 1);
  ahora += 14 * 60 * 1000;
  assert.equal(segundosRestantes(primera.actualizado), 60);
  await consultarNoticias();
  assert.equal(peticiones, 1);
  ahora += 60 * 1000;
  await assert.rejects(consultarNoticias(), /503/);
  const nueva = await consultarNoticias();
  assert.equal(peticiones, 3);
  assert.notEqual(nueva.actualizado, primera.actualizado);
});
