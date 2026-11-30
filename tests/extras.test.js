// Chequeo de salud, resumen semanal, misiones del pueblo, partido y planes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargaDe, cargaSemanas, diasSeguidos, consejoDeHoy } from '../www/js/salud.js';
import { diasDeSemana, resumenSemana, balance } from '../www/js/semana.js';
import { misionesPueblo, premiosPueblo, PREMIOS_PUEBLO } from '../www/js/misiones.js';
import { nuevoPartido, segundos, alternarPausa, anotar, filaPartido } from '../www/js/partido.js';
import { PLANES, FASES, totalSesiones, proxima, descanso, faseEn, duracion } from '../www/js/planes.js';
import { celdaDe } from '../www/js/pueblo.js';

const AHORA = new Date(2026, 10, 30, 12);                    // lunes 30/11/2026
const s = (fecha, minutos, esfuerzo) => ({ fecha, minutos, esfuerzo });

test('la carga es minutos × esfuerzo y se agrupa en bloques de 7 días', () => {
  assert.equal(cargaDe(s('2026-11-30', 30, 6)), 180);
  assert.equal(cargaDe(s('2026-11-30', 30)), 0);
  const c = cargaSemanas([s('2026-11-30', 30, 6), s('2026-11-20', 40, 5), s('2026-11-29', 20)], AHORA);
  assert.deepEqual(c.map(x => x.carga), [0, 0, 200, 180]);
  assert.equal(c.at(-1).sinEsfuerzo, 1);
});

test('el consejo pide descansar por dolor fuerte, poco sueño, muchos días seguidos o carga que salta', () => {
  const nivel = o => consejoDeHoy({ ahora: AHORA, ...o }).nivel;
  assert.equal(nivel({}), 'sin-datos');
  assert.equal(nivel({ dia: { sueno: 8, animo: 'bien', dolores: [] } }), 'dale');
  assert.equal(nivel({ dia: { sueno: 6, dolores: [] } }), 'suave');
  assert.equal(nivel({ dia: { sueno: 4, dolores: [] } }), 'descanso');
  assert.equal(nivel({ dia: { sueno: 8, dolores: ['Rodillas'] } }), 'suave');
  assert.equal(nivel({ dia: { sueno: 8, dolores: ['Rodillas'], fuerte: true } }), 'descanso');
  const seis = [0, 1, 2, 3, 4, 5].map(i => s(`2026-11-${30 - i}`, 20, 4));
  assert.equal(diasSeguidos(seis, AHORA), 6);
  assert.equal(nivel({ sesiones: seis }), 'descanso');
  const salto = [s('2026-11-16', 30, 4), s('2026-11-22', 30, 4), s('2026-11-29', 90, 7)];
  assert.equal(nivel({ sesiones: salto }), 'suave');
});

const celdas = n => Array.from({ length: n }, (_, i) => celdaDe(-34.6 + i * 0.001, -58.4));
const salida = (fecha, c, extra = {}) => ({ fecha, celdas: c, fuente: 'gps', tipo: 'actividad', minutos: 30, km: 2, kcal: 100, ...extra });

test('resumen semanal: suma la semana, compara y nunca premia comer de menos', () => {
  const dias = diasDeSemana(AHORA);
  assert.deepEqual([dias[0], dias[6]], ['2026-11-30', '2026-12-06']);
  assert.equal(diasDeSemana(AHORA, 1)[0], '2026-11-23');
  const d = {
    comidas: [{ fecha: '2026-11-30', kcal: 700 }, { fecha: '2026-12-01', kcal: 1800 }],
    agua: [{ fecha: '2026-11-30', ml: 2000 }], metaKcal: () => 1800, aguaMeta: 2000,
    sesiones: [salida('2026-11-25', celdas(3)), salida('2026-12-01', celdas(5), { esfuerzo: 5 })],
    pesos: [{ fecha: '2026-11-28', kg: 80 }, { fecha: '2026-12-02', kg: 79 }], salud: [{ fecha: '2026-11-30', sueno: 7 }],
  };
  const r = resumenSemana(d, dias);
  assert.deepEqual([r.km, r.sesiones, r.diasAnotados, r.diasEnMeta, r.diasAgua, r.cuadras, r.carga, r.sueno], [2, 1, 2, 1, 1, 2, 150, 7]);
  assert.ok(r.pesoCambio < 0);
  const b = balance({ ...r, diasAnotados: 5, diasEnMeta: 3, diasAgua: 4, sesiones: 3, pesajes: 1 });
  assert.equal(b.estrellas, 5);
});

