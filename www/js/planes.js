// Planes con meta: sesiones guiadas por semanas (tres por semana, con un día de descanso en el medio).
// Progresiones propias y suaves. Si duele, se corta. Funciones puras arriba (tests/planes.test.js).
import { kcalActividad, ACTIVIDADES } from './actividad.js';

const fase = (tipo, seg) => ({ tipo, seg });
export const FASES = {
  calentar: { nombre: 'Entrada en calor', voz: 'Entrada en calor. Caminá tranqui.' },
  caminar: { nombre: 'Caminá', voz: 'Ahora caminá y recuperá el aire.' },
  correr: { nombre: 'Trotá', voz: '¡A trotar! Suave, que puedas hablar.' },
  ligero: { nombre: 'Paso vivo', voz: 'Apurá el paso.' },
  seguir: { nombre: 'Ritmo parejo', voz: 'Mantené un ritmo parejo.' },
  aflojar: { nombre: 'Aflojar', voz: 'Última parte: aflojá de a poco.' },
};
const envolver = medio => [fase('calentar', 300), ...medio, fase('aflojar', 300)];
const intervalos = (correr, caminar, veces) => envolver(Array.from({ length: veces }, (_, i) =>
  (i < veces - 1 ? [fase('correr', correr), fase('caminar', caminar)] : [fase('correr', correr)])).flat());
const continuo = (tipo, min) => envolver([fase(tipo, min * 60)]);

export const PLANES = [
  {
    id: 'correr5k', nombre: 'De cero a 5 km', icono: 'corredor', actividad: 'correr',
    meta: 'Terminar trotando unos 5 km seguidos.', requisito: 'Para empezar, tenés que poder caminar 30 minutos sin problemas.',
    semanas: [
      intervalos(60, 120, 7), intervalos(90, 120, 6), intervalos(150, 120, 5), intervalos(240, 120, 4),
      intervalos(330, 120, 3), intervalos(540, 150, 2), intervalos(720, 150, 2), continuo('correr', 25), continuo('correr', 28), continuo('correr', 32),
    ],
  },
  {
    id: 'caminar45', nombre: 'Caminar 45 minutos', icono: 'caminar', actividad: 'caminar',
    meta: 'Caminar 45 minutos a paso vivo.', requisito: 'Ideal para arrancar de a poco.',
    semanas: [continuo('ligero', 8), continuo('ligero', 15), continuo('ligero', 25), continuo('ligero', 35), continuo('ligero', 45)],
  },
  {
    id: 'bici60', nombre: 'Pedalear una hora', icono: 'bici', actividad: 'bici',
    meta: 'Pedalear una hora entera.', requisito: 'Con la bici en condiciones y casco.',
    semanas: [continuo('seguir', 12), continuo('seguir', 22), continuo('seguir', 32), continuo('seguir', 45), continuo('seguir', 60)],
  },
];
export const POR_SEMANA = 3;
export const planDe = id => PLANES.find(p => p.id === id) ?? null;
export const totalSesiones = p => p.semanas.length * POR_SEMANA;
export const duracion = fases => fases.reduce((a, f) => a + f.seg, 0);

/** La sesión que toca: { n, semana, dia, fases } o null si el plan está completo. */
export function proxima(estado) {
  const p = planDe(estado?.plan);
  if (!p) return null;
  const n = estado.hechas.length;
  if (n >= totalSesiones(p)) return null;
  const semana = Math.floor(n / POR_SEMANA);
  return { n, semana, dia: (n % POR_SEMANA) + 1, fases: p.semanas[semana] };
}

/** 'hoy' si ya hiciste la de hoy, 'ayer' si conviene descansar, o '' si te toca. */
export function descanso(estado, hoy, ayer) {
  const f = estado?.hechas.at(-1)?.fecha;
  return f === hoy ? 'hoy' : f === ayer ? 'ayer' : '';
}

/** En qué fase vas a los `seg` segundos: { i, fase, queda, terminada }. */
export function faseEn(fases, seg) {
  let acum = 0;
  for (let i = 0; i < fases.length; i++) {
    if (seg < acum + fases[i].seg) return { i, fase: fases[i], queda: acum + fases[i].seg - seg, terminada: false };
    acum += fases[i].seg;
  }
  return { i: fases.length - 1, fase: fases.at(-1), queda: 0, terminada: true };
}

// ---------------------------------------------------------------------------
const db = () => import('./db.js');
const leer = async clave => { const { obtener } = await db(); return (await obtener('config', clave))?.valor ?? null; };
const poner = async (clave, valor) => { const { guardar } = await db(); return guardar('config', { clave, valor }); };
const sacar = async clave => { const { borrar } = await db(); return borrar('config', clave); };

export const planActual = () => leer('plan_actual');
export const empezarPlan = id => poner('plan_actual', { plan: id, hechas: [] });
export async function dejarPlan() { await sacar('plan_en_curso'); return sacar('plan_actual'); }
export const sesionEnCurso = () => leer('plan_en_curso');
export const guardarSesionEnCurso = v => poner('plan_en_curso', v);
export const borrarSesionEnCurso = () => sacar('plan_en_curso');

export async function marcarHecha(fecha) {
  const e = await planActual();
  if (!e || !proxima(e)) return e;
  const nuevo = { ...e, hechas: [...e.hechas, { fecha }] };
  await poner('plan_actual', nuevo);
  await borrarSesionEnCurso();
  return nuevo;
}
/** Guarda lo entrenado como actividad del día. Devuelve el id. */
export async function guardarEntrenoDePlan(plan, minutos, kg, ahora = new Date()) {
  const { guardar, hoy } = await db();
  const a = ACTIVIDADES.find(x => x.id === plan.actividad);
  const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  return guardar('sesiones', {
    tipo: 'actividad', fuente: 'plan', fecha: hoy(ahora), hora, actividad: a.id, nombre: `Plan: ${plan.nombre}`, emoji: a.emoji,
    minutos, kcal: kcalActividad(a.met, kg, minutos),
  });
}
