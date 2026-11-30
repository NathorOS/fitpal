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
export const ALCANCE_DESTACADO = 120;    // m: los destacados suelen ser un solo punto en el mapa

/** ¿Pisar este casillero cuenta como pasar por el lugar? */
export function tocaLugar(clave, l) {
  const c = limitesDe(clave);
  const lat = (c.minlat + c.maxlat) / 2, lon = (c.minlon + c.maxlon) / 2;
  const cercaLat = Math.min(Math.max(lat, l.minlat), l.maxlat), cercaLon = Math.min(Math.max(lon, l.minlon), l.maxlon);
  return metrosEntre(lat, lon, cercaLat, cercaLon) <= (l.destacado ? ALCANCE_DESTACADO : ALCANCE);
}

/** Cada lugar con sus visitas (salidas que pasaron cerca) y su nivel. */
export function estadoLugares(lugares, salidas) {
  const porSalida = salidas.map(celdasDeSalida);
  return lugares.map(l => {
    const visitas = porSalida.filter(celdas => celdas.some(k => tocaLugar(k, l))).length;
    return { ...l, visitas, nivel: nivelDe(visitas) };
  });
}

// --- Lugares del pueblo: destacados con foto (Wikipedia) y el resto del mapa (OpenStreetMap) ---
const TIPOS = [
  { id: 'plaza', nombre: 'Plaza o parque', tags: ['leisure:park', 'leisure:garden', 'place:square', 'leisure:nature_reserve'] },
  { id: 'deporte', nombre: 'Club o cancha', tags: ['leisure:sports_centre', 'leisure:stadium', 'leisure:pitch', 'leisure:track', 'club:sport'] },
  { id: 'estudio', nombre: 'Escuela o biblioteca', tags: ['amenity:school', 'amenity:university', 'amenity:library'] },
  { id: 'cultura', nombre: 'Lugar con historia', tags: ['tourism:museum', 'tourism:attraction', 'tourism:viewpoint', 'historic:monument', 'historic:memorial', 'amenity:townhall', 'amenity:theatre', 'amenity:arts_centre', 'amenity:place_of_worship'] },
  { id: 'estacion', nombre: 'Estación o terminal', tags: ['railway:station', 'amenity:bus_station'] },
];
export const tipoLugar = id => TIPOS.find(t => t.id === id)?.nombre ?? 'Lugar';
export const TIPOS_LUGAR = TIPOS.map(({ id, nombre }) => ({ id, nombre }));
const tipoDeTag = tag => TIPOS.find(t => t.tags.includes(tag))?.id ?? null;

export const MAX_LUGARES = 200;
const redondo = v => v.toFixed(3);       // ~100 m: es lo único que sale del teléfono
const sinTildes = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Dirección de búsqueda en Photon (datos de OpenStreetMap). */
export function urlMapa(lat, lon) {
  const tags = TIPOS.flatMap(t => t.tags).map(t => `&osm_tag=${t}`).join('');
  return `https://photon.komoot.io/reverse?lat=${redondo(lat)}&lon=${redondo(lon)}&radius=5&limit=60${tags}`;
}

