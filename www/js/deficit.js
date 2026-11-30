// Déficit calórico y "¿cuándo llego a mi peso meta?".
// Para bajar, tu cuerpo tiene que gastar más de lo que comés: esa diferencia es el déficit.
// 7700 kcal de déficit acumulado ≈ 1 kg. La estimación se actualiza sola con lo que anotás.
import { KCAL_POR_KG } from './calculos.js';
import { kcalExtraDelDia } from './actividad.js';

export const VENTANA_COMIDAS = 14;    // días que se miran para el déficit real
export const MIN_DIAS_COMIDAS = 5;    // días completos para confiar en lo que comés
export const VENTANA_PESO = 42;       // días que se miran para la tendencia del peso
export const RITMO_MAXIMO = 0.01;     // 1 % del peso por semana

const z = n => String(n).padStart(2, '0');
const fechaLocal = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const masDias = (f, n) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + n); return fechaLocal(d); };

/** Ritmo que da una meta de calorías: kg por semana. */
export const ritmoDeMeta = (tdee, metaKcal) => Math.max(0, ((tdee - metaKcal) * 7) / KCAL_POR_KG);

/**
 * Cuentas de un día. El gasto es tu mantenimiento más lo que sumó moverte (la misma parte que se
 * suma a la meta), así el déficit planeado no cambia por entrenar: lo que quemás se puede comer.
 */
export function balanceDia({ tdee, metaKcal, comido = 0, extra = 0 }) {
  const gasto = Math.round(tdee + extra);
  const objetivo = Math.round(metaKcal + extra);
  return { gasto, objetivo, comido: Math.round(comido), planeado: gasto - objetivo, real: gasto - Math.round(comido) };
}

/**
 * Cómo viene el déficit de un día. Si el día no terminó (o se anotó a medias) no se cuenta
 * como déficit lo que falta comer: comer menos que la meta no se premia.
 */
export function estadoDia(b, { terminado = false, completo = true } = {}) {
  if (b.planeado <= 0) {
    return b.comido > b.gasto
      ? { tipo: 'encima', deficit: 0, texto: `${b.comido - b.gasto} kcal por encima de lo que gastás.` }
      : { tipo: 'mantener', deficit: 0, texto: 'Tu objetivo es mantener: comer cerca de lo que gastás.' };
  }
  if (b.comido > b.gasto) return { tipo: 'encima', deficit: 0, texto: `Sin déficit: ${b.comido - b.gasto} kcal por encima de lo que gastaste. Cuenta la semana, no un día.` };
  if (b.comido > b.objetivo) return { tipo: 'menor', deficit: b.real, texto: `Déficit de ${b.real} kcal: menos que el planeado, pero suma igual.` };
  if (terminado && !completo) return { tipo: 'incompleto', deficit: null, texto: 'Día anotado a medias: no se cuenta.' };
  if (terminado) return { tipo: 'cumplido', deficit: b.real, texto: `Déficit de ${b.real} kcal.` };
  return { tipo: 'en-meta', deficit: b.planeado, texto: `Si cerrás el día en tu meta, hacés ${b.planeado} kcal de déficit.` };
}

/** Un día cuenta si tiene al menos 2 comidas y el 60 % de la meta (igual que la meta adaptativa). */
export const diaCompleto = (nComidas, comido, metaKcal) => nComidas >= 2 && comido >= metaKcal * 0.6;

/**
 * Tendencia del peso en kg por semana (recta de mínimos cuadrados). Pide 4 pesadas en días
 * distintos que abarquen 2 semanas: con menos, el agua y la sal pesan más que la grasa.
 */
