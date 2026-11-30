// Misiones del pueblo: cinco por semana, se cumplen solas con las salidas del modo arcade.
// Cada dos misiones o lugares destacados ganados se suma una cosa nueva para el cuarto. Funciones puras (tests/misiones.test.js).
import { territorio, celdasDeSalida, nivelDe, tocaLugar, estadoLugares } from './pueblo.js';
import { semanaDe } from './retos.js';

export function misionesPueblo(salidas, lugares = [], ahora = new Date()) {
  const dias = semanaDe(ahora);
  const antes = territorio(salidas.filter(s => s.fecha < dias[0]));
  const hasta = territorio(salidas.filter(s => s.fecha <= dias[6]));
  const deLaSemana = salidas.filter(s => s.fecha >= dias[0] && s.fecha <= dias[6]);
  const pisadas = new Set(deLaSemana.flatMap(celdasDeSalida));
  const nuevas = hasta.size - antes.size;
  const repetidas = [...pisadas].filter(k => antes.has(k)).length;
  const subieron = [...hasta].filter(([k, v]) => nivelDe(v) >= 2 && nivelDe(v) > nivelDe(antes.get(k) ?? 0)).length;
  const plazas = lugares.filter(l => l.tipo === 'plaza');
  const visitadas = plazas.filter(l => [...pisadas].some(k => tocaLugar(k, l))).length;
  const m = (id, icono, titulo, valor, meta, ayuda = '') => ({ id, icono, titulo, valor: Math.min(valor, meta), meta, hecha: valor >= meta, ayuda });
  return [
    m('nuevas', 'bandera', 'Conquistá 5 cuadras nuevas', nuevas, 5),
    m('plaza', 'arbol', 'Pasá por una plaza o parque', visitadas, 1, plazas.length ? '' : 'Primero buscá los lugares de tu pueblo.'),
    m('repetir', 'casa', 'Volvé a pasar por 10 cuadras tuyas', repetidas, 10),
    m('color', 'chispa', 'Cambiá de color una cuadra', subieron, 1, 'Una cuadra cambia a las 3 y a las 7 salidas.'),
    m('salidas', 'corredor', 'Hacé 3 salidas', deLaSemana.length, 3),
  ];
}

/** Cosas para el cuarto que se ganan en el pueblo, en orden, con su lugar (x, y, ancho en %). */
export const PREMIOS_PUEBLO = [
  { id: 'cuarto-pelota', nombre: 'Pelota', x: 22, y: 72, w: 10 },
  { id: 'cuarto-guirnalda', nombre: 'Guirnalda de luces', x: 20, y: 9, w: 60 },
  { id: 'cuarto-alfombra', nombre: 'Alfombra', x: 24, y: 80, w: 52 },
  { id: 'cuarto-cuadro', nombre: 'Cuadro', x: 14, y: 20, w: 16 },
  { id: 'cuarto-lampara', nombre: 'Lámpara', x: 86, y: 48, w: 14 },
  { id: 'cuarto-parlante', nombre: 'Parlante', x: 14, y: 62, w: 12 },
  { id: 'cuarto-estante', nombre: 'Estante', x: 34, y: 24, w: 18 },
  { id: 'cuarto-bolsa-boxeo', nombre: 'Bolsa de boxeo', x: 64, y: 22, w: 15 },
  { id: 'cuarto-colchoneta', nombre: 'Colchoneta', x: 62, y: 84, w: 22 },
].map(p => ({ ...p, carpeta: 'tienda' }));

export const POR_PREMIO = 2;
/** Puntos de premio: misiones cumplidas + lugares destacados ganados (los dos se guardan como logros "pueblo-"). */
export const misionesGanadas = logros => logros.filter(l => l.id.startsWith('pueblo-')).length;
export const premiosPueblo = logros => PREMIOS_PUEBLO.slice(0, Math.floor(misionesGanadas(logros) / POR_PREMIO));

// ---------------------------------------------------------------------------
/** Guarda las misiones recién cumplidas. Devuelve { misiones, nuevas: [], premios: [] (cosas recién ganadas) }. */
export async function sincronizarMisiones(ahora = new Date()) {
  const [{ todos, guardar, hoy }, { salidas }, { lugaresGuardados }] = await Promise.all([import('./db.js'), import('./salida.js'), import('./pueblo.js')]);
  const [lista, lugares, logros] = await Promise.all([salidas(), lugaresGuardados(), todos('logros')]);
  const misiones = misionesPueblo(lista, lugares, ahora);
  const lunes = semanaDe(ahora)[0];
  const ya = new Set(logros.map(l => l.id));
  const nuevas = misiones.filter(m => m.hecha && !ya.has(`pueblo-${lunes}-${m.id}`));
  const antes = premiosPueblo(logros).length;
  // Cada destacado que ganaste se guarda una sola vez (aunque después borres la salida)
  const ganados = estadoLugares(lugares.filter(l => l.destacado), lista).filter(l => l.nivel && !ya.has(`pueblo-lugar-${l.id}`));
  for (const l of ganados) {
    const g = { id: `pueblo-lugar-${l.id}`, fecha: hoy(ahora), visto: true };
    await guardar('logros', g); logros.push(g);
  }
  for (const m of nuevas) {
    const l = { id: `pueblo-${lunes}-${m.id}`, fecha: hoy(ahora), visto: true };
    await guardar('logros', l); logros.push(l);
  }
  return { misiones, nuevas, ganados, premios: premiosPueblo(logros).slice(antes), logros };
}