export function leerMapa(json) {
  const out = [];
  for (const f of json?.features ?? []) {
    const p = f.properties ?? {};
    const nombre = String(p.name ?? '').trim().slice(0, 60);
    const tipo = tipoDeTag(`${p.osm_key}:${p.osm_value}`);
    const [lon, lat] = f.geometry?.coordinates ?? [];
    if (!nombre || !tipo || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const [minlon, maxlat, maxlon, minlat] = Array.isArray(p.extent) && p.extent.every(Number.isFinite) ? p.extent : [lon, lat, lon, lat];
    out.push({ id: `${p.osm_type}/${p.osm_id}`, nombre, tipo, minlat, maxlat, minlon, maxlon });
  }
  return out;
}

/** Dirección de búsqueda de artículos de Wikipedia cerca (hasta 10 km), con su foto. */
export function urlDestacados(lat, lon) {
  return 'https://es.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch'
    + `&ggscoord=${redondo(lat)}%7C${redondo(lon)}&ggsradius=10000&ggslimit=50`
    + '&prop=coordinates%7Cpageimages%7Cdescription&colimit=max&pilimit=50&piprop=thumbnail%7Cname&pithumbsize=480';
}

// De Wikipedia solo sirven los lugares que se pueden visitar (nada de empresas, hechos históricos ni pueblos enteros)
const NO_ES_LUGAR = /^(entidad|banco|empresa|compania|autoridad|regulador|agencia|antigua agencia|organismo|institucion|asociacion|principal|asentamiento|ciudad|localidad|municipio|partido|departamento|barrio|provincia|pais|region|area|aglomeracion|bombardeo|batalla|atentado|incendio|masacre|accidente|avenida|calle|ruta|autopista|linea|grupo|gobierno|poder|partido politico|diario|revista|radio|canal|persona|futbolista|escritor|politico)\b/;
const CLASES = [
  ['plaza', /\b(plaza|plazoleta|parque|paseo|reserva|laguna|lago|rio|arroyo|playa|balneario|costanera|bosque|jardin|isla|dique|sierra|cerro|cascada)\b/],
  ['deporte', /\b(estadio|club|cancha|polideportivo|autodromo|hipodromo|velodromo)\b/],
  ['estacion', /\b(estacion|terminal|apeadero|aeropuerto|puerto)\b/],
  ['estudio', /\b(escuela|colegio|universidad|facultad|biblioteca|instituto|laboratorio)\b/],
  ['cultura', /\b(museo|monumento|iglesia|catedral|basilica|capilla|templo|santuario|parroquia|teatro|palacio|cabildo|castillo|fuerte|faro|puente|cementerio|mercado|estancia|casa|edificio|torre|obelisco|piramide|mural|escultura|centro cultural|mirador|pasaje|galeria|aduana|hotel)\b/],
];
const FOTO_NO = /(logo|escudo|emblema|bandera|mapa|map|seal|coat)|\.svg$/i;
/** Solo fotos servidas por Wikimedia (una copia de seguridad editada a mano no puede meter otra dirección). */
export const esFotoWiki = u => typeof u === 'string' && /^https:\/\/(upload|thumb)\.wikimedia\.org\/[^"'<>\s]+$/.test(u);

export function leerDestacados(json) {
  const out = [];
  for (const p of Object.values(json?.query?.pages ?? {})) {
    const nombre = String(p.title ?? '').trim();
    const c = p.coordinates?.[0];
    if (!nombre || !Number.isFinite(c?.lat) || !Number.isFinite(c?.lon)) continue;
    const desc = sinTildes(p.description);
    if (NO_ES_LUGAR.test(desc)) continue;
    // Primero lo que dice el nombre ("Estación X", "Plaza Y") y después la descripción
    const tipo = (CLASES.find(([, re]) => re.test(sinTildes(nombre))) ?? CLASES.find(([, re]) => re.test(desc)))?.[0];
    if (!tipo) continue;
    const conFoto = esFotoWiki(p.thumbnail?.source) && !FOTO_NO.test(p.pageimage ?? '');
    out.push({
      id: `wiki/${p.pageid}`, nombre: nombre.replace(/\s*\([^)]*\)$/, '').slice(0, 60), tipo, destacado: true,
      detalle: String(p.description ?? '').slice(0, 120),
      ...(conFoto ? { foto: p.thumbnail.source, archivo: String(p.pageimage ?? '') } : {}),
      minlat: c.lat, maxlat: c.lat, minlon: c.lon, maxlon: c.lon,
    });
  }
  return out;
}

const centroDe = l => [(l.minlat + l.maxlat) / 2, (l.minlon + l.maxlon) / 2];
const distanciaEntre = (a, b) => metrosEntre(...centroDe(a), ...centroDe(b));

/**
 * Junta destacados y lugares del mapa: sin repetidos (mismo nombre a menos de 400 m), los destacados primero y
 * cada grupo del más cercano al más lejano. Un destacado que también está en el mapa toma su contorno.
 */
export function mezclarLugares(destacados, mapa, lat, lon) {
  const yo = { minlat: lat, maxlat: lat, minlon: lon, maxlon: lon };
  const orden = lista => [...lista].sort((a, b) => distanciaEntre(yo, a) - distanciaEntre(yo, b));
  const out = [];
  const igual = (a, b) => sinTildes(a.nombre) === sinTildes(b.nombre) && distanciaEntre(a, b) < 400;
  for (const l of [...orden(destacados), ...orden(mapa)]) {
    const ya = out.find(x => igual(x, l));
    if (!ya) { out.push({ ...l }); continue; }
    if (ya.destacado && !l.destacado) {
      ya.minlat = Math.min(ya.minlat, l.minlat); ya.maxlat = Math.max(ya.maxlat, l.maxlat);
      ya.minlon = Math.min(ya.minlon, l.minlon); ya.maxlon = Math.max(ya.maxlon, l.maxlon);
    }
  }
  return out.slice(0, MAX_LUGARES);
}

/** Suma lugares nuevos a los ya guardados (por si buscás en otro barrio). Los que agregaste vos no se pierden. */
export function unirLugares(guardados, nuevos) {
  const m = new Map(guardados.map(l => [l.id, l]));
  nuevos.forEach(l => m.set(l.id, l));
  const todos = [...m.values()];
  const mios = todos.filter(l => l.mio);
  return [...mios, ...todos.filter(l => !l.mio).slice(-(MAX_LUGARES * 2 - mios.length))];
}

/** Un lugar que agregás vos, parado en el lugar. */
export function lugarPropio(nombre, tipo, lat, lon, ahora = Date.now()) {
  const n = String(nombre ?? '').trim().slice(0, 40);
  if (!n || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { id: `mio/${ahora}`, nombre: n, tipo: TIPOS.some(t => t.id === tipo) ? tipo : 'plaza', mio: true, minlat: lat, maxlat: lat, minlon: lon, maxlon: lon };
}

// ---------------------------------------------------------------------------
const db = () => import('./db.js');
const CLAVE = 'pueblo_lugares';

export async function lugaresGuardados() {
  const { obtener } = await db();
  return (await obtener('config', CLAVE))?.valor ?? [];
}
async function guardarLugares(valor) {
  const { guardar } = await db();
  await guardar('config', { clave: CLAVE, valor });
}

async function traerJSON(url, pedir) {
  const corte = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(25000) } : {};
  const res = await pedir(url, corte);
  if (!res.ok) throw new Error(`El servidor respondió ${res.status}`);
  return res.json();
}

/**
 * Busca los lugares alrededor de un punto en los dos servicios a la vez: alcanza con que conteste uno.
 * Devuelve { todos, nuevos, destacados, falto: true si uno de los dos no contestó }.
 */
export async function buscarLugares(lat, lon, pedir = fetch) {
  const [wiki, mapa] = await Promise.allSettled([
    traerJSON(urlDestacados(lat, lon), pedir).then(leerDestacados),
    traerJSON(urlMapa(lat, lon), pedir).then(leerMapa),
  ]);
  if (wiki.status === 'rejected' && mapa.status === 'rejected') throw mapa.reason;
  const nuevos = mezclarLugares(wiki.value ?? [], mapa.value ?? [], lat, lon);
  const todos = unirLugares(await lugaresGuardados(), nuevos);
  await guardarLugares(todos);
  return { todos, nuevos: nuevos.length, destacados: nuevos.filter(l => l.destacado).length, falto: wiki.status === 'rejected' || mapa.status === 'rejected' };
}

export async function agregarLugarPropio(lugar) {
  const todos = unirLugares(await lugaresGuardados(), [lugar]);
  await guardarLugares(todos);
  return todos;
}
export async function borrarLugar(id) {
  const todos = (await lugaresGuardados()).filter(l => l.id !== id);
  await guardarLugares(todos);
  return todos;
}
