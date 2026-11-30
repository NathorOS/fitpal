import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LADO, celdaDe, limitesDe, celdasDeTramo, celdasDeSalida, territorio, nivelDe, rango, tocaLugar, estadoLugares,
  urlMapa, urlDestacados, leerMapa, leerDestacados, mezclarLugares, unirLugares, lugarPropio,
} from '../www/js/pueblo.js';
import { nuevaPartida, avanzar, pausar, elegirFantasma, sombraFantasma, distancia } from '../www/js/salida.js';

const M = 1 / 111195;
const LAT = -34.6, LON = -58.4, T0 = 1_700_000_000_000;
const norte = m => [LAT + m * M, LON];

test('cada punto cae en un casillero de ~100 m que lo contiene', () => {
  const c = limitesDe(celdaDe(LAT, LON));
  assert.ok(c.minlat <= LAT && LAT < c.maxlat && c.minlon <= LON && LON < c.maxlon);
  assert.ok(Math.abs(distancia({ lat: c.minlat, lon: c.minlon }, { lat: c.maxlat, lon: c.minlon }) - LADO) < 1);
  assert.ok(Math.abs(distancia({ lat: c.minlat, lon: c.minlon }, { lat: c.minlat, lon: c.maxlon }) - LADO) < 1);
});

test('un tramo largo pinta todos los casilleros del camino, sin huecos', () => {
  const n = celdasDeTramo(norte(0), norte(500)).length;
  assert.ok(n >= 5 && n <= 6, String(n));
});

test('salidas viejas (sin casilleros): salen del recorrido y los saltos enormes no cuentan', () => {
  const s = { ruta: [norte(0), norte(200), norte(5000), norte(5100)] };
  const c = celdasDeSalida(s);
  assert.ok(c.includes(celdaDe(...norte(100))));
  assert.ok(c.includes(celdaDe(...norte(5050))));
  assert.ok(!c.includes(celdaDe(...norte(2500))));
});

test('volver a pasar sube el nivel: tuyo → conocido (3) → dominado (7)', () => {
  const s = { celdas: ['1:1', '1:1', '1:2'] };
  assert.equal(territorio([s, s, s]).get('1:1'), 3);
  assert.deepEqual([0, 1, 3, 7].map(nivelDe), [0, 1, 2, 3]);
  assert.equal(rango(0).nombre, 'Recién llegado');
  assert.equal(rango(20).siguiente.faltan, 20);
  assert.equal(rango(999).siguiente, null);
});

test('un lugar se desbloquea pasando cerca, no de lejos', () => {
  const plaza = { id: 'a', minlat: norte(300)[0], maxlat: norte(360)[0], minlon: LON - 20 * M, maxlon: LON + 20 * M };
  const lejos = { id: 'b', minlat: norte(2000)[0], maxlat: norte(2050)[0], minlon: LON, maxlon: LON };
  const salida = { celdas: celdasDeTramo(norte(0), norte(600)) };
  assert.ok(salida.celdas.some(k => tocaLugar(k, plaza)));
  const [a, b] = estadoLugares([plaza, lejos], [salida]);
  assert.deepEqual([a.visitas, a.nivel, b.visitas, b.nivel], [1, 1, 0, 0]);
});

test('las búsquedas mandan solo la zona redondeada', () => {
  for (const u of [urlMapa(-34.6012345, -58.4098765), urlDestacados(-34.6012345, -58.4098765)]) {
    assert.ok(u.includes('-34.601') && u.includes('-58.410'), u);
    assert.ok(!u.includes('6012345') && !u.includes('4098765'));
  }
});

const pagina = (pageid, title, description, extra = {}) => ({ pageid, title, description, coordinates: [{ lat: LAT, lon: LON }], ...extra });
const FOTO = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Plaza.jpg/480px-Plaza.jpg';

test('destacados: quedan los lugares visitables, con foto solo si es una foto de Wikimedia', () => {
  const d = leerDestacados({ query: { pages: {
    1: pagina(1, 'Plaza de Mayo', 'plaza en la ciudad', { thumbnail: { source: FOTO }, pageimage: 'Plaza.jpg' }),
    2: pagina(2, 'Estación Inés Indart', 'estación ferroviaria en Argentina'),
    3: pagina(3, 'Banco Galicia', 'banco argentino'),
    4: pagina(4, 'Inés Indart', 'asentamiento humano en Argentina'),
    5: pagina(5, 'Bombardeo de la plaza de Mayo', 'bombardeo en Buenos Aires'),
    6: pagina(6, 'Cabildo (Buenos Aires)', 'edificio gubernamental colonial', { thumbnail: { source: FOTO }, pageimage: 'Cabildo_logo.png' }),
    7: pagina(7, 'Museo trucho', 'museo', { thumbnail: { source: 'https://malo.example/x.jpg' }, pageimage: 'x.jpg' }),
  } } });
  assert.deepEqual(d.map(l => [l.nombre, l.tipo, Boolean(l.foto)]),
    [['Plaza de Mayo', 'plaza', true], ['Estación Inés Indart', 'estacion', false], ['Cabildo', 'cultura', false], ['Museo trucho', 'cultura', false]]);
  assert.ok(d.every(l => l.destacado));
});