export function tendenciaPeso(pesos, hoy, ventana = VENTANA_PESO) {
  const desde = masDias(hoy, -ventana);
  const ps = pesos.filter(p => p.fecha >= desde && p.fecha <= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (new Set(ps.map(p => p.fecha)).size < 4) return null;
  const t = p => (new Date(p.fecha + 'T12:00') - new Date(ps[0].fecha + 'T12:00')) / 86400000;
  const xs = ps.map(t), ys = ps.map(p => Number(p.kg));
  const dias = Math.round(xs.at(-1));
  if (dias < 14) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const pend = sxx ? xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx : 0;
  return { kgSem: Math.round(pend * 7 * 100) / 100, dias, n: ps.length };
}

/** Promedio del déficit real de los días completos. */
export function deficitPromedio(dias) {
  const ok = dias.filter(d => d.completo);
  if (!ok.length) return { kcal: null, dias: 0 };
  return { kcal: Math.round(ok.reduce((a, d) => a + d.real, 0) / ok.length), dias: ok.length };
}

export const FUENTES = {
  plan: 'Si cumplís tu meta de calorías',
  comidas: 'Con lo que venís comiendo estas dos semanas',
  peso: 'Con lo que comés y cómo viene bajando tu peso',
};

/**
 * ¿Cuándo llegás? Arranca con el plan, se corrige con lo que comés de verdad y, cuando hay
 * pesadas suficientes, con lo que muestra la balanza (que es la que manda a la larga).
 * datos: { pesoActual, pesoMeta, pesoInicial, ritmoPlan, deficit: {kcal,dias}, tendencia, hoy }
 */
export function estimarLlegada({ pesoActual, pesoMeta, pesoInicial, ritmoPlan, deficit, tendencia, hoy }) {
  const faltan = Math.round((pesoActual - pesoMeta) * 10) / 10;
  const inicio = Math.max(pesoInicial ?? pesoActual, pesoActual);
  const avance = inicio > pesoMeta ? Math.min(1, Math.max(0, (inicio - pesoActual) / (inicio - pesoMeta))) : 1;
  const bajado = Math.round(Math.max(0, inicio - pesoActual) * 10) / 10;
  const base = { faltan, avance, bajado, inicio, ritmoPlan: Math.round(ritmoPlan * 100) / 100 };
  if (faltan <= 0) return { ...base, llegaste: true };

  let ritmo = ritmoPlan, fuente = 'plan';
  if (deficit?.kcal != null && deficit.dias >= MIN_DIAS_COMIDAS) {
    ritmo = Math.max(0, (deficit.kcal * 7) / KCAL_POR_KG); fuente = 'comidas';
  }
  if (tendencia) {
    // La balanza pesa más cuanto más tiempo cubre (hasta 70 %): una semana de agua no cambia la fecha.
    const w = Math.min(0.7, tendencia.dias / 40);
    ritmo = w * -tendencia.kgSem + (1 - w) * ritmo; fuente = 'peso';
  }
  ritmo = Math.round(ritmo * 100) / 100;
  const semanasPlan = ritmoPlan > 0.02 ? Math.ceil(faltan / ritmoPlan) : null;
  const rapido = ritmo > pesoActual * RITMO_MAXIMO * 1.1;
  if (ritmo < 0.05) return { ...base, ritmo, fuente, semanas: null, fecha: null, semanasPlan, rapido: false };
  const semanas = Math.ceil(faltan / ritmo);
  return { ...base, ritmo, fuente, semanas, fecha: masDias(hoy, semanas * 7), semanasPlan, rapido };
}

/** "≈ 14 semanas" o "≈ 8 meses" o "más de 3 años". */
export function textoPlazo(semanas) {
  if (semanas <= 1) return 'menos de una semana';
  if (semanas < 13) return `${semanas} semanas`;
  const meses = Math.round(semanas / 4.35);
  if (meses < 24) return `${meses} meses`;
  return `más de ${Math.floor(meses / 12)} años`;
}

// ---------------------------------------------------------------------------
// Con base de datos (solo en el navegador)
// ---------------------------------------------------------------------------

/**
 * Balance de cada día entre `desde` y `hasta` (incluidos), con su meta de esa fecha.
 * Devuelve [{ fecha, gasto, objetivo, comido, planeado, real, completo }].
 */
export async function balancesDeDias(desde, hasta, { perfil, kg } = {}) {
  const { todos, obtener } = await import('./db.js');
  const [metas, comidas, sesiones, pasos, p] = await Promise.all([
    todos('metas'), todos('registro'), todos('sesiones'), todos('pasos'), perfil ? perfil : obtener('perfil', 'main'),
  ]);
  const ordenadas = [...metas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const metaDe = f => ordenadas.filter(m => m.fecha <= f).at(-1) ?? ordenadas[0];
  const out = [];
  for (let f = desde; f <= hasta; f = masDias(f, 1)) {
    const meta = metaDe(f);
    if (!meta) continue;
    const del = comidas.filter(c => c.fecha === f);
    const comido = del.reduce((a, c) => a + (Number(c.kcal) || 0), 0);
    const acts = sesiones.filter(s => s.fecha === f && (s.tipo === 'actividad' || s.tipo === 'entrenamiento'));
    const extra = kcalExtraDelDia({ actividades: acts, pasos: pasos.find(x => x.fecha === f)?.pasos ?? 0, kg, nivel: p?.actividad }).suma;
    const b = balanceDia({ tdee: meta.tdee ?? meta.kcal_objetivo, metaKcal: meta.kcal_objetivo, comido, extra });
    out.push({ fecha: f, ...b, completo: diaCompleto(del.length, comido, meta.kcal_objetivo) });
  }
  return out;
}

/** Todo lo que hace falta para la tarjeta "Camino a tu meta". null si el objetivo no es bajar. */
export async function caminoAMeta(hoy) {
  const { obtener, todos } = await import('./db.js');
  const perfil = await obtener('perfil', 'main');
  if (perfil?.objetivo !== 'bajar' || !perfil.peso_meta) return null;
  const pesos = (await todos('peso')).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const metas = (await todos('metas')).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const meta = metas.filter(m => m.fecha <= hoy).at(-1) ?? metas[0];
  if (!meta || !pesos.length) return null;
  const kg = pesos.at(-1).kg;
  const dias = await balancesDeDias(masDias(hoy, -VENTANA_COMIDAS), masDias(hoy, -1), { perfil, kg });
  const est = estimarLlegada({
    pesoActual: kg, pesoMeta: perfil.peso_meta, pesoInicial: perfil.peso_inicial ?? pesos[0].kg,
    ritmoPlan: ritmoDeMeta(meta.tdee ?? meta.kcal_objetivo, meta.kcal_objetivo),
    deficit: deficitPromedio(dias), tendencia: tendenciaPeso(pesos, hoy), hoy,
  });
  return { ...est, pesoActual: kg, pesoMeta: perfil.peso_meta, deficitPlan: Math.round((meta.tdee ?? meta.kcal_objetivo) - meta.kcal_objetivo),
    deficitReal: deficitPromedio(dias), cambio: recordarEstimacion(hoy, est.fecha) };
}

/**
 * Guarda la fecha estimada de cada día y devuelve cuántos días se movió desde la de hace una semana
 * (negativo: se adelantó). Solo en este teléfono; es para mostrar "se adelantó 2 semanas".
 */
function recordarEstimacion(hoy, fecha) {
  if (!fecha || typeof localStorage === 'undefined') return null;
  const CLAVE = 'nathorfit-estimaciones';
  let h = {};
  try { h = JSON.parse(localStorage.getItem(CLAVE) || '{}'); } catch { /* nada */ }
  h[hoy] = fecha;
  const viejas = Object.keys(h).sort();
  for (const f of viejas) if (f < masDias(hoy, -60)) delete h[f];
  try { localStorage.setItem(CLAVE, JSON.stringify(h)); } catch { /* nada */ }
  const ref = Object.keys(h).sort().filter(f => f <= masDias(hoy, -7)).at(-1);
  if (!ref) return null;
  const d = Math.round((new Date(fecha + 'T12:00') - new Date(h[ref] + 'T12:00')) / 86400000);
  return Math.abs(d) >= 7 ? d : 0;
}
