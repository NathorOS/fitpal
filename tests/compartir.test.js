import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elegir, totales, extremos, tramosVisibles, celdasVisibles } from '../www/js/compartir.js';
import { distancia } from '../www/js/salida.js';

const M = 1 / 111195;
const LAT = -34.6, LON = -58.4;
const recta = (de, a) => [[LAT + de * M, LON], [LAT + a * M, LON]];
const salida = (id, fecha, km, ruta) => ({ id, fecha, km, segMov: 600, ruta });

test('elige la semana, todo o una salida, y suma los kilómetros', () => {
  const l = [salida(1, '2026-11-20', 2, recta(0, 2000)), salida(2, '2026-11-30', 3.255, recta(0, 3000))];
  const hoy = new Date(2026, 11, 1);
  assert.deepEqual(elegir(l, 'semana', hoy).salidas.map(s => s.id), [2]);
  assert.equal(elegir(l, 'todo', hoy).salidas.length, 2);
  assert.match(elegir(l, '1', hoy).titulo, /20 de noviembre/);
  assert.equal(totales(l).km, 5.26);
});

test('esconder los extremos: no queda ningún punto a menos de 200 m de la salida ni de la llegada', () => {
  const s = salida(1, '2026-11-30', 2, recta(0, 2000));          // una sola línea larga, sin puntos intermedios
  const ocultos = extremos([s]);
  const tramos = tramosVisibles([s.ruta], ocultos);
  assert.equal(tramos.length, 1);
  for (const p of tramos.flat()) for (const q of ocultos) {
    assert.ok(distancia({ lat: p[0], lon: p[1] }, { lat: q[0], lon: q[1] }) > 200);
  }
  assert.deepEqual(tramosVisibles([s.ruta], []), [s.ruta]);
  const vuelta = salida(2, '2026-11-30', 0.3, [...recta(0, 150), [LAT, LON]]);
  assert.equal(tramosVisibles([vuelta.ruta], extremos([vuelta])).length, 0);
  assert.ok(celdasVisibles([s], ocultos).length < celdasVisibles([s]).length);
});