const punto = (osm_id, name, osm_key, osm_value, extra = {}, lat = LAT, lon = LON) => ({ properties: { osm_type: 'W', osm_id, name, osm_key, osm_value, ...extra }, geometry: { coordinates: [lon, lat] } });

test('mapa y destacados se juntan sin repetidos: el destacado toma el contorno de la plaza', () => {
  const mapa = leerMapa({ features: [
    punto(1, 'Plaza de Mayo', 'leisure', 'park', { extent: [LON - 0.002, LAT + 0.001, LON + 0.002, LAT - 0.001] }),
    punto(2, 'Club del Barrio', 'leisure', 'sports_centre', {}, LAT + 0.01),
    punto(3, '', 'leisure', 'park'), punto(4, 'Kiosco', 'shop', 'kiosk'),
  ] });
  assert.deepEqual(mapa.map(l => l.tipo), ['plaza', 'deporte']);
  const dest = [{ id: 'wiki/1', nombre: 'Plaza de Mayo', tipo: 'plaza', destacado: true, minlat: LAT, maxlat: LAT, minlon: LON, maxlon: LON }];
  const m = mezclarLugares(dest, mapa, LAT, LON);
  assert.deepEqual(m.map(l => l.id), ['wiki/1', 'W/2']);
  assert.ok(m[0].maxlon - m[0].minlon > 0.003);
  assert.equal(unirLugares(m, m).length, 2);
});

test('los lugares que agregás se validan y no se pierden al sumar búsquedas', () => {
  assert.equal(lugarPropio('  ', 'plaza', LAT, LON), null);
  const mio = lugarPropio('La canchita', 'cualquiera', LAT, LON, 5);
  assert.deepEqual([mio.id, mio.tipo, mio.mio], ['mio/5', 'plaza', true]);
  const muchos = Array.from({ length: 600 }, (_, i) => ({ id: `W/${i}` }));
  assert.ok(unirLugares([mio], muchos).some(l => l.id === 'mio/5'));
});

test('si un servicio falla se usa el otro, y si fallan los dos se avisa', async () => {
  const { buscarLugares } = await import('../www/js/pueblo.js');
  await assert.rejects(buscarLugares(LAT, LON, async () => ({ ok: false, status: 503 })), /503/);
});

test('un destacado ganado suma para los premios del cuarto', async () => {
  const { premiosPueblo } = await import('../www/js/misiones.js');
  assert.equal(premiosPueblo([{ id: 'pueblo-lugar-wiki/1' }, { id: 'pueblo-lugar-wiki/2' }]).length, 1);
});

test('la partida anota los casilleros y lo movido en pausa no cuenta', () => {
  const est = nuevaPartida({ modo: 'caminar', ahora: T0 });
  const punto = (m, s) => avanzar(est, { lat: norte(m)[0], lon: LON, acc: 5, t: T0 + s * 1000 });
  for (let i = 0; i <= 30; i++) punto(i * 10, i * 7);
  assert.ok(est.celdas.length >= 3);
  pausar(est, true, T0 + 220000); pausar(est, false, T0 + 900000);
  punto(3000, 901);
  assert.ok(!est.celdas.includes(celdaDe(...norte(1500))));
});

const marcas = [[0, 0], [100, 200], [200, 400], [300, 600]];
const vieja = (id, desde, segMov) => ({ id, modo: 'caminar', km: 0.6, segMov, marcas, ruta: [norte(desde), norte(desde + 600)] });

test('el fantasma elegido es el más rápido que salió desde donde estás', () => {
  const lista = [vieja(1, 0, 400), vieja(2, 5000, 250)];
  assert.equal(elegirFantasma(lista, 'caminar').id, 2);
  const f = elegirFantasma(lista, 'caminar', { lat: LAT, lon: LON });
  assert.deepEqual([f.id, f.mismoLugar], [1, true]);
  assert.equal(elegirFantasma(lista, 'caminar', { lat: LAT + 1, lon: LON }).mismoLugar, false);
});

test('la sombra va adelante por su recorrido, o en tu dirección si es otro lugar', () => {
  const mismo = { fantasma: elegirFantasma([vieja(1, 0, 300)], 'caminar', { lat: LAT, lon: LON }), segMov: 100, metros: 50, ruta: [norte(0), norte(50)] };
  const a = sombraFantasma(mismo);
  assert.equal(a.dif, 150);
  assert.ok(Math.abs(distancia({ lat: LAT, lon: LON }, { lat: a.punto[0], lon: a.punto[1] }) - 200) < 2);

  const otro = { ...mismo, fantasma: { ...mismo.fantasma, mismoLugar: false } };
  const b = sombraFantasma(otro);
  assert.ok(b.punto[0] > norte(50)[0]);                       // sigue hacia el norte, delante tuyo
  const atras = sombraFantasma({ ...otro, metros: 400, ruta: [norte(0), norte(400)] });
  assert.equal(atras.dif, -200);
  assert.ok(atras.punto[0] < norte(400)[0]);
  assert.equal(sombraFantasma({ ...otro, fantasma: null }), null);
});
