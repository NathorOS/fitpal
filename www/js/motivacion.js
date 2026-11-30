// Motivación de todos los días: cerrar el día con un sello, los kilos traducidos a cosas,
// la semana contra tu yo de la semana pasada y "mi porqué". Lo puro se prueba en tests/motivacion.test.js.

// ---------------------------------------------------------------------------
// Cerrar el día
// ---------------------------------------------------------------------------
export const SELLOS = {
  oro: { nombre: 'Día de oro', frase: 'Los cuatro. Así se arma un cambio de verdad.' },
  plata: { nombre: 'Día de plata', frase: 'Muy buen día. Mañana vamos por el de oro.' },
  bronce: { nombre: 'Día de bronce', frase: 'Cerrar el día ya es estar presente. Mañana sumamos.' },
};

/**
 * Los 4 chequeos del día. "Cerca de la meta" es ±10 % (igual que el resumen semanal):
 * comer mucho menos tampoco cuenta, así no se premia saltear comidas.
 * d: { comido, objetivo, piso, nComidas, aguaMl, aguaMeta, minutos, pasos, metaPasos }
 */
export function chequeosDia(d) {
  const cerca = d.objetivo > 0 && Math.abs(d.comido - d.objetivo) <= d.objetivo * 0.1;
  const bajoPiso = d.nComidas > 0 && d.comido < d.piso;
  return [
    { id: 'anotar', ok: d.nComidas >= 2, texto: 'Anotaste tus comidas', falta: 'Anotá todo lo que comiste, aunque sea aproximado' },
    { id: 'meta', ok: cerca, texto: 'Cerca de tu meta de calorías',
      falta: bajoPiso ? 'Comiste menos del mínimo: mañana sumá algo con proteína' : d.comido > d.objetivo ? 'Te pasaste un poco: cuenta la semana, no un día' : 'Quedaste lejos de la meta' },
    { id: 'agua', ok: d.aguaMl >= d.aguaMeta, texto: 'Meta de agua', falta: 'Faltó agua' },
    { id: 'mover', ok: d.minutos >= 20 || d.pasos >= d.metaPasos, texto: 'Te moviste', falta: 'Hoy no hubo movimiento' },
  ];
}

export function selloDe(chequeos) {
  const n = chequeos.filter(c => c.ok).length;
  return n === 4 ? 'oro' : n === 3 ? 'plata' : 'bronce';
}

// ---------------------------------------------------------------------------
// Los kilos en cosas
// ---------------------------------------------------------------------------
const COSAS = [
  { kg: 1, uno: 'un paquete de yerba de 1 kg', varios: 'paquetes de yerba de 1 kg' },
  { kg: 2.25, uno: 'una gaseosa de 2¼ litros', varios: 'gaseosas de 2¼ litros' },
  { kg: 5, uno: 'una sandía mediana', varios: 'sandías medianas' },
  { kg: 9, uno: 'un pack de 6 aguas de litro y medio', varios: 'packs de 6 aguas de litro y medio' },
  { kg: 25, uno: 'una bolsa de cemento', varios: 'bolsas de cemento' },
];
const PALABRAS = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];

/** "3 paquetes de yerba de 1 kg", "2 sandías medianas"… (o null si es menos de medio kilo). */
export function equivalencia(kg) {
  if (!(kg >= 0.5)) return null;
  const opciones = COSAS.map(c => ({ ...c, n: Math.round(kg / c.kg) }))
    .filter(c => c.n >= 1 && c.n <= 6 && Math.abs(c.n * c.kg - kg) <= kg * 0.15);
  // La más exacta; si empatan, la cosa más grande (dos sandías suenan mejor que diez yerbas)
  const err = c => Math.abs(c.n * c.kg - kg) / kg;
  const c = opciones.sort((a, b) => err(a) - err(b) || b.kg - a.kg)[0] ?? { ...COSAS[0], n: Math.round(kg) };
  return c.n === 1 ? c.uno : `${c.n <= 6 ? PALABRAS[c.n] : c.n} ${c.varios}`;
}

