// Compartir: la imagen con kilómetros y calles (mapa simulado).
import { test, expect } from '@playwright/test';
import { vigilar, conPerfil, sinViolaciones } from './ayuda.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('S-H1 armar la imagen de la semana y guardarla; esconder los extremos viene marcado', async ({ page }) => {
  const errores = vigilar(page);
  const calles = [];
  await page.route('https://tile.openstreetmap.org/**', r => { calles.push(r.request().url()); return r.fulfill({ contentType: 'image/png', body: PNG, headers: { 'access-control-allow-origin': '*' } }); });
  await page.clock.install({ time: new Date('2026-11-30T09:00:00') });
  await conPerfil(page);
  await page.goto('/index.html#/compartir');
  await expect(page.getByText(/Todavía no tenés salidas/)).toBeVisible();
  await page.evaluate(async () => {
    const db = await import('/js/db.js');
    await db.guardar('sesiones', { tipo: 'actividad', fuente: 'gps', modo: 'caminar', fecha: '2026-11-30', hora: '08:00', nombre: 'Caminata', emoji: '', minutos: 20, kcal: 90, km: 1.8, segMov: 1200, puntaje: 100,
      ruta: [[-34.60, -58.40], [-34.592, -58.40], [-34.592, -58.39]] });
  });
  await page.goto('/index.html#/semana');
  await page.getByRole('link', { name: 'Compartir mis kilómetros' }).click();
  await expect(page.getByRole('status')).toHaveText('Lista para compartir.');
  await expect(page.getByLabel(/Esconder dónde empiezo/)).toBeChecked();
  expect(calles.length).toBeGreaterThan(0);
  await sinViolaciones(page, 'compartir');
  const bajada = page.waitForEvent('download');
  await page.getByRole('button', { name: 'GUARDAR IMAGEN' }).click();
  expect((await bajada).suggestedFilename()).toBe('nathor-fit.png');
  await page.getByLabel(/Esconder dónde empiezo/).uncheck();
  await expect(page.getByRole('status')).toHaveText('Lista para compartir.');
  expect(errores).toEqual([]);
});
