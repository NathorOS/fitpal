// Resumen de la semana (lunes a domingo) comparado con la anterior. Funciones puras (tests/semana.test.js).
// Nunca premia comer menos: cuenta los días anotados y los días CERCA de la meta (por arriba o por abajo).
import { semanaDe } from './retos.js';
import { suavizarPesos } from './calculos.js';
import { territorio } from './pueblo.js';
import { cargaDe } from './salud.js';
import { fechaLocal } from './estadisticas.js';

/** Los lunes..domingo de la semana que está `atras` semanas antes de `ahora`. */
export const diasDeSemana = (ahora = new Date(), atras = 0) =>
  semanaDe(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 7 * atras));

/** d: { comidas, agua, sesiones, pesos, pasos, salud: [], metaKcal(fecha), aguaMeta } */
export function resumenSemana(d, dias) {
  const en = new Set(dias);
  const suyas = d.sesiones.filter(s => en.has(s.fecha));
  const kcal = {}, agua = {};
  for (const c of d.comidas) if (en.has(c.fecha)) kcal[c.fecha] = (kcal[c.fecha] ?? 0) + (c.kcal || 0);
  for (const a of d.agua) if (en.has(a.fecha)) agua[a.fecha] = (agua[a.fecha] ?? 0) + a.ml;
  const enMeta = Object.entries(kcal).filter(([f, k]) => { const m = d.metaKcal(f); return m > 0 && Math.abs(k - m) <= m * 0.1; }).length;
  const gps = d.sesiones.filter(s => s.fuente === 'gps');
  const antes = territorio(gps.filter(s => s.fecha < dias[0]));
  const hasta = territorio(gps.filter(s => s.fecha <= dias[6]));
  const pesos = suavizarPesos([...d.pesos].sort((a, b) => a.fecha.localeCompare(b.fecha)));
  const finPrevio = pesos.filter(p => p.fecha < dias[0]).at(-1);
  const finSemana = pesos.filter(p => en.has(p.fecha)).at(-1);
  const suenos = (d.salud ?? []).filter(x => en.has(x.fecha) && x.sueno > 0).map(x => x.sueno);
  return {
    desde: dias[0], hasta: dias[6],
    km: Math.round(suyas.reduce((a, s) => a + (s.km || 0), 0) * 100) / 100,
    minutos: Math.round(suyas.reduce((a, s) => a + (s.minutos || 0), 0)),
    sesiones: suyas.length,
    kcalQuemadas: Math.round(suyas.reduce((a, s) => a + (s.kcal || 0), 0)),
    diasAnotados: Object.keys(kcal).length,
    diasEnMeta: enMeta,
    diasAgua: Object.values(agua).filter(ml => ml >= d.aguaMeta).length,
    cuadras: hasta.size - antes.size,
    carga: suyas.reduce((a, s) => a + cargaDe(s), 0),
    pesajes: d.pesos.filter(p => en.has(p.fecha)).length,
    pesoCambio: finPrevio && finSemana ? Math.round((finSemana.suavizado - finPrevio.suavizado) * 10) / 10 : null,
    sueno: suenos.length ? Math.round((suenos.reduce((a, b) => a + b, 0) / suenos.length) * 10) / 10 : null,
  };
}

export const OBJETIVOS = [
  { id: 'anotar', texto: 'Anotar comidas 5 días', campo: 'diasAnotados', meta: 5 },
  { id: 'meta', texto: '3 días cerca de tu meta', campo: 'diasEnMeta', meta: 3 },
  { id: 'agua', texto: 'Meta de agua 4 días', campo: 'diasAgua', meta: 4 },
  { id: 'mover', texto: 'Moverte 3 veces', campo: 'sesiones', meta: 3 },
  { id: 'pesar', texto: 'Pesarte una vez', campo: 'pesajes', meta: 1 },
];
const TITULOS = ['Semana para arrancar', 'Primer paso dado', 'Semana en marcha', 'Buena semana', '¡Semanón!', '¡Semana redonda!'];

/** Estrellas (0 a 5): una por cada objetivo cumplido. */
export function balance(r) {
  const lista = OBJETIVOS.map(o => ({ ...o, valor: r[o.campo], hecho: r[o.campo] >= o.meta }));
  const estrellas = lista.filter(o => o.hecho).length;
  return { lista, estrellas, titulo: TITULOS[estrellas] };
}

// ---------------------------------------------------------------------------
/** Junta lo que hace falta para el resumen. */
export async function datosSemana() {
  const [{ leerDatos, metaKcalDe }, { metaAgua }] = await Promise.all([import('./juego.js'), import('./actividad.js')]);
  const d = await leerDatos();
  return {
    ...d, metaKcal: metaKcalDe(d), aguaMeta: metaAgua(d.pesos.at(-1)?.kg ?? 70),
    salud: d.config.filter(c => c.clave.startsWith('salud-')).map(c => c.valor), hoy: fechaLocal(new Date()),
  };
}
