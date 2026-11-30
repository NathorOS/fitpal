import { test } from 'node:test';
import assert from 'node:assert/strict';
import { necesitaRespaldo } from '../www/js/respaldo.js';

test('sin datos no se pide copia', () => {
  assert.equal(necesitaRespaldo({ hoy: '2026-11-30' }), false);
});

test('la primera copia se pide a los 2 días de empezar a anotar', () => {
  assert.equal(necesitaRespaldo({ primerDato: '2026-11-29', hoy: '2026-11-30' }), false);
  assert.equal(necesitaRespaldo({ primerDato: '2026-11-28', hoy: '2026-11-30' }), true);
});

test('después, una vez por semana', () => {
  assert.equal(necesitaRespaldo({ primerDato: '2026-10-01', ultimo: '2026-11-25', hoy: '2026-11-30' }), false);
  assert.equal(necesitaRespaldo({ primerDato: '2026-10-01', ultimo: '2026-11-23', hoy: '2026-11-30' }), true);
});

test('"Ahora no" lo esconde hasta la fecha pospuesta', () => {
  const base = { primerDato: '2026-10-01', ultimo: '2026-11-01' };
  assert.equal(necesitaRespaldo({ ...base, posponerHasta: '2026-12-02', hoy: '2026-11-30' }), false);
  assert.equal(necesitaRespaldo({ ...base, posponerHasta: '2026-12-02', hoy: '2026-12-02' }), true);
});
