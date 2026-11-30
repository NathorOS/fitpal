// Modo partido: cronómetro, resultado y tus tantos para fútbol, pádel y compañía.
// El teléfono queda al costado de la cancha. Funciones puras arriba (tests/partido.test.js).
import { kcalActividad, ACTIVIDADES } from './actividad.js';

export const DEPORTES = [
  { id: 'futbol', nombre: 'Fútbol', actividad: 'futbol', tantos: [1], mios: 'Goles tuyos' },
  { id: 'padel', nombre: 'Pádel', actividad: 'padel', tantos: [1], unidad: 'games' },
  { id: 'tenis', nombre: 'Tenis', actividad: 'padel', tantos: [1], unidad: 'games' },
  { id: 'basquet', nombre: 'Básquet', actividad: 'basquet', tantos: [1, 2, 3], mios: 'Puntos tuyos' },
  { id: 'voley', nombre: 'Vóley', actividad: 'voley', tantos: [1], unidad: 'sets' },
  { id: 'hockey', nombre: 'Hockey', actividad: 'hockey', tantos: [1], mios: 'Goles tuyos' },
];
export const deporteDe = id => DEPORTES.find(d => d.id === id) ?? DEPORTES[0];

export function nuevoPartido(deporte = 'futbol', ahora = Date.now()) {
  return { deporte: deporteDe(deporte).id, nosotros: 0, ellos: 0, mios: 0, acumulado: 0, desde: ahora };
}
/** Segundos jugados (el tiempo en pausa no cuenta). */
export const segundos = (p, ahora = Date.now()) => Math.floor((p.acumulado + (p.desde != null ? Math.max(0, ahora - p.desde) : 0)) / 1000);
export function alternarPausa(p, ahora = Date.now()) {
  return p.desde != null ? { ...p, acumulado: p.acumulado + Math.max(0, ahora - p.desde), desde: null } : { ...p, desde: ahora };
}
/** Suma (o resta, si n es negativo) tantos. Ninguno baja de cero y los tuyos no superan los del equipo. */
export function anotar(p, quien, n) {
  const q = { ...p };
  if (quien === 'mios') {
    q.mios = Math.max(0, p.mios + n);
    if (q.mios > q.nosotros) q.nosotros = q.mios;        // un tanto tuyo también es del equipo
  } else {
    q[quien] = Math.max(0, p[quien] + n);
    if (quien === 'nosotros') q.mios = Math.min(q.mios, q.nosotros);
  }
  return q;
}
export const resultadoDe = p => (p.nosotros > p.ellos ? 'Ganaste' : p.nosotros < p.ellos ? 'Perdiste' : 'Empate');

/** La fila que se guarda en `sesiones` (cuenta como actividad del día). */
export function filaPartido(p, { fecha, hora, kg, ahora = Date.now() }) {
  const d = deporteDe(p.deporte);
  const a = ACTIVIDADES.find(x => x.id === d.actividad);
  const minutos = Math.max(1, Math.round(segundos(p, ahora) / 60));
  const marcador = p.nosotros || p.ellos ? ` · ${resultadoDe(p)} ${p.nosotros}-${p.ellos}` : '';
  return {
    tipo: 'actividad', fuente: 'partido', fecha, hora, actividad: d.actividad, deporte: d.id, nombre: `${d.nombre}${marcador}`,
    emoji: a.emoji, minutos, kcal: kcalActividad(a.met, kg, minutos), nosotros: p.nosotros, ellos: p.ellos, mios: p.mios,
  };
}

// ---------------------------------------------------------------------------
const db = () => import('./db.js');
const CLAVE = 'partido_en_curso';
export async function partidoEnCurso() { const { obtener } = await db(); return (await obtener('config', CLAVE))?.valor ?? null; }
export async function guardarPartidoEnCurso(p) { const { guardar } = await db(); return guardar('config', { clave: CLAVE, valor: p }); }
export async function borrarPartidoEnCurso() { const { borrar } = await db(); return borrar('config', CLAVE); }
export async function guardarPartido(p, kg, ahora = new Date()) {
  const { guardar, hoy } = await db();
  const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  const id = await guardar('sesiones', filaPartido(p, { fecha: hoy(ahora), hora, kg, ahora: ahora.getTime() }));
  await borrarPartidoEnCurso();
  return id;
}
export async function partidos() {
  const { todos } = await db();
  return (await todos('sesiones')).filter(s => s.fuente === 'partido').sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`));
}
