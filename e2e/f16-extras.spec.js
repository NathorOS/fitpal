// Chequeo, resumen semanal, álbum, partido y planes.
import { test, expect } from '@playwright/test';
import { vigilar, conPerfil, sinViolaciones } from './ayuda.js';

const sesiones = page => page.evaluate(async () => (await import('/js/db.js')).todos('sesiones'));

async function inicio(page) {
  await page.clock.install({ time: new Date('2026-11-30T09:00:00') });
  await conPerfil(page);
}

test('X-H1 chequeo: sueño, ánimo, dolor y esfuerzo cambian el consejo', async ({ page }) => {
  const errores = vigilar(page);
  await inicio(page);
  await page.evaluate(async () => {
    const db = await import('/js/db.js');
    await db.guardar('sesiones', { tipo: 'actividad', fecha: '2026-11-29', hora: '18:00', nombre: 'Caminar', minutos: 40, kcal: 120 });
  });
  await page.getByRole('link', { name: /Chequeo/ }).click();
  await expect(page.getByRole('heading', { name: 'Chequeo' })).toBeVisible();
  await page.getByRole('button', { name: 'Media hora más' }).click();
  await page.getByRole('radio', { name: 'Bien' }).click();
  await expect(page.getByRole('heading', { name: 'Hoy podés darle' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Rodillas' }).click();
  await expect(page.getByRole('heading', { name: 'Hoy, algo suave' })).toBeVisible();
  await page.getByLabel(/dolor fuerte/).check();
  await expect(page.getByRole('heading', { name: 'Hoy conviene descansar' })).toBeVisible();
  await page.getByRole('radio', { name: '6: Medio' }).click();
  await expect.poll(async () => (await sesiones(page))[0].esfuerzo).toBe(6);
  await expect(page.locator('.carga--hoy b')).toHaveText('240');
  await sinViolaciones(page, 'chequeo');
  await page.getByRole('link', { name: 'Cerrar' }).click();
  await expect(page.getByRole('link', { name: /Chequeo/ })).toContainText('descansar');
  expect(errores).toEqual([]);
});

test('X-H2 resumen semanal, álbum y misiones del pueblo', async ({ page }) => {
  const errores = vigilar(page);
  await inicio(page);
  await page.getByRole('link', { name: /Mi semana/ }).click();
  await expect(page.getByRole('heading', { name: 'Primer paso dado' })).toBeVisible();
  await expect(page.getByText('KILÓMETROS', { exact: true })).toBeVisible();
  await sinViolaciones(page, 'semana');
  await page.getByRole('link', { name: /Anterior/ }).click();
  await expect(page.getByText('SEMANA PASADA')).toBeVisible();

  await page.goto('/index.html#/album');
  await expect(page.getByRole('heading', { name: 'Mis figuritas' })).toBeVisible();
  await sinViolaciones(page, 'álbum logros');
  await page.getByRole('button', { name: /Cuarto/ }).click();
  await expect(page.locator('.figurita-a')).toHaveCount(18);
  await sinViolaciones(page, 'álbum cuarto');

  await page.goto('/index.html#/pueblo');
  await expect(page.getByRole('heading', { name: 'MISIONES DE LA SEMANA' })).toBeVisible();
  await expect(page.getByText('Conquistá 5 cuadras nuevas')).toBeVisible();
  await sinViolaciones(page, 'misiones');
  expect(errores).toEqual([]);
});

test('X-H3 partido: marcador, pausa y guardado con esfuerzo', async ({ page }) => {
  const errores = vigilar(page);
  await inicio(page);
  await page.goto('/index.html#/partido');
  await sinViolaciones(page, 'partido lobby');
  await page.getByRole('button', { name: /EMPEZAR/ }).click();
  await page.getByRole('button', { name: 'NOSOTROS: sumar 1' }).click();
  await page.getByRole('button', { name: 'Goles tuyos: sumar 1' }).click();
  await expect(page.locator('#m-nosotros')).toHaveText('1');   // ese gol ya estaba contado en el equipo
  await page.getByRole('button', { name: 'Goles tuyos: sumar 1' }).click();
  await expect(page.locator('#m-nosotros')).toHaveText('2');   // el segundo gol tuyo suma también al equipo
  await page.clock.runFor(30 * 60 * 1000);
  await expect(page.locator('#m-reloj')).toHaveText(/^30:0/);
  await sinViolaciones(page, 'partido en juego');
  await page.goto('/index.html#/hoy');                          // te vas y vuelve a estar
  await page.goto('/index.html#/partido');
  await expect(page.locator('#m-nosotros')).toHaveText('2');
  await page.getByRole('button', { name: /TERMINAR/ }).click();
  await expect(page.getByRole('heading', { name: '¡GANASTE!' })).toBeVisible();
  await page.getByRole('button', { name: /GUARDAR/ }).click();
  await page.getByRole('radio', { name: '8: Fuerte' }).click();
  await sinViolaciones(page, 'partido fin');
  await expect.poll(async () => (await sesiones(page))[0]).toMatchObject({ fuente: 'partido', esfuerzo: 8, nosotros: 2 });
  expect(errores).toEqual([]);
});

test('X-H4 plan: elegir, hacer la sesión guiada y que quede marcada', async ({ page }) => {
  const errores = vigilar(page);
  await inicio(page);
  await page.goto('/index.html#/plan');
  await sinViolaciones(page, 'planes');
  await page.getByRole('button', { name: 'Empezar el plan Caminar 45 minutos' }).click();
  await expect(page.getByText('0 de 15 sesiones')).toBeVisible();
  await sinViolaciones(page, 'mi plan');
  await page.getByRole('button', { name: /^EMPEZAR$/ }).click();
  await expect(page.getByRole('heading', { name: 'Entrada en calor' })).toBeVisible();
  await sinViolaciones(page, 'sesión guiada');
  await page.clock.runFor(301000);
  await expect(page.getByRole('heading', { name: 'Paso vivo' })).toBeVisible();
  await page.clock.runFor((8 * 60 + 301) * 1000);
  await expect(page.getByRole('heading', { name: '¡SESIÓN CUMPLIDA!' })).toBeVisible();
  const [s] = await sesiones(page);
  expect(s).toMatchObject({ fuente: 'plan', minutos: 18, actividad: 'caminar' });
  await page.getByRole('button', { name: 'VER MI PLAN' }).click();
  await expect(page.getByText('1 de 15 sesiones')).toBeVisible();
  await expect(page.getByText(/Hoy ya cumpliste/)).toBeVisible();
  expect(errores).toEqual([]);
});
