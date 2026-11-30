// Fase 3 — Estadísticas (gratis, desde el primer día). Funciones puras: reciben los datos ya leídos.
import { suavizarPesos } from './calculos.js';

const z = n => String(n).padStart(2, '0');
export const fechaLocal = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;

/** Las últimas n fechas terminando en `hasta` (incluida), de la más vieja a la más nueva. */
export function ultimosDias(n, hasta = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate() - i);
    out.push(fechaLocal(d));
  }
  return out;
}

/** Agrupa filas con .fecha en { fecha: suma de campo }. */
export function sumarPorDia(filas, campo) {
  const out = {};
  for (const f of filas) out[f.fecha] = (out[f.fecha] ?? 0) + (Number(f[campo]) || 0);
  return out;
}

/** Promedio solo de los días que tienen dato (un día sin anotar no cuenta como 0). */
export function promedioDiasConDato(dias, porDia) {
  const con = dias.filter(d => porDia[d] > 0);
  if (!con.length) return { promedio: null, dias: 0 };
  return { promedio: con.reduce((a, d) => a + porDia[d], 0) / con.length, dias: con.length };
}

export const COMODIN_CADA = 7;   // cada 7 días seguidos ganás un comodín
export const COMODINES_MAX = 2;

/**
 * Racha con comodines: cada 7 días seguidos anotando ganás uno (hasta 2) y, si un día no anotás,
 * se gasta solo y la racha sigue (ese día no suma). Hoy no corta: todavía podés anotar.
 * Devuelve { racha, comodines, salvados: [fechas que salvó un comodín en la racha actual] }.
 */
export function rachaConComodines(fechasConComida, hoy = new Date()) {
  const set = new Set(fechasConComida);
  const hoyStr = fechaLocal(hoy);
  const primero = [...set].filter(f => f <= hoyStr).sort()[0];
  if (!primero) return { racha: 0, comodines: 0, salvados: [] };
  let n = 0, comodines = 0, avance = 0, salvados = [];
  const d = new Date(primero + 'T12:00');
  for (let f = primero; f <= hoyStr; d.setDate(d.getDate() + 1), f = fechaLocal(d)) {
    if (set.has(f)) {
      n++; avance++;
      if (avance >= COMODIN_CADA) { avance = 0; comodines = Math.min(COMODINES_MAX, comodines + 1); }
    } else if (f === hoyStr) {
      // hoy todavía puede anotar
    } else if (n > 0 && comodines > 0) {
      comodines--; salvados.push(f);
    } else {
      n = 0; avance = 0; salvados = [];
    }
  }
  return { racha: n, comodines, salvados };
}

/** Días seguidos con al menos una comida, contando desde hoy (o desde ayer si hoy todavía no hay). */
export function racha(fechasConComida, hoy = new Date()) {
  return rachaConComodines(fechasConComida, hoy).racha;
}

/**
 * Serie de peso para el gráfico: pesos reales + tendencia suavizada, recortada al rango.
 * La tendencia se calcula con TODO el historial para que no arranque de cero en cada rango.
 */
export function seriePeso(pesos, desde) {
  const s = suavizarPesos([...pesos].sort((a, b) => a.fecha.localeCompare(b.fecha)));
  const enRango = s.filter(p => p.fecha >= desde);
  const cambio = enRango.length >= 2 ? +(enRango.at(-1).suavizado - enRango[0].suavizado).toFixed(1) : null;
  return { puntos: enRango, cambio };
}

/** Escala lineal simple para los gráficos SVG. */
export function escala([d0, d1], [r0, r1]) {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return v => r0 + (v - d0) * k;
}

/** Límites "lindos" para un eje (redondeados al paso). */
export function limites(valores, paso, margen = 0) {
  const v = valores.filter(Number.isFinite);
  if (!v.length) return [0, paso];
  const lo = Math.floor((Math.min(...v) - margen) / paso) * paso;
  const hi = Math.ceil((Math.max(...v) + margen) / paso) * paso;
  return lo === hi ? [lo - paso, hi + paso] : [lo, hi];
}
