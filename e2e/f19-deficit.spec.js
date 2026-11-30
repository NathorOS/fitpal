// Déficit calórico, "Camino a tu meta" y la barra de abajo con "Más".
import { test, expect } from '@playwright/test';
import { vigilar, conPerfil, sinViolaciones } from './ayuda.js';

test('C-D1 Hoy muestra el déficit planeado y cuándo llegás a la meta', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  const deficit = page.locator('.deficit');
  await expect(deficit).toContainText('Déficit planeado');
  await expect(deficit).toContainText('Si cerrás el día en tu meta');
  const camino = page.getByRole('region', { name: 'Camino a tu meta' });
  await expect(camino).toContainText('Llegás a los 70 kg en');
  await expect(camino).toContainText('Si cumplís tu meta de calorías');
  await expect(camino).toContainText('10 kg');
  await camino.getByText('¿Qué es el déficit?').click();
  await expect(camino).toContainText('7.700 kcal');
  await sinViolaciones(page, 'hoy con déficit');

  // Comer de más no da déficit, y no reta
  await page.evaluate(async () => {
    const { guardarComida } = await import('/js/registro.js');
    const { hoy } = await import('/js/db.js');
    await guardarComida({ fecha: hoy(), hora: '13:00', momento: 'almuerzo', items: [{ nombre: 'Asado', emoji: '🥩', unidad: 'g', kcal: 3500, prot: 100, carb: 0, grasa: 200, fibra: 0, g: 800 }] });
  });
  await page.reload();
  await expect(page.locator('.deficit')).toContainText('Sin déficit');
  await expect(page.locator('.deficit')).toContainText('Cuenta la semana');
  expect(errores).toEqual([]);
});

test('C-D2 la barra tiene Inicio, Entrenador, Progreso y Más; Más lleva a Retos y Perfil', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  const nav = page.getByRole('navigation', { name: 'Secciones' });
  await expect(nav.getByRole('link')).toHaveCount(4);
  await nav.getByRole('link', { name: /^Más/ }).click();
  await expect(page.getByRole('heading', { name: 'Más', exact: true })).toBeVisible();
  await sinViolaciones(page, 'más');
  await page.getByRole('link', { name: /Retos/ }).click();
  await expect(page.getByRole('heading', { name: 'Retos' })).toBeVisible();
  await expect(nav.getByRole('link', { name: /^Más/ })).toHaveAttribute('aria-current', 'page');
  await nav.getByRole('link', { name: /^Progreso/ }).click();
  await expect(page.getByRole('heading', { name: 'Déficit por día' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Camino a tu meta' })).toBeVisible();
  await sinViolaciones(page, 'progreso con déficit');
  expect(errores).toEqual([]);
});
