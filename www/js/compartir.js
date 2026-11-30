// Imagen para compartir: tus kilómetros sobre el mapa con las calles. Funciones puras (tests/compartir.test.js).
import { semanaDe } from './retos.js';
import { distancia } from './salida.js';
import { territorio, limitesDe, nivelDe } from './pueblo.js';

export const RADIO_OCULTO = 200;      // m alrededor de cada salida y llegada que no se dibujan

const fecha = f => new Date(`${f}T12:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });

/** Qué salidas entran en la imagen: { titulo, salidas } · que: 'semana' | 'todo' | id de una salida. */
export function elegir(salidas, que, ahora = new Date()) {
  const unica = salidas.find(s => String(s.id) === String(que));
  if (unica) return { titulo: `Salida del ${fecha(unica.fecha)}`, salidas: [unica] };
  if (que === 'todo') return { titulo: 'Todo lo que recorrí', salidas };
  const dias = semanaDe(ahora);
  return { titulo: 'Mi semana', salidas: salidas.filter(s => s.fecha >= dias[0] && s.fecha <= dias[6]) };
}

export function totales(salidas) {
  return {
    km: Math.round(salidas.reduce((a, s) => a + (s.km || 0), 0) * 100) / 100,
    segundos: salidas.reduce((a, s) => a + (s.segMov || 0), 0),
    salidas: salidas.length,
    cuadras: territorio(salidas).size,
  };
}

/** Los puntos donde empezó y terminó cada salida. */
export const extremos = salidas => salidas.filter(s => s.ruta?.length).flatMap(s => [s.ruta[0], s.ruta.at(-1)]);

const cerca = (p, puntos, radio) => puntos.some(q => distancia({ lat: p[0], lon: p[1] }, { lat: q[0], lon: q[1] }) <= radio);

/**
 * Parte las rutas dejando afuera todo lo que esté a menos de `radio` metros de algún punto de `ocultos`.
 * Mira cada 20 m, así una línea larga no cruza la zona escondida. Devuelve una lista de tramos.
 */
export function tramosVisibles(rutas, ocultos = [], radio = RADIO_OCULTO) {
  if (!ocultos.length) return rutas.filter(r => r.length > 1);
  const out = [];
  for (const ruta of rutas) {
    let tramo = [];
    const cortar = () => { if (tramo.length > 1) out.push(tramo); tramo = []; };
    for (let i = 0; i < ruta.length; i++) {
      const a = ruta[i], b = ruta[i + 1] ?? a;
      const n = Math.max(1, Math.ceil(distancia({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }) / 20));
      for (let k = 0; k < n; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (cerca(p, ocultos, radio)) cortar(); else tramo.push(p);
        if (a === b) break;
      }
    }
    cortar();
  }
  return out;
}

/** Casilleros para pintar en la imagen, sin los de la zona escondida. */
export function celdasVisibles(salidas, ocultos = [], radio = RADIO_OCULTO) {
  return [...territorio(salidas)].map(([k, v]) => ({ ...limitesDe(k), nivel: nivelDe(v) }))
    .filter(c => !ocultos.length || !cerca([(c.minlat + c.maxlat) / 2, (c.minlon + c.maxlon) / 2], ocultos, radio));
}
