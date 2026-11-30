// Motivación: cerrar el día, comodín, kilos, medidas y fotos, mi porqué, antojo y duelo semanal.
import { test, expect } from '@playwright/test';
import { vigilar, conPerfil, sinViolaciones } from './ayuda.js';

// Foto de prueba: un JPEG chiquito dibujado en el navegador
const foto = page => page.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 60; c.height = 80;
  const x = c.getContext('2d'); x.fillStyle = '#3B8FE0'; x.fillRect(0, 0, 60, 80);
  const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg'));
  return [...new Uint8Array(await b.arrayBuffer())];
}).then(bytes => ({ name: 'yo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(bytes) }));

test('M-H1 cerrar el día deja el sello en el calendario y en Hoy', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.goto('/index.html#/cierre');
  await expect(page.getByRole('heading', { name: 'Cerrar hoy' })).toBeVisible();
  await expect(page.locator('.cierre__lista li')).toHaveCount(4);
  await page.getByRole('radio', { name: 'Bien' }).click();
  await sinViolaciones(page, 'cerrar el día');
  await page.getByRole('button', { name: 'Sellar hoy' }).click();
  await expect(page).toHaveURL(/#\/hoy/);
  await expect(page.getByRole('heading', { name: 'Día sellado' })).toBeVisible();
  await page.goto('/index.html#/cierre');
  await expect(page.locator('.calendario .hoy .sello')).toHaveCount(1);
  await expect(page.getByText(/1.*día.*de bronce|1 de bronce/)).toBeVisible();
  expect(errores).toEqual([]);
});

test('M-H2 comodín en la racha y festejo por kilo con su equivalencia', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.evaluate(async () => {
    const { guardarComida } = await import('/js/registro.js');
    const { hoy, guardar } = await import('/js/db.js');
    const dia = n => { const d = new Date(); d.setDate(d.getDate() - n); return hoy(d); };
    // 8 días seguidos, un hueco ayer-de-ayer, y ayer anotado: el comodín lo salva
    for (const n of [10, 9, 8, 7, 6, 5, 4, 3, 1]) {
      await guardarComida({ fecha: dia(n), hora: '13:00', momento: 'almuerzo', items: [{ nombre: 'Pan', emoji: '🍞', unidad: 'g', kcal: 300, prot: 10, carb: 50, grasa: 5, fibra: 2, g: 100 }] });
    }
    for (const [n, kg] of [[10, 80], [7, 79.5], [4, 78.6], [0, 77.8]]) await guardar('peso', { fecha: dia(n), kg });
  });
  await page.reload();
  await expect(page.getByRole('link', { name: /Racha: 9 días/ })).toBeVisible();
  await page.goto('/index.html#/racha');
  await expect(page.getByText(/Cada 7 días seguidos ganás uno/)).toBeVisible();
  // El día salvado se ve en la semana solo si cae en esta semana
  const salvado = await page.evaluate(async () => { const { hoy } = await import('/js/db.js'); const d = new Date(); d.setDate(d.getDate() - 2); return hoy(d); });
  const enSemana = await page.evaluate(async f => (await import('/js/retos.js')).semanaDe(new Date()).includes(f), salvado);
  await expect(page.getByLabel(/salvado con un comodín/)).toHaveCount(enSemana ? 1 : 0);
  await page.goto('/index.html#/logro?id=kilo-2');
  await expect(page.getByRole('heading', { name: '2 kilos menos' })).toBeVisible();
  await expect(page.getByText('Es como sacarte de encima dos paquetes de yerba de 1 kg.')).toBeVisible();
  expect(errores).toEqual([]);
});

test('M-H3 medidas, fotos con comparador y que las fotos no vayan en la copia', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.goto('/index.html#/medidas');
  await page.getByLabel('Cintura').fill('92');
  await page.getByLabel('Cadera').fill('104,5');
  await page.getByRole('button', { name: 'Guardar medidas' }).click();
  await expect(page.getByText('Medidas guardadas.')).toBeVisible();
  await expect(page.locator('.tabla-medidas tbody tr')).toHaveCount(1);
  await expect(page.locator('.tabla-medidas tbody')).toContainText('104,5');

  // Una foto vieja y la de hoy: aparece el comparador
  await page.evaluate(async () => {
    const { escribir } = await import('/js/motivacion.js');
    const c = document.createElement('canvas'); c.width = 30; c.height = 40;
    c.getContext('2d').fillRect(0, 0, 30, 40);
    await escribir('foto_progreso_2026-01-05', c.toDataURL('image/jpeg'));
  });
  await page.locator('[data-foto]').setInputFiles(await foto(page));
  await expect(page.locator('[data-comparar]')).toBeVisible();
  await page.getByLabel('Deslizá para comparar').fill('20');
  await expect(page.locator('.comparar__antes')).toHaveAttribute('style', /--corte:\s*20%/);
  await sinViolaciones(page, 'medidas y fotos');

  const copia = await page.evaluate(async () => JSON.parse(await (await import('/js/db.js')).exportarTodo()));
  expect(copia.config.some(c => c.clave.startsWith('foto_'))).toBe(false);
  expect(copia.config.some(c => c.clave === 'medidas')).toBe(true);
  expect(errores).toEqual([]);
});

test('M-H4 mi porqué aparece al volver después de unos días, y se puede cerrar', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.goto('/index.html#/porque');
  await page.getByLabel('Mi porqué').fill('Jugar a la pelota con mi familia sin cansarme');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(/Te lo vamos a recordar/)).toBeVisible();
  await sinViolaciones(page, 'mi porqué');
  await page.evaluate(async () => {
    const { guardar } = await import('/js/db.js');
    await guardar('config', { clave: 'ultimo_uso', valor: '2020-01-01' });
  });
  await page.goto('/index.html#/hoy');
  const t = page.getByRole('region', { name: 'Mi porqué' });
  await expect(t).toContainText('Volviste');
  await expect(t).toContainText('Jugar a la pelota con mi familia');
  await t.getByRole('button', { name: 'Gracias, sigo' }).click();
  await expect(t).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: /Calorías de hoy/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Mi porqué' })).toHaveCount(0);
  expect(errores).toEqual([]);
});

