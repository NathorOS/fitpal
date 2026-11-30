// BUG-011: si el teléfono pierde los datos, se recuperan desde la primera pantalla; y Hoy pide una copia cada tanto.
import { test, expect } from '@playwright/test';
import { vigilar, conPerfil, sinViolaciones } from './ayuda.js';

test('R-H1 Hoy pide guardar una copia, se guarda y deja de pedirla', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  // Datos de hace 3 días y nunca un respaldo
  await page.evaluate(async () => {
    const { guardar } = await import('/js/db.js');
    const d = new Date(); d.setDate(d.getDate() - 3);
    const f = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await guardar('peso', { fecha: f, kg: 81 });
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Guardá una copia de tus datos' })).toBeVisible();
  await sinViolaciones(page, 'hoy con aviso de copia');
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar copia' }).click();
  expect((await descarga).suggestedFilename()).toMatch(/^nathorfit-respaldo-\d{4}-\d\d-\d\d\.json$/);
  await expect(page.getByRole('heading', { name: 'Guardá una copia de tus datos' })).toHaveCount(0);
  expect(errores).toEqual([]);
});

test('R-H2 "Ahora no" esconde el aviso', async ({ page }) => {
  await conPerfil(page);
  await page.evaluate(async () => {
    const { guardar } = await import('/js/db.js');
    await guardar('peso', { fecha: '2026-01-01', kg: 81 });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Ahora no' }).last().click();
  await expect(page.getByRole('heading', { name: 'Guardá una copia de tus datos' })).toHaveCount(0);
});

test('R-H3 con el teléfono vacío, se recupera el respaldo desde la primera pantalla', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.evaluate(async () => {
    const { guardar } = await import('/js/db.js');
    await guardar('registro', { fecha: '2026-11-20', hora: '13:00', momento: 'almuerzo', items: [], kcal: 650 });
  });
  const json = await page.evaluate(async () => (await import('/js/db.js')).exportarTodo());
  // Se pierde todo (como cuando Android borra los datos de Chrome)
  await page.evaluate(async () => (await import('/js/db.js')).borrarTodo());
  await page.goto('/index.html#/onboarding');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Empezamos' })).toBeVisible();
  await sinViolaciones(page, 'bienvenida con recuperar');
  page.on('dialog', d => d.accept());
  await page.locator('[data-restaurar]').setInputFiles({ name: 'nathorfit-respaldo.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(page.getByRole('heading', { name: /Calorías de hoy/ })).toBeVisible();
  const comidas = await page.evaluate(async () => (await (await import('/js/db.js')).todos('registro')).length);
  expect(comidas).toBe(1);
  expect(errores).toEqual([]);
});

test('R-N1 un archivo que no es respaldo muestra el error', async ({ page }) => {
  await page.goto('/index.html#/onboarding');
  await page.locator('[data-restaurar]').setInputFiles({ name: 'otra.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}') });
  await expect(page.getByRole('alert').filter({ hasText: 'no es un respaldo' })).toBeVisible();
});
