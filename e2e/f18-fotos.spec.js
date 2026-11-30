// Fotos reales de comida y la pantalla de créditos.
import { test, expect } from '@playwright/test';
import { vigilar, conPerfil, sinViolaciones } from './ayuda.js';

const cargadas = locator => locator.evaluateAll(imgs => Promise.all(imgs.map(async i => { i.loading = 'eager'; await i.decode().catch(() => {}); return i.naturalWidth > 0; })));

test('C-H1 las comidas se ven con su foto al buscar y en Hoy, y los créditos están en Perfil', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.goto('/index.html#/registrar');
  await page.getByPlaceholder(/Buscá/).fill('milanesa');
  const foto = page.locator('img.foto-comida[src="img/comidas/milanesa.webp"]').first();
  await expect(foto).toBeVisible();
  await sinViolaciones(page, 'registrar con fotos');

  await page.evaluate(async () => {
    const { guardarComida } = await import('/js/registro.js');
    const { hoy } = await import('/js/db.js');
    await guardarComida({ fecha: hoy(), hora: '13:00', momento: 'almuerzo', items: [{ nombre: 'Empanada de pollo', emoji: '🥟', unidad: 'g', kcal: 600, prot: 20, carb: 50, grasa: 20, fibra: 2, g: 200 }] });
  });
  await page.goto('/index.html#/hoy');
  await expect(page.locator('.comida__foto[src="img/comidas/empanada.webp"]')).toBeVisible();
  await expect(page.locator('.plato__bocado img.foto-comida')).toHaveCount(1);

  await page.goto('/index.html#/perfil');
  await page.getByRole('link', { name: 'Créditos de fotos y mapas' }).click();
  await expect(page.getByRole('heading', { name: 'Créditos' })).toBeVisible();
  const lista = page.locator('.creditos__lista img');
  await expect(lista).toHaveCount(65);
  expect((await cargadas(lista)).every(Boolean)).toBe(true);
  await sinViolaciones(page, 'créditos');
  expect(errores).toEqual([]);
});