test('misiones del pueblo: cuadras nuevas, repetidas, cambio de color y premios cada dos', () => {
  const vieja = salida('2026-11-20', celdas(12));
  const semana = ['2026-11-30', '2026-11-30', '2026-11-30'].map(f => salida(f, celdas(18)));
  const plaza = { tipo: 'plaza', minlat: -34.6, maxlat: -34.6, minlon: -58.4, maxlon: -58.4 };
  const m = Object.fromEntries(misionesPueblo([vieja, ...semana], [plaza], AHORA).map(x => [x.id, x]));
  assert.deepEqual(Object.values(m).map(x => x.hecha), [true, true, true, true, true]);
  const nada = misionesPueblo([], [], AHORA);
  assert.ok(nada.every(x => !x.hecha));
  assert.match(nada[1].ayuda, /buscá los lugares/);
  const logros = n => Array.from({ length: n }, (_, i) => ({ id: `pueblo-x-${i}` }));
  assert.deepEqual([1, 2, 5, 100].map(n => premiosPueblo(logros(n)).length), [0, 1, 2, PREMIOS_PUEBLO.length]);
});

test('partido: el tiempo en pausa no cuenta, el marcador es coherente y suma actividad', () => {
  let p = nuevoPartido('futbol', 0);
  p = alternarPausa(p, 60000);
  assert.equal(segundos(p, 500000), 60);
  p = alternarPausa(p, 500000);
  assert.equal(segundos(p, 560000), 120);
  p = anotar(p, 'mios', 1);
  assert.deepEqual([p.mios, p.nosotros], [1, 1]);
  p = anotar(anotar(p, 'nosotros', -1), 'ellos', -1);
  assert.deepEqual([p.nosotros, p.mios, p.ellos], [0, 0, 0]);
  const f = filaPartido(anotar(p, 'nosotros', 1), { fecha: '2026-11-30', hora: '20:00', kg: 70, ahora: 3_560_000 });
  assert.equal(f.nombre, 'Fútbol · Ganaste 1-0');
  assert.ok(f.minutos === 52 && f.kcal > 0 && f.tipo === 'actividad');
});

test('planes: progresión suave, con entrada en calor, y descanso entre sesiones', () => {
  for (const p of PLANES) {
    for (const fases of p.semanas) {
      assert.equal(fases[0].tipo, 'calentar');
      assert.equal(fases.at(-1).tipo, 'aflojar');
      assert.ok(fases.every(f => FASES[f.tipo] && f.seg > 0));
    }
    const trabajo = p.semanas.map(f => f.slice(1, -1).filter(x => x.tipo !== 'caminar').reduce((a, x) => a + x.seg, 0));
    assert.ok(trabajo.every((t, i) => !i || t > trabajo[i - 1]), `${p.id}: ${trabajo}`);
  }
  const estado = { plan: 'correr5k', hechas: [] };
  assert.deepEqual([proxima(estado).semana, proxima(estado).dia], [0, 1]);
  assert.equal(proxima({ plan: 'correr5k', hechas: Array(totalSesiones(PLANES[0])).fill({}) }), null);
  assert.equal(descanso({ hechas: [{ fecha: 'ayer' }] }, 'hoy', 'ayer'), 'ayer');
  const fases = PLANES[0].semanas[0];
  assert.equal(faseEn(fases, 0).queda, 300);
  assert.equal(faseEn(fases, 300).fase.tipo, 'correr');
  assert.ok(faseEn(fases, duracion(fases)).terminada);
});
