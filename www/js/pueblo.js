// "Mi pueblo": el mapa dividido en casilleros de una cuadra. Cada casillero que pisás en una salida
// con GPS queda tuyo, y los lugares (plazas, clubes, escuelas…) se desbloquean cuando pasás cerca.
// Arriba todo es puro y con tests (tests/pueblo.test.js). Abajo, base de datos y la búsqueda de lugares.

export const LADO = 100;                 // m de lado de cada casillero
const G = 111195;                        // metros por grado de latitud
const rad = g => (g * Math.PI) / 180;
const DLAT = LADO / G;
const dLonDe = fila => LADO / (G * Math.cos(rad((fila + 0.5) * DLAT)));

/** Nombre del casillero donde cae un punto: "fila:columna". */
export function celdaDe(lat, lon) {
  const fila = Math.floor(lat / DLAT);
  return `${fila}:${Math.floor(lon / dLonDe(fila))}`;
}

/** Esquinas de un casillero: { minlat, minlon, maxlat, maxlon }. */
export function limitesDe(clave) {
  const [fila, col] = clave.split(':').map(Number);
  const dLon = dLonDe(fila);
  return { minlat: fila * DLAT, maxlat: (fila + 1) * DLAT, minlon: col * dLon, maxlon: (col + 1) * dLon };
}

const metrosEntre = (la0, lo0, la1, lo1) => Math.hypot((la1 - la0) * G, (lo1 - lo0) * G * Math.cos(rad((la0 + la1) / 2)));

/** Casilleros que toca un tramo recto entre dos puntos [lat, lon] (se mira cada 20 m). */
export function celdasDeTramo(a, b) {
  const n = Math.max(1, Math.ceil(metrosEntre(a[0], a[1], b[0], b[1]) / 20));
  const out = new Set();
  for (let i = 0; i <= n; i++) out.add(celdaDe(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n));
  return [...out];
}

export const SALTO_MAXIMO = 1000;        // m: un tramo más largo se toma como un salto (no se cuenta)

/** Casilleros de una salida guardada. Las viejas no los tienen: se calculan con su recorrido. */
export function celdasDeSalida(s) {
  if (s.celdas?.length) return s.celdas;
  const r = s.ruta ?? [];
  const out = new Set(r.length ? [celdaDe(r[0][0], r[0][1])] : []);
  for (let i = 1; i < r.length; i++) {
    if (metrosEntre(r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]) > SALTO_MAXIMO) continue;
    celdasDeTramo(r[i - 1], r[i]).forEach(k => out.add(k));
  }
  return [...out];
}

/** Map casillero → en cuántas salidas lo pisaste. */
export function territorio(salidas) {
  const t = new Map();
  for (const s of salidas) for (const k of new Set(celdasDeSalida(s))) t.set(k, (t.get(k) ?? 0) + 1);
  return t;
}

/** 1 = tuyo (1 visita) · 2 = conocido (3) · 3 = dominado (7). */
export const nivelDe = visitas => (visitas >= 7 ? 3 : visitas >= 3 ? 2 : visitas >= 1 ? 1 : 0);

export const RANGOS = [
  [0, 'Recién llegado'], [1, 'Vecino nuevo'], [15, 'Vecino de la cuadra'], [40, 'Conocido en el barrio'],
  [80, 'Referente del barrio'], [150, 'Dueño del barrio'], [300, 'Leyenda del pueblo'],
];
export function rango(cuadras) {
  let i = 0;
  while (i + 1 < RANGOS.length && cuadras >= RANGOS[i + 1][0]) i += 1;
  const sig = RANGOS[i + 1];
  return {
    nombre: RANGOS[i][1], siguiente: sig ? { nombre: sig[1], faltan: sig[0] - cuadras } : null,
    avance: sig ? (cuadras - RANGOS[i][0]) / (sig[0] - RANGOS[i][0]) : 1,
  };
}

export const ALCANCE = 60;               // m: pasar a esta distancia alcanza (no hace falta entrar)

/** ¿Pisar este casillero cuenta como pasar por el lugar? */
export function tocaLugar(clave, l) {
  const c = limitesDe(clave);
  const lat = (c.minlat + c.maxlat) / 2, lon = (c.minlon + c.maxlon) / 2;
  const cercaLat = Math.min(Math.max(lat, l.minlat), l.maxlat), cercaLon = Math.min(Math.max(lon, l.minlon), l.maxlon);
  return metrosEntre(lat, lon, cercaLat, cercaLon) <= ALCANCE;
}

/** Cada lugar con sus visitas (salidas que pasaron cerca) y su nivel. */
export function estadoLugares(lugares, salidas) {
  const porSalida = salidas.map(celdasDeSalida);
  return lugares.map(l => {
    const visitas = porSalida.filter(celdas => celdas.some(k => tocaLugar(k, l))).length;
    return { ...l, visitas, nivel: nivelDe(visitas) };
  });
}

