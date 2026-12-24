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
  assert.match(mapa.headers['netlify-cdn-cache-control'], /public, durable, s-maxage=3600/);

  const consulta = await consultar('/api/consulta-territorial', { q: 'a' });
  assert.equal(consulta.statusCode, 400);
  assert.equal(consulta.headers['netlify-cdn-cache-control'], undefined);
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
  assert.equal(consulta.headers['netlify-vary'], 'query=q');
  assert.equal(JSON.parse(consulta.body).resultado, 'sin_vinculo_conocido');
});
