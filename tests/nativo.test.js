import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDeAvisos, AVISOS_INICIALES, AVISOS, esApp } from '../www/js/nativo.js';

const conf = { ...AVISOS_INICIALES, activos: true };
const lunes9 = new Date(2026, 10, 30, 9, 0);   // lunes 30/11/2026, 9:00

test('en el navegador no es la app y no se programa nada si los avisos están apagados', () => {
  assert.equal(esApp(), false);
  assert.deepEqual(planDeAvisos({ ...conf, activos: false }, lunes9), []);
});

test('los avisos de hoy que ya pasaron no se programan; los de la semana sí', () => {
  const l = planDeAvisos(conf, lunes9);
  const hoy = l.filter(a => a.at.getDate() === 30);
  assert.ok(!hoy.some(a => a.tipo === 'pesar'), 'el de pesarse era a las 8: ya pasó');
  assert.equal(hoy.filter(a => a.tipo === 'agua').length, 3);
  assert.ok(l.some(a => a.tipo === 'pesar' && a.at.getDay() === 4), 'el jueves sí');
  assert.equal(new Set(l.map(a => a.id)).size, l.length, 'ids sin repetir');
  assert.ok(l.every(a => a.id >= 1000 && a.id < 2000));
  assert.ok(l.length < 60);
});

test('si ya anotaste o sellaste, se saltea solo el aviso de hoy', () => {
  const l = planDeAvisos(conf, lunes9, { almuerzo: true, racha: true, cierre: true });
  assert.ok(!l.some(a => a.at.getDate() === 30 && ['almuerzo', 'racha', 'cierre'].includes(a.tipo)));
  assert.ok(l.some(a => a.at.getDate() === 1 && a.tipo === 'cierre'), 'mañana sigue');
});

test('los textos de los avisos son cortos y nunca dicen "no comas"', () => {
  for (const a of Object.values(AVISOS)) {
    assert.ok(a.texto.length <= 70, a.texto);
    assert.doesNotMatch(a.texto + a.titulo, /no comas|salte/i);
  }
});