/** Título y frase de los festejos de kilos (kilo-N) y de porcentaje (pct-N). */
export function logroKilos(id) {
  const k = id.match(/^kilo-(\d+)$/);
  if (k) {
    const n = Number(k[1]);
    return [`${n} kilos menos`, `Es como sacarte de encima ${equivalencia(n)}.`];
  }
  const p = id.match(/^pct-(\d+)$/);
  if (p) {
    const n = Number(p[1]);
    return [`${n} % menos de tu peso`, n === 5
      ? 'Con un 5 % menos ya suelen mejorar la presión y el azúcar en sangre.'
      : `Un ${n} % de tu peso. Lo que hiciste se nota adentro y afuera.`];
  }
  return null;
}

// ---------------------------------------------------------------------------
// Tu semana contra tu yo de la semana pasada (los mismos días, para que sea justo)
// ---------------------------------------------------------------------------
export const DUELO = [
  { id: 'anotar', nombre: 'Días anotados', campo: 'diasAnotados', unidad: '' },
  { id: 'meta', nombre: 'Días cerca de la meta', campo: 'diasEnMeta', unidad: '' },
  { id: 'agua', nombre: 'Días con tu agua', campo: 'diasAgua', unidad: '' },
  { id: 'mover', nombre: 'Minutos de movimiento', campo: 'minutos', unidad: ' min' },
];

export function dueloSemanal(yo, antes) {
  const lista = DUELO.map(c => {
    const a = yo[c.campo] ?? 0, b = antes[c.campo] ?? 0;
    return { ...c, yo: a, antes: b, gana: a > b ? 'yo' : a < b ? 'antes' : 'empate' };
  });
  const ganados = lista.filter(x => x.gana === 'yo').length, perdidos = lista.filter(x => x.gana === 'antes').length;
  const frase = ganados > perdidos ? 'Le vas ganando a tu yo de la semana pasada.'
    : ganados < perdidos ? 'Tu yo de la semana pasada va adelante. Hay tiempo para darlo vuelta.'
      : 'Van parejos. Un día bueno desempata.';
  return { lista, ganados, perdidos, frase };
}

// ---------------------------------------------------------------------------
// Mi porqué: aparece cuando más hace falta
// ---------------------------------------------------------------------------
/** d: { texto, diasSinEntrar, ayerEncima, hoyEncima, cerradoHoy } */
export function tocaPorque(d) {
  if (!d.texto || d.cerradoHoy) return null;
  if (d.diasSinEntrar >= 2) return 'Volviste. Acordate por qué empezaste:';
  if (d.ayerEncima) return 'Ayer fue un día pesado. Acordate por qué empezaste:';
  if (d.hoyEncima) return 'Un día por encima no borra nada. Acordate por qué empezaste:';
  return null;
}

// ---------------------------------------------------------------------------
// Fotos: se achican antes de guardarlas (ocupan ~100 KB y nunca salen del teléfono)
// ---------------------------------------------------------------------------
export async function achicarFoto(archivo, lado = 900) {
  const bmp = await createImageBitmap(archivo);
  const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(bmp.width * k); lienzo.height = Math.round(bmp.height * k);
  lienzo.getContext('2d').drawImage(bmp, 0, 0, lienzo.width, lienzo.height);
  bmp.close?.();
  return lienzo.toDataURL('image/jpeg', 0.78);
}

// ---------------------------------------------------------------------------
// Guardado (config: { clave, valor })
// ---------------------------------------------------------------------------
const db = () => import('./db.js');
export async function leer(clave, porDefecto = null) {
  const { obtener } = await db();
  return (await obtener('config', clave))?.valor ?? porDefecto;
}
export async function escribir(clave, valor) {
  const { guardar, borrar } = await db();
  return valor == null ? borrar('config', clave) : guardar('config', { clave, valor });
}
export async function cierres() {
  const { todos } = await db();
  return Object.fromEntries((await todos('config')).filter(c => c.clave.startsWith('cierre-')).map(c => [c.clave.slice(7), c.valor]));
}
