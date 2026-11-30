import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chequeosDia, selloDe, equivalencia, logroKilos, dueloSemanal, tocaPorque } from '../www/js/motivacion.js';
import { rachaConComodines, racha } from '../www/js/estadisticas.js';
import { logrosQueCorresponden } from '../www/js/personaje-estado.js';
import { ideasAntojo } from '../www/js/ui/antojo.js';

const dia = { comido: 1900, objetivo: 1900, piso: 1500, nComidas: 3, aguaMl: 2500, aguaMeta: 2500, minutos: 30, pasos: 0, metaPasos: 8000 };
const seguidas = (desde, n) => Array.from({ length: n }, (_, i) => { const d = new Date(desde + 'T12:00'); d.setDate(d.getDate() + i); return d.toLocaleDateString('sv'); });

test('cerrar el día: cuatro chequeos dan oro, y comer muy poco no cuenta como meta', () => {
  assert.equal(selloDe(chequeosDia(dia)), 'oro');
  assert.equal(selloDe(chequeosDia({ ...dia, aguaMl: 0 })), 'plata');
  const poco = chequeosDia({ ...dia, comido: 900 });
  assert.equal(poco.find(c => c.id === 'meta').ok, false);
  assert.match(poco.find(c => c.id === 'meta').falta, /mínimo/);
  assert.equal(selloDe(chequeosDia({ ...dia, comido: 0, nComidas: 0, aguaMl: 0, minutos: 0 })), 'bronce');
  for (const c of chequeosDia({ ...dia, comido: 3000 })) assert.doesNotMatch(c.falta, /no comas/i);
});

test('comodín: con 7 días seguidos se gana uno y salva un día sin anotar', () => {
  const hoy = new Date('2026-11-30T12:00');
  const siete = seguidas('2026-11-20', 7);            // 20 al 26
  const conHueco = [...siete, '2026-11-28', '2026-11-29', '2026-11-30']; // falta el 27
  const r = rachaConComodines(conHueco, hoy);
  assert.equal(r.racha, 10);
  assert.deepEqual(r.salvados, ['2026-11-27']);
  assert.equal(r.comodines, 0);
  // Sin comodín, el hueco corta
  assert.equal(racha(['2026-11-25', '2026-11-27', '2026-11-28'], new Date('2026-11-28T12:00')), 2);
  // Hoy todavía no anotó: no gasta comodín
  assert.equal(rachaConComodines(siete, new Date('2026-11-27T12:00')).comodines, 1);
});

test('comodín: como mucho 2 guardados, y dos huecos seguidos gastan los dos', () => {
  const hoy = new Date('2026-12-31T12:00');
  const mucho = seguidas('2026-11-01', 30);
  assert.equal(rachaConComodines(mucho, new Date('2026-11-30T12:00')).comodines, 2);
  const r = rachaConComodines([...mucho, '2026-12-03'], new Date('2026-12-03T12:00'));
  assert.equal(r.racha, 31);
  assert.deepEqual(r.salvados, ['2026-12-01', '2026-12-02']);
  assert.equal(rachaConComodines(mucho, hoy).racha, 0);
});

test('los kilos se traducen a cosas', () => {
  assert.equal(equivalencia(1), 'un paquete de yerba de 1 kg');
  assert.equal(equivalencia(3), 'tres paquetes de yerba de 1 kg');
  assert.equal(equivalencia(4.5), 'dos gaseosas de 2¼ litros');
  assert.equal(equivalencia(7), 'tres gaseosas de 2¼ litros');
  assert.equal(equivalencia(10), 'dos sandías medianas');
  assert.equal(equivalencia(25), 'una bolsa de cemento');
  assert.equal(equivalencia(0.2), null);
  assert.ok(equivalencia(37));
});

test('un festejo por cada kilo y por cada 5 % del peso', () => {
  const ids = logrosQueCorresponden({ pesoInicial: 100, pesoTend: 93.4, pesoMeta: 80, rachaActual: 0 });
  assert.ok(ids.includes('hito-1kg') && ids.includes('hito-5kg'));
  assert.ok(ids.includes('kilo-2') && ids.includes('kilo-6') && !ids.includes('kilo-7') && !ids.includes('kilo-5'));
  assert.ok(ids.includes('pct-5') && !ids.includes('pct-10'));
  assert.deepEqual(logroKilos('kilo-3'), ['3 kilos menos', 'Es como sacarte de encima tres paquetes de yerba de 1 kg.']);
  assert.match(logroKilos('pct-5')[1], /presión/);
  for (let k = 1; k <= 60; k++) assert.ok(logroKilos(`kilo-${k}`)[1].length <= 90, `kilo-${k}`);
});

test('duelo semanal: gana quien tiene más en cada rubro', () => {
  const d = dueloSemanal({ diasAnotados: 4, diasEnMeta: 2, diasAgua: 1, minutos: 90 }, { diasAnotados: 3, diasEnMeta: 2, diasAgua: 3, minutos: 60 });
  assert.equal(d.ganados, 2);
  assert.equal(d.perdidos, 1);
  assert.match(d.frase, /ganando/);
});

test('mi porqué aparece solo en los días difíciles', () => {
  const base = { texto: 'Mi familia', diasSinEntrar: 0, ayerEncima: false, hoyEncima: false, cerradoHoy: false };
  assert.equal(tocaPorque(base), null);
  assert.match(tocaPorque({ ...base, diasSinEntrar: 3 }), /Volviste/);
  assert.match(tocaPorque({ ...base, ayerEncima: true }), /Ayer/);
  assert.equal(tocaPorque({ ...base, ayerEncima: true, cerradoHoy: true }), null);
  assert.equal(tocaPorque({ ...base, texto: '', hoyEncima: true }), null);
});

test('antojo: las ideas entran en lo que queda', () => {
  const ideas = ideasAntojo(400);
  assert.ok(ideas.length > 0 && ideas.length <= 3);
  assert.ok(ideas.every(i => i.kcal <= 400));
  assert.deepEqual(ideasAntojo(-50), []);
});