test('M-H5 antojo: el reloj arranca, suma agua y propone opciones que entran', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.getByRole('link', { name: 'Tengo antojo' }).click();
  await expect(page.getByRole('heading', { name: 'Tengo antojo' })).toBeVisible();
  await expect(page.locator('.antojo__ideas li').first()).toBeVisible();
  await page.getByRole('button', { name: 'Empezar los 10 minutos' }).click();
  await expect(page.locator('[data-reloj]')).toHaveText(/^9:5\d$/, { timeout: 5000 });
  await page.getByRole('button', { name: /Tomar un vaso de agua/ }).click();
  await expect(page.getByRole('button', { name: /Listo: \+250 ml/ })).toBeVisible();
  const ml = await page.evaluate(async () => (await import('/js/actividad.js')).aguaDelDia((await import('/js/db.js')).hoy()));
  expect(ml).toBe(250);
  await sinViolaciones(page, 'antojo');
  expect(errores).toEqual([]);
});

test('M-H6 Más tiene el grupo Motivación y Mi semana muestra el duelo', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.goto('/index.html#/mas');
  await expect(page.getByRole('heading', { name: 'Motivación' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Medidas y fotos/ })).toBeVisible();
  await page.goto('/index.html#/semana');
  await expect(page.getByRole('heading', { name: /VOS VS\./ })).toBeVisible();
  await expect(page.locator('.duelo__lista li')).toHaveCount(4);
  await sinViolaciones(page, 'semana con duelo');
  expect(errores).toEqual([]);
});
