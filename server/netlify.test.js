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
