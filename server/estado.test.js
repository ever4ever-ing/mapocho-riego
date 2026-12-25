import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tramos, mediciones } from './datos.js';
import { evaluar, evaluarTerritorio, recorrido, ubicarRiesgo } from './estado.js';

test('excedencia pinta rojo', () => assert.equal(evaluar(tramos, mediciones, 'mapocho-alto'), 'rojo'));
test('aguas abajo sin muestra es naranjo', () => assert.equal(evaluar(tramos, mediciones, 'mapocho-bajo'), 'naranjo'));
test('la ruta modelada llega hasta la desembocadura', () => {
  assert.equal(recorrido(tramos, 'maipo-bajo').at(-1), 'san-francisco');
  assert.equal(evaluar(tramos, mediciones, 'maipo-bajo'), 'naranjo');
});
test('sin conexión ni datos es gris', () => assert.equal(evaluar([{ id: 'x', desde: null }], [], 'x'), 'gris'));
test('un solo metal en norma no da verde', () => {
  const m = [{ tramo: 'mallarauco', fecha: '2026-12-23', matriz: 'agua', metal: 'manganeso', valor: 0.1 }];
  assert.equal(evaluar(tramos, m, 'mallarauco'), 'amarillo');
});

test('consulta territorial reconoce acentos y puede indicar riesgo posible', () => {
  const mapa = tramos.map(t => ({ ...t, estado: evaluar(tramos, mediciones, t.id) }));
  assert.equal(evaluarTerritorio(mapa, 'Peñaflor').resultado, 'implicacion_posible');
  assert.equal(evaluarTerritorio(mapa, 'LO BARNECHEA').resultado, 'implicacion_posible_medicion');
});

test('consulta territorial desconocida no declara seguridad', () => {
  const resultado = evaluarTerritorio(tramos, 'Tiltil');
  assert.equal(resultado.resultado, 'sin_vinculo_conocido');
  assert.match(resultado.titulo, /sin conexión conocida/i);
  assert.match(resultado.detalle, /no equivale a agua segura/i);
  assert.match(resultado.detalle, /confirma el origen exacto/i);
  assert.equal(resultado.tramos.length, 0);
});

test('ubicación territorial calcula distancia al riesgo más cercano', () => {
  const mapa = tramos.map(t => ({ ...t, estado: 'naranjo' }));
  const resultado = ubicarRiesgo(mapa, evaluarTerritorio(mapa, 'Tiltil'), {
    pos: [-33.0852808, -70.9293877], nombre: 'Tiltil',
  });
  assert.equal(resultado.ubicacion.nombre, 'Tiltil');
  assert.ok(resultado.distanciaRiesgo.km > 15);
  assert.equal(resultado.distanciaRiesgo.tramo.estado, 'naranjo');
});

test('ríos OSM conservan más de cuatro mil nodos de alta precisión', () => {
  const puntos = tramos.filter(t => t.evidenciaGeometria === 'OSM').reduce((total, t) => total + t.linea.length, 0);
  assert.ok(puntos > 4000);
});

test('perfiles elevan desde origen hasta desembocadura y no inventan caudal', () => {
  assert.deepEqual(tramos.find(t => t.id === 'san-francisco').perfilElevacion.slice(0, 1), [3469]);
  assert.equal(tramos.find(t => t.id === 'maipo-bajo').perfilElevacion.at(-1), 0);
  assert.ok(tramos.every(t => t.caudal === null));
});

test('esteros de contexto quedan sin vinculación automática al riesgo', () => {
  const esteros = tramos.filter(t => t.tipo === 'estero' && t.contexto);
  assert.ok(esteros.length >= 4);
  assert.ok(esteros.every(t => evaluar(tramos, mediciones, t.id) === 'gris'));
  assert.ok(esteros.every(t => t.linea.length > 50));
  assert.ok(esteros.every(t => t.perfilElevacion.length === 0));
  assert.equal(evaluarTerritorio(tramos, 'Tiltil').resultado, 'sin_vinculo_conocido');
});

test('canal San Carlos y otros canales principales están cargados como contexto OSM', () => {
  const ids = ['san-carlos', 'santa-marta', 'huidobro', 'la-florida', 'puangue'];
  const canales = ids.map(id => tramos.find(t => t.id === id));
  assert.ok(canales.every(Boolean));
  assert.ok(canales.every(t => t.contexto && t.evidenciaGeometria === 'OSM' && evaluar(tramos, mediciones, t.id) === 'gris'));
});

test('incidente Andina se modela separado del evento Mapocho', () => {
  const blanco = tramos.find(t => t.id === 'rio-blanco');
  const aconcagua = tramos.find(t => t.id === 'aconcagua-bajo');
  assert.equal(evaluar(tramos, mediciones, blanco.id), 'rojo');
  assert.equal(evaluar(tramos, mediciones, aconcagua.id), 'naranjo');
  assert.ok(recorrido(tramos, aconcagua.id).includes(blanco.id));
  assert.ok(!recorrido(tramos, aconcagua.id).includes('san-francisco'));
  const territorio = evaluarTerritorio(tramos.map(t => ({ ...t, estado: evaluar(tramos, mediciones, t.id) })), 'Los Andes');
  assert.equal(territorio.resultado, 'incidente_verificado');
  assert.match(territorio.detalle, /no equivale.*excedencia medida/i);
});

test('las mediciones oficiales de canales definen su estado', () => {
  assert.equal(evaluar(tramos, mediciones, 'las-mercedes'), 'rojo');
  assert.equal(evaluar(tramos, mediciones, 'san-francisco'), 'rojo');
  assert.equal(evaluar(tramos, mediciones, 'mallarauco'), 'amarillo');
});

test('toda comuna que el Mapocho bordea o riega recibe aviso', () => {
  const mapa = tramos.map(t => ({ ...t, estado: evaluar(tramos, mediciones, t.id) }));
  for (const comuna of ['Lo Barnechea', 'Vitacura', 'Las Condes', 'La Reina', 'Huechuraba', 'Providencia', 'Recoleta',
    'Independencia', 'Santiago', 'Renca', 'Quinta Normal', 'Cerro Navia', 'Pudahuel', 'Maipú', 'Padre Hurtado',
    'Peñaflor', 'Talagante', 'El Monte', 'Curacaví', 'María Pinto', 'Melipilla']) {
    assert.notEqual(evaluarTerritorio(mapa, comuna).resultado, 'sin_vinculo_conocido', comuna);
  }
});

test('la consulta ordena primero el tramo más grave', () => {
  const mapa = tramos.map(t => ({ ...t, estado: evaluar(tramos, mediciones, t.id) }));
  assert.equal(evaluarTerritorio(mapa, 'Padre Hurtado').tramos[0].estado, 'rojo');
});
