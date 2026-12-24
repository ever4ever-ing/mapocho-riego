import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consultarRiegoOSM, normalizarRiegoOSM, validarVistaRiego } from './osm-riego.js';

test('valida que la vista de riego esté dentro de las regiones soportadas', () => {
  assert.deepEqual(validarVistaRiego({ sur: -33.8, oeste: -71.1, norte: -33.2, este: -70.5, zoom: 11 }), {
    sur: -33.8, oeste: -71.1, norte: -33.2, este: -70.5, zoom: 11,
  });
  assert.throws(() => validarVistaRiego({ sur: -33.8, oeste: -71.1, norte: -33.2, este: -70.5, zoom: 8 }), /zoom 10/);
});

test('normaliza canales y superficies agrícolas sin atribuir riesgo', () => {
  const datos = normalizarRiegoOSM({
    elements: [
      { type: 'way', id: 1, tags: { waterway: 'canal', name: 'Canal prueba' }, geometry: [{ lat: -33, lon: -71 }, { lat: -33.1, lon: -71.1 }] },
      { type: 'way', id: 2, tags: { landuse: 'farmland', crop: 'uva' }, geometry: [{ lat: -33, lon: -71 }, { lat: -33.1, lon: -71 }, { lat: -33.1, lon: -71.1 }] },
    ],
  });

  assert.equal(datos.canales[0].nombre, 'Canal prueba');
  assert.equal(datos.regadios[0].cultivo, 'uva');
  assert.match(datos.advertencia, /no certifica riego/i);
});

test('ajusta el tiempo de consulta Overpass para Netlify y reintenta otros servidores', async t => {
  const consultas = [];
  t.mock.method(globalThis, 'fetch', async (url, opciones) => {
    consultas.push(opciones.body.get('data'));
    if (consultas.length < 3) throw new Error('servidor no disponible');
    return { ok: true, json: async () => ({ elements: [] }) };
  });
  const resultado = await consultarRiegoOSM({ sur: -33.8, oeste: -71.1, norte: -33.2, este: -70.5, zoom: 11 }, 16000);
  assert.equal(consultas.length, 3);
  assert.ok(consultas.every(consulta => consulta.includes('[timeout:15]')));
  assert.deepEqual(resultado.canales, []);
});
