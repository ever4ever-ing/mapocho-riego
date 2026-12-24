import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../netlify/functions/api.js';

async function consultar(path, queryStringParameters = null) {
  return handler({
    httpMethod: 'GET',
    path,
    headers: {},
    queryStringParameters,
    requestContext: {},
    body: null,
    isBase64Encoded: false,
  }, {});
}

test('la función de Netlify expone la API Express', async () => {
  const salud = await consultar('/api/salud');
  assert.equal(salud.statusCode, 200);
  assert.equal(JSON.parse(salud.body).estado, 'ok');

  const mapa = await consultar('/api/mapa');
  assert.equal(mapa.statusCode, 200);
  assert.ok(JSON.parse(mapa.body).tramos.length > 0);

  const consulta = await consultar('/api/consulta-territorial', { q: 'a' });
  assert.equal(consulta.statusCode, 400);
});

test('la API solo publica la red del Mapocho', async t => {
  const respuesta = await consultar('/api/mapa');
  const mapa = JSON.parse(respuesta.body);
  assert.ok(mapa.tramos.some(tramo => tramo.id === 'mapocho-alto'));
  assert.ok(mapa.tramos.every(tramo => tramo.evento !== 'andina'));
  assert.deepEqual(mapa.origenes.map(origen => origen.id), ['los-bronces']);
  assert.deepEqual(mapa.destinos, [mapa.destino]);
  assert.doesNotMatch(respuesta.body, /codelco|aconcagua|río blanco/i);

  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => [] }));
  const consulta = await consultar('/api/consulta-territorial', { q: 'Concón' });
  assert.equal(JSON.parse(consulta.body).resultado, 'sin_vinculo_conocido');
});

test('la CDN puede reutilizar el mapa y las vistas válidas de riego', async t => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => ({ elements: [] }) }));

  const mapa = await consultar('/api/mapa');
  assert.match(mapa.headers['netlify-cdn-cache-control'], /durable/);

  const riego = await consultar('/api/riego-osm', {
    sur: '-33.5', oeste: '-71', norte: '-33.4', este: '-70.9', zoom: '12',
  });

  assert.equal(riego.statusCode, 200);
  assert.match(riego.headers['netlify-cdn-cache-control'], /s-maxage=900/);
  assert.equal(riego.headers['netlify-vary'], 'query');

  const invalida = await consultar('/api/riego-osm');
  assert.equal(invalida.statusCode, 400);
  assert.equal(invalida.headers['netlify-cdn-cache-control'], undefined);
});

test('la API de noticias informa fallos y solo almacena respuestas exitosas', async t => {
  let fallo = true;
  t.mock.method(globalThis, 'fetch', async () => fallo
    ? { ok: false, status: 503 }
    : { ok: true, text: async () => '<rss><channel><title>Noticias</title></channel></rss>' });
  t.mock.method(console, 'error', () => {});

  const error = await consultar('/api/noticias');
  assert.equal(error.statusCode, 503);
  assert.equal(error.headers['netlify-cdn-cache-control'], undefined);
  fallo = false;
  const respuesta = await consultar('/api/noticias');
  assert.equal(respuesta.statusCode, 200);
  const segundos = Number(respuesta.headers['netlify-cdn-cache-control'].match(/s-maxage=(\d+)/)?.[1]);
  assert.ok(segundos > 895 && segundos <= 900);
  assert.deepEqual(JSON.parse(respuesta.body).noticias, []);
});