// --- Lugares del pueblo (datos de OpenStreetMap) ---
const TIPOS = [
  { id: 'plaza', nombre: 'Plaza o parque', filtro: ['["leisure"~"^(park|garden)$"]', '["place"="square"]'], es: t => /^(park|garden)$/.test(t.leisure) || t.place === 'square' },
  { id: 'deporte', nombre: 'Club o cancha', filtro: ['["leisure"~"^(sports_centre|stadium|pitch|track)$"]', '["club"="sport"]'], es: t => /^(sports_centre|stadium|pitch|track)$/.test(t.leisure) || t.club === 'sport' },
  { id: 'estudio', nombre: 'Escuela o biblioteca', filtro: ['["amenity"~"^(school|university|library)$"]'], es: t => /^(school|university|library)$/.test(t.amenity) },
  { id: 'cultura', nombre: 'Lugar con historia', filtro: ['["tourism"~"^(museum|attraction|viewpoint)$"]', '["historic"~"^(monument|memorial|building)$"]', '["amenity"~"^(townhall|theatre|arts_centre|place_of_worship)$"]'], es: t => Boolean(t.tourism || t.historic) || /^(townhall|theatre|arts_centre|place_of_worship)$/.test(t.amenity) },
  { id: 'estacion', nombre: 'Estación o terminal', filtro: ['["railway"="station"]', '["amenity"="bus_station"]'], es: t => t.railway === 'station' || t.amenity === 'bus_station' },
];
export const tipoLugar = id => TIPOS.find(t => t.id === id)?.nombre ?? 'Lugar';

export const RADIO_BUSQUEDA = 2000;
export const MAX_LUGARES = 200;

/** Consulta para el servidor de lugares. La posición va redondeada a ~100 m. */
export function consultaLugares(lat, lon, radio = RADIO_BUSQUEDA) {
  const a = `(around:${radio},${lat.toFixed(3)},${lon.toFixed(3)})["name"]`;
  return `[out:json][timeout:25];(${TIPOS.flatMap(t => t.filtro).map(f => `nwr${a}${f};`).join('')});out tags bb 400;`;
}

/** Convierte la respuesta en lugares limpios, sin repetidos y del más cercano al más lejano. */
export function leerLugares(json, lat, lon) {
  const vistos = new Set();
  const out = [];
  for (const e of json?.elements ?? []) {
    const nombre = String(e.tags?.name ?? '').trim().slice(0, 60);
    const tipo = TIPOS.find(t => t.es(e.tags ?? {}));
    const b = e.bounds ?? (e.lat != null ? { minlat: e.lat, maxlat: e.lat, minlon: e.lon, maxlon: e.lon } : null);
    if (!nombre || !tipo || !b || vistos.has(nombre.toLowerCase())) continue;
    if (![b.minlat, b.maxlat, b.minlon, b.maxlon].every(Number.isFinite)) continue;
    vistos.add(nombre.toLowerCase());
    out.push({ id: `${e.type}/${e.id}`, nombre, tipo: tipo.id, minlat: b.minlat, maxlat: b.maxlat, minlon: b.minlon, maxlon: b.maxlon });
  }
  const lejos = l => metrosEntre(lat, lon, (l.minlat + l.maxlat) / 2, (l.minlon + l.maxlon) / 2);
  return out.sort((a, b) => lejos(a) - lejos(b)).slice(0, MAX_LUGARES);
}

/** Suma lugares nuevos a los ya guardados (por si buscás en otro barrio). */
export function unirLugares(guardados, nuevos) {
  const m = new Map(guardados.map(l => [l.id, l]));
  nuevos.forEach(l => m.set(l.id, l));
  return [...m.values()].slice(-MAX_LUGARES * 2);
}

// ---------------------------------------------------------------------------
const db = () => import('./db.js');
const CLAVE = 'pueblo_lugares';
export const SERVIDOR_LUGARES = 'https://overpass-api.de/api/interpreter';

export async function lugaresGuardados() {
  const { obtener } = await db();
  return (await obtener('config', CLAVE))?.valor ?? [];
}

/** Busca los lugares alrededor de un punto, los guarda en el teléfono y devuelve la lista completa. */
export async function buscarLugares(lat, lon, pedir = fetch) {
  const res = await pedir(SERVIDOR_LUGARES, { method: 'POST', body: new URLSearchParams({ data: consultaLugares(lat, lon) }) });
  if (!res.ok) throw new Error(`El servidor de lugares respondió ${res.status}`);
  const nuevos = leerLugares(await res.json(), lat, lon);
  const todos = unirLugares(await lugaresGuardados(), nuevos);
  const { guardar } = await db();
  await guardar('config', { clave: CLAVE, valor: todos });
  return { todos, nuevos: nuevos.length };
}
