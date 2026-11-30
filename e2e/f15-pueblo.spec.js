// Mi pueblo y la sombra del fantasma: GPS y servidor de lugares simulados.
import { test, expect } from '@playwright/test';
import { vigilar, conPerfil, sinViolaciones } from './ayuda.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const M = 1 / 111195;
const LAT0 = -34.5755, LON0 = -58.4167;

async function preparar(page, { lugares = true } = {}) {
  const pedidos = [];
  await page.addInitScript(({ lat, lon }) => {
    const subs = new Map(); let id = 0;
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
      watchPosition(ok) { subs.set(++id, ok); return id; },
      clearWatch(k) { subs.delete(k); },
      getCurrentPosition(ok) { ok({ coords: { latitude: lat, longitude: lon, accuracy: 5 } }); },
    } });
    window.__gps = (la, lo) => subs.forEach(f => f({ coords: { latitude: la, longitude: lo, accuracy: 5 }, timestamp: Date.now() }));
  }, { lat: LAT0, lon: LON0 });
  await page.route('https://tile.openstreetmap.org/**', r => r.fulfill({ contentType: 'image/png', body: PNG }));
  await page.route(/^https:\/\/(es\.wikipedia\.org\/w\/api\.php|photon\.komoot\.io)/, r => {
    const url = r.request().url();
    pedidos.push(url);
    if (!lugares) return r.fulfill({ status: 503, body: 'ocupado' });
    const cors = { 'access-control-allow-origin': '*' };
    if (url.includes('wikipedia')) return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ query: { pages: {
      1: { pageid: 1, title: 'Plaza de Prueba', description: 'plaza del pueblo', coordinates: [{ lat: LAT0 + 320 * M, lon: LON0 }],
        thumbnail: { source: 'https://upload.wikimedia.org/prueba.jpg' }, pageimage: 'Prueba.jpg' },
    } } }) });
    return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ features: [
      { properties: { osm_type: 'N', osm_id: 2, name: 'Club Lejano', osm_key: 'leisure', osm_value: 'sports_centre' }, geometry: { coordinates: [LON0, LAT0 + 3000 * M] } },
    ] }) });
  });
  await page.route('https://upload.wikimedia.org/**', r => r.fulfill({ contentType: 'image/png', body: PNG }));
  await page.clock.install({ time: new Date('2026-11-30T08:00:00') });
  await conPerfil(page);
  return pedidos;
}

async function salir(page, { n = 60, seg = 7 } = {}) {
  await page.goto('/index.html#/salida');
  await page.getByRole('button', { name: 'START' }).click();
  await page.clock.runFor(3000);
  await expect(page.getByRole('button', { name: 'PAUSA' })).toBeVisible();
  for (let i = 0; i < n; i++) {
    await page.evaluate(([la, lo]) => window.__gps(la, lo), [LAT0 + i * 10 * M, LON0]);
    await page.clock.runFor(seg * 1000);
  }
}

async function terminar(page) {
  await page.getByRole('button', { name: 'FIN', exact: true }).click();
  await page.getByRole('button', { name: 'SÍ, TERMINAR' }).click();
}

test('P-H1 buscar lugares, salir, desbloquear una plaza y verla en Mi pueblo; la sombra corre adelante', async ({ page }) => {
  test.slow();                        // camina cientos de segundos simulados: en una máquina cargada tarda
  const errores = vigilar(page);
  const pedidos = await preparar(page);

  await page.goto('/index.html#/pueblo');
  await expect(page.getByRole('heading', { name: 'Recién llegado' })).toBeVisible();
  await sinViolaciones(page, 'pueblo vacío');
  await page.getByRole('button', { name: /BUSCAR LOS LUGARES/ }).click();
  await expect(page.getByRole('status').first()).toContainText('Encontré 2 lugares cerca, 1 destacado.');
  await expect(page.getByRole('button', { name: /Plaza de Prueba.*Pasá para ganarlo/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Autor y licencia de la foto de Plaza de Prueba/ })).toBeVisible();
  expect(pedidos.map(decodeURIComponent).join(' ')).toContain('ggscoord=-34.575|-58.417');     // zona redondeada
  expect(pedidos.join(' ')).toContain('lat=-34.575&lon=-58.417');

  await salir(page);                                                       // 590 m al norte
  await expect(page.locator('.mapa__celda').first()).toBeAttached();
  await terminar(page);
  await expect(page.getByText(/CUADRAS PARA TU PUEBLO/)).toBeVisible();
  await expect(page.getByText('Desbloqueaste: Plaza de Prueba')).toBeVisible();
  await page.getByRole('button', { name: /GUARDAR PARTIDA/ }).click();
  await expect(page.getByText('Partida guardada')).toBeVisible();

  await page.goto('/index.html#/pueblo');
  await expect(page.getByRole('button', { name: /Plaza de Prueba.*Premio ganado/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Club Lejano.*desbloquearlo/ })).toBeVisible();
  await expect(page.locator('.mapa__lugar--tuyo')).toHaveCount(1);
  expect(await page.locator('.mapa__celda').count()).toBeGreaterThanOrEqual(5);
  await page.getByRole('button', { name: 'Alejar el mapa' }).click();
  await sinViolaciones(page, 'pueblo con territorio');

  // Segunda salida por el mismo lugar, más lenta: la sombra se adelanta
  await salir(page, { n: 20, seg: 10 });
  await expect(page.locator('.mapa__fantasma-dif')).toContainText('adelante');
  await expect(page.locator('.mapa__sombra')).toHaveAttribute('points', /,/);
  expect(errores).toEqual([]);
});

test('P-N1 si el servidor de lugares falla, avisa y las cuadras siguen funcionando', async ({ page }) => {
  await preparar(page, { lugares: false });
  await page.goto('/index.html#/pueblo');
  await page.getByRole('button', { name: /BUSCAR LOS LUGARES/ }).click();
  await expect(page.getByRole('status').first()).toContainText('No pude traer los lugares');
  await expect(page.getByRole('button', { name: /BUSCAR LOS LUGARES/ })).toBeEnabled();
});

test('P-H2 agregar un lugar propio donde estás y borrarlo, aunque los servicios fallen', async ({ page }) => {
  const errores = vigilar(page);
  await preparar(page);
  await page.goto('/index.html#/pueblo');
  await page.getByText('AGREGAR UN LUGAR DONDE ESTOY').click();
  await page.getByLabel('Nombre del lugar').fill('La canchita');
  await page.getByLabel('Qué es').selectOption('deporte');
  await sinViolaciones(page, 'agregar lugar');
  await page.getByRole('button', { name: 'GUARDAR ESTE LUGAR' }).click();
  await expect(page.getByRole('button', { name: /La canchita.*desbloquearlo/ })).toBeVisible();
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Borrar La canchita' }).click();
  await expect(page.getByText('La canchita')).toHaveCount(0);
  expect(errores).toEqual([]);
});
