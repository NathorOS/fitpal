// App de Android: en el navegador se ofrece la APK; con un Capacitor simulado, avisos y widget se programan.
import { test, expect } from '@playwright/test';
import { vigilar, conPerfil, sinViolaciones } from './ayuda.js';

// Capacitor falso: anota cada llamada a los plugins nativos en window.__nativo
const capacitorFalso = () => {
  window.__nativo = [];
  const pendientes = [];
  const anotar = (plugin, metodo, args) => { window.__nativo.push({ plugin, metodo, args: JSON.parse(JSON.stringify(args ?? null)) }); };
  const plugins = {
    LocalNotifications: {
      checkPermissions: async () => ({ display: window.__permiso ?? 'prompt' }),
      requestPermissions: async () => { window.__permiso = 'granted'; return { display: 'granted' }; },
      createChannel: async a => anotar('LocalNotifications', 'createChannel', a),
      getPending: async () => ({ notifications: [...pendientes] }),
      cancel: async a => { anotar('LocalNotifications', 'cancel', a); pendientes.length = 0; },
      schedule: async a => { anotar('LocalNotifications', 'schedule', a); pendientes.push(...a.notifications.map(n => ({ id: n.id }))); },
      addListener: () => ({ remove() {} }),
    },
    NathorWidget: { actualizar: async a => anotar('NathorWidget', 'actualizar', a) },
    TextToSpeech: { speak: async a => anotar('TextToSpeech', 'speak', a), stop: async () => {} },
    BackgroundGeolocation: { addWatcher: async () => 'w1', removeWatcher: async () => {} },
  };
  window.Capacitor = { isNativePlatform: () => true, registerPlugin: n => plugins[n], Plugins: plugins };
};

test('N-W1 en el navegador, Más ofrece la app de Android con los pasos para pasar los datos', async ({ page }) => {
  const errores = vigilar(page);
  await conPerfil(page);
  await page.goto('/index.html#/mas');
  await page.getByRole('link', { name: /App de Android/ }).click();
  await expect(page.getByRole('heading', { name: 'App de Android' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Descargar la app/ })).toHaveAttribute('href', /releases\/latest\/download\/nathorfit\.apk$/);
  await expect(page.getByText(/Copiar mis datos/)).toBeVisible();
  await sinViolaciones(page, 'app de android');
  expect(errores).toEqual([]);
});

test('N-A1 en la app: Inicio actualiza el widget, ofrece los avisos y se programan', async ({ page }) => {
  await page.addInitScript(capacitorFalso);
  const errores = vigilar(page);
  await conPerfil(page);
  await expect(page.getByRole('heading', { name: 'Activá los avisos' })).toBeVisible();
  const widget = await page.evaluate(() => window.__nativo.filter(x => x.plugin === 'NathorWidget').at(-1)?.args);
  expect(widget).toMatchObject({ conMeta: true, comido: 0, racha: 0 });
  expect(widget.quedan).toBeGreaterThan(1000);

  await page.getByRole('link', { name: 'Elegir avisos' }).click();
  await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible();
  await page.getByLabel('Recibir avisos').check();
  await expect(page.getByText(/avisos programados para los próximos días/)).toBeVisible();
  const prog = await page.evaluate(() => window.__nativo.filter(x => x.metodo === 'schedule').at(-1).args.notifications);
  expect(prog.length).toBeGreaterThan(10);
  expect(prog.every(n => n.channelId === 'avisos' && n.smallIcon === 'ic_stat_nathor')).toBe(true);

  // Apagar el agua saca esos avisos
  await page.getByLabel('Tomar agua', { exact: true }).uncheck();
  await expect.poll(async () => page.evaluate(() => window.__nativo.filter(x => x.metodo === 'schedule').at(-1).args.notifications.some(n => n.title === 'Un vaso de agua'))).toBe(false);
  await page.getByLabel('Hora de cerrar el día').fill('22:15');
  await page.getByLabel('Hora de cerrar el día').blur();
  await sinViolaciones(page, 'avisos en la app');
  // Más muestra "Avisos" y no "App de Android"
  await page.goto('/index.html#/mas');
  await expect(page.getByRole('link', { name: /^Avisos/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /App de Android/ })).toHaveCount(0);
  expect(errores).toEqual([]);
});

test('N-A2 en la app, la voz usa la del teléfono', async ({ page }) => {
  await page.addInitScript(capacitorFalso);
  await conPerfil(page);
  await page.evaluate(async () => (await import('/js/sonido.js')).decir('Parte dos: trotá suave'));
  const voz = await page.evaluate(() => window.__nativo.find(x => x.plugin === 'TextToSpeech')?.args);
  expect(voz).toMatchObject({ text: 'Parte dos: trotá suave', lang: 'es-AR' });
});

test('N-P1 pasar los datos copiando en Chrome y pegando en la app nueva', async ({ browser }) => {
  const viejo = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const a = await viejo.newPage();
  await conPerfil(a);
  await a.evaluate(async () => {
    const { guardarComida } = await import('/js/registro.js');
    const { hoy } = await import('/js/db.js');
    await guardarComida({ fecha: hoy(), hora: '13:00', momento: 'almuerzo', items: [{ nombre: 'Milanesa', emoji: '🥩', unidad: 'g', kcal: 450, prot: 30, carb: 20, grasa: 25, fibra: 1, g: 150 }] });
  });
  await a.goto('/index.html#/perfil');
  await a.getByText('Pasar mis datos a la app de Android').click();
  await a.getByRole('button', { name: 'Copiar mis datos' }).click();
  await expect(a.getByText(/Listo: copiaste tus datos/)).toBeVisible();
  const copiado = await a.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copiado)._app).toBe('nathorfit');
  await viejo.close();

  const nuevo = await browser.newContext();
  const b = await nuevo.newPage();
  const errores = vigilar(b);
  b.on('dialog', d => d.accept());
  await b.goto('/index.html#/onboarding');
  await b.getByText('Pegar mis datos (copiados desde Chrome)').click();
  await b.getByLabel('Pegar mis datos').fill(copiado);
  await b.getByRole('button', { name: 'Recuperar mis datos' }).click();
  await expect(b.getByRole('heading', { name: /Calorías de hoy/ })).toBeVisible();
  await expect(b.locator('.tanque__dato b')).toHaveText('450');
  expect(errores).toEqual([]);
  await nuevo.close();
});
