import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarRiegoOSM, validarVistaRiego } from './osm-riego.js';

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
