import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  balanceDia, estadoDia, diaCompleto, tendenciaPeso, deficitPromedio, estimarLlegada, ritmoDeMeta, textoPlazo, masDias,
} from '../www/js/deficit.js';

test('el déficit planeado no cambia por moverte: lo quemado se suma al gasto y a la meta', () => {
  const quieto = balanceDia({ tdee: 2400, metaKcal: 1900, comido: 0 });
  const activo = balanceDia({ tdee: 2400, metaKcal: 1900, comido: 0, extra: 300 });
  assert.equal(quieto.planeado, 500);
  assert.equal(activo.planeado, 500);
  assert.equal(activo.gasto, 2700);
  assert.equal(activo.objetivo, 2200);
});

test('durante el día no se premia comer menos que la meta', () => {
  const b = balanceDia({ tdee: 2400, metaKcal: 1900, comido: 600 });
  const e = estadoDia(b);
  assert.equal(e.tipo, 'en-meta');
  assert.equal(e.deficit, 500);          // lo planeado, no 1800
  assert.match(e.texto, /en tu meta/);
});

test('por encima de la meta el déficit baja; por encima del gasto no hay', () => {
  assert.equal(estadoDia(balanceDia({ tdee: 2400, metaKcal: 1900, comido: 2100 })).deficit, 300);
  const e = estadoDia(balanceDia({ tdee: 2400, metaKcal: 1900, comido: 2600 }));
  assert.equal(e.tipo, 'encima');
  assert.match(e.texto, /semana/);
});

test('un día terminado y anotado a medias no cuenta', () => {
  const b = balanceDia({ tdee: 2400, metaKcal: 1900, comido: 500 });
  assert.equal(estadoDia(b, { terminado: true, completo: diaCompleto(1, 500, 1900) }).tipo, 'incompleto');
  assert.equal(diaCompleto(3, 1800, 1900), true);
  assert.equal(diaCompleto(1, 1800, 1900), false);
});

test('los textos del déficit no superan lo razonable y nunca dicen "no comas"', () => {
  for (const comido of [0, 900, 1900, 2100, 2600]) {
    for (const terminado of [false, true]) {
      const e = estadoDia(balanceDia({ tdee: 2400, metaKcal: 1900, comido }), { terminado, completo: comido > 1000 });
      assert.doesNotMatch(e.texto, /no comas|salte/i);
    }
  }
});

test('ritmo de la meta: 500 kcal por día ≈ 0,45 kg por semana', () => {
  assert.ok(Math.abs(ritmoDeMeta(2400, 1900) - 0.4545) < 0.001);
  assert.equal(ritmoDeMeta(2000, 2100), 0);
});

const pesadas = (desde, kgs, cada = 3) => kgs.map((kg, i) => ({ fecha: masDias(desde, i * cada), kg }));

test('tendencia del peso: pide 4 pesadas en 2 semanas', () => {
  assert.equal(tendenciaPeso(pesadas('2026-11-20', [90, 89.8, 89.5]), '2026-11-30'), null);
  const t = tendenciaPeso(pesadas('2026-11-01', [90, 89.7, 89.4, 89.1, 88.8, 88.5, 88.2, 87.9], 4), '2026-11-30');
  assert.ok(t);
  assert.ok(Math.abs(t.kgSem - -0.53) < 0.02, String(t.kgSem));
});

test('estimación con el plan cuando todavía no hay datos', () => {
  const e = estimarLlegada({ pesoActual: 90, pesoMeta: 80, pesoInicial: 90, ritmoPlan: 0.5, deficit: { kcal: null, dias: 0 }, tendencia: null, hoy: '2026-11-30' });
  assert.equal(e.fuente, 'plan');
  assert.equal(e.semanas, 20);
  assert.equal(e.fecha, masDias('2026-11-30', 140));
  assert.equal(e.avance, 0);
});

test('con días completos manda lo que comés; con pesadas, mezcla la balanza', () => {
  const comidas = estimarLlegada({ pesoActual: 90, pesoMeta: 80, ritmoPlan: 0.5, deficit: { kcal: 330, dias: 8 }, tendencia: null, hoy: '2026-11-30' });
  assert.equal(comidas.fuente, 'comidas');
  assert.equal(comidas.ritmo, 0.3);
  assert.ok(comidas.semanas > 30);
  const peso = estimarLlegada({ pesoActual: 90, pesoMeta: 80, ritmoPlan: 0.5, deficit: { kcal: 330, dias: 8 }, tendencia: { kgSem: -0.8, dias: 28, n: 8 }, hoy: '2026-11-30' });
  assert.equal(peso.fuente, 'peso');
  assert.ok(peso.ritmo > comidas.ritmo && peso.ritmo < 0.8);
  assert.ok(peso.semanas < comidas.semanas);
});

test('si el peso no baja no se inventa una fecha, pero se muestra la del plan', () => {
  const e = estimarLlegada({ pesoActual: 90, pesoMeta: 80, ritmoPlan: 0.5, deficit: null, tendencia: { kgSem: 0.3, dias: 40, n: 10 }, hoy: '2026-11-30' });
  assert.equal(e.semanas, null);
  assert.equal(e.semanasPlan, 20);
});

test('avisa si vas más rápido que el 1 % por semana, y festeja al llegar', () => {
  const r = estimarLlegada({ pesoActual: 80, pesoMeta: 70, ritmoPlan: 0.5, deficit: null, tendencia: { kgSem: -1.6, dias: 40, n: 10 }, hoy: '2026-11-30' });
  assert.equal(r.rapido, true);
  const ok = estimarLlegada({ pesoActual: 79.9, pesoMeta: 80, pesoInicial: 90, ritmoPlan: 0.5, hoy: '2026-11-30' });
  assert.equal(ok.llegaste, true);
  assert.equal(ok.avance, 1);
});

test('el plazo se lee en semanas, meses o años', () => {
  assert.equal(textoPlazo(1), 'menos de una semana');
  assert.equal(textoPlazo(8), '8 semanas');
  assert.equal(textoPlazo(26), '6 meses');
  assert.equal(textoPlazo(200), 'más de 3 años');
});

test('deficitPromedio usa solo los días completos', () => {
  assert.deepEqual(deficitPromedio([{ completo: true, real: 400 }, { completo: false, real: 1500 }, { completo: true, real: 600 }]), { kcal: 500, dias: 2 });
});
