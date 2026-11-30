// Chequeo de salud: sueño, ánimo, dolores y cuánto te costó cada entrenamiento.
// Con eso se calcula la carga de la semana (minutos × esfuerzo) y se sugiere cuándo aflojar.
// Es orientativo: no reemplaza a un profesional. Arriba todo es puro (tests/salud.test.js).
import { fechaLocal, ultimosDias } from './estadisticas.js';

export const ANIMOS = [
  { id: 'genial', nombre: 'Con todo' }, { id: 'bien', nombre: 'Bien' },
  { id: 'flojo', nombre: 'Con poca energía' }, { id: 'mal', nombre: 'Mal' },
];
export const DOLORES = ['Piernas', 'Rodillas', 'Tobillos o pies', 'Espalda', 'Hombros o brazos', 'Otro'];
export const textoEsfuerzo = n => (n >= 9 ? 'Al límite' : n >= 7 ? 'Fuerte' : n >= 5 ? 'Medio' : n >= 3 ? 'Suave' : n >= 1 ? 'Muy suave' : '');

export const cargaDe = s => (s.esfuerzo > 0 ? Math.round((s.minutos || 0) * s.esfuerzo) : 0);

/** Carga de las últimas `n` semanas (bloques de 7 días hasta hoy), de la más vieja a la actual. */
export function cargaSemanas(sesiones, ahora = new Date(), n = 4) {
  const out = [];
  for (let k = n - 1; k >= 0; k--) {
    const fin = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 7 * k);
    const dias = new Set(ultimosDias(7, fin));
    const suyas = sesiones.filter(s => dias.has(s.fecha));
    out.push({
      hasta: fechaLocal(fin), carga: suyas.reduce((a, s) => a + cargaDe(s), 0),
      sesiones: suyas.length, sinEsfuerzo: suyas.filter(s => !s.esfuerzo).length,
    });
  }
  return out;
}

/** Días seguidos entrenando, contando desde hoy (o desde ayer si hoy todavía no). */
export function diasSeguidos(sesiones, ahora = new Date()) {
  const con = new Set(sesiones.map(s => s.fecha));
  const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  if (!con.has(fechaLocal(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (con.has(fechaLocal(d))) { n += 1; d.setDate(d.getDate() - 1); }
  return n;
}

/**
 * Qué conviene hoy: { nivel: 'descanso'|'suave'|'dale'|'sin-datos', titulo, motivos: [] }.
 * dia: { sueno, animo, dolores: [], fuerte }
 */
export function consejoDeHoy({ dia = null, sesiones = [], ahora = new Date() }) {
  const motivos = [];
  let peso = 0;                                           // 0 dale · 1 suave · 2 descanso
  const pedir = (n, texto) => { peso = Math.max(peso, n); motivos.push(texto); };
  if (dia?.fuerte) pedir(2, 'Anotaste un dolor fuerte. Si no se va, consultá con un profesional.');
  else if (dia?.dolores?.length) pedir(1, `Te molesta: ${dia.dolores.join(', ').toLowerCase()}. No lo fuerces.`);
  if (dia?.sueno != null && dia.sueno < 5) pedir(2, 'Dormiste menos de 5 horas.');
  else if (dia?.sueno != null && dia.sueno < 6.5) pedir(1, 'Dormiste poco.');
  if (dia?.animo === 'mal') pedir(1, 'Hoy no te sentís bien.');
  const seguidos = diasSeguidos(sesiones, ahora);
  if (seguidos >= 6) pedir(2, `Llevás ${seguidos} días seguidos entrenando.`);
  const semanas = cargaSemanas(sesiones, ahora, 4);
  const actual = semanas.at(-1).carga;
  const previas = semanas.slice(0, -1).filter(s => s.carga > 0);
  if (previas.length >= 2) {
    const prom = previas.reduce((a, s) => a + s.carga, 0) / previas.length;
    if (actual > prom * 1.5) pedir(1, 'Esta semana subiste mucho la carga respecto de las anteriores.');
  }
  const ayer = ultimosDias(2, ahora)[0];
  if (sesiones.some(s => s.fecha === ayer && s.esfuerzo >= 9)) pedir(1, 'Ayer fuiste al límite.');

  if (peso === 2) return { nivel: 'descanso', titulo: 'Hoy conviene descansar', motivos };
  if (peso === 1) return { nivel: 'suave', titulo: 'Hoy, algo suave', motivos };
  if (!dia && !semanas.some(s => s.carga)) return { nivel: 'sin-datos', titulo: 'Contame cómo estás', motivos: ['Anotá el sueño y cuánto te cuesta cada entrenamiento.'] };
  return { nivel: 'dale', titulo: 'Hoy podés darle', motivos: ['No veo señales de cansancio. Escuchá a tu cuerpo igual.'] };
}

// ---------------------------------------------------------------------------
const db = () => import('./db.js');
const clave = fecha => `salud-${fecha}`;

export async function diaSalud(fecha) {
  const { obtener } = await db();
  return (await obtener('config', clave(fecha)))?.valor ?? null;
}
export async function guardarDiaSalud(fecha, valor) {
  const { guardar } = await db();
  return guardar('config', { clave: clave(fecha), valor: { ...valor, fecha } });
}
export async function guardarEsfuerzo(idSesion, esfuerzo) {
  const { obtener, guardar } = await db();
  const s = await obtener('sesiones', Number(idSesion));
  if (!s) return null;
  return guardar('sesiones', { ...s, esfuerzo: Math.max(1, Math.min(10, Math.round(esfuerzo))) });
}
/** Todas las actividades y entrenamientos. */
export async function sesionesDeportivas() {
  const { todos } = await db();
  return (await todos('sesiones')).filter(s => s.tipo === 'actividad' || s.tipo === 'entrenamiento')
    .sort((a, b) => `${b.fecha} ${b.hora ?? ''}`.localeCompare(`${a.fecha} ${a.hora ?? ''}`));
}
