// Cuidar los datos (BUG-011): todo vive en el navegador del teléfono, que puede borrarlo si Android
// "libera espacio" o se limpian los datos de Chrome. Por eso: almacenamiento persistente, una copia
// afuera del teléfono cada semana y la opción de recuperarla desde la primera pantalla.
import { obtener, guardar, exportarTodo, importarTodo, leerRespaldo, hoy as fechaHoy } from './db.js';

export const DIAS_ENTRE_RESPALDOS = 7;
export const DIAS_PRIMER_RESPALDO = 2;

const dias = (a, b) => Math.round((new Date(`${b}T12:00`) - new Date(`${a}T12:00`)) / 86400000);

/**
 * ¿Hay que recordar guardar una copia? Función pura.
 * ultimo: fecha del último respaldo · primerDato: fecha del primer dato anotado · posponerHasta: "Ahora no".
 */
export function necesitaRespaldo({ ultimo = null, primerDato = null, posponerHasta = null, hoy }) {
  if (!primerDato) return false;
  if (posponerHasta && posponerHasta > hoy) return false;
  if (!ultimo) return dias(primerDato, hoy) >= DIAS_PRIMER_RESPALDO;
  return dias(ultimo, hoy) >= DIAS_ENTRE_RESPALDOS;
}

/** Le pide al navegador que no borre los datos por su cuenta. Devuelve true si quedaron protegidos. */
export async function protegerDatos() {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch { return false; }
}

/** true, false o null (el navegador no lo informa). */
export async function datosProtegidos() {
  try { return navigator.storage?.persisted ? await navigator.storage.persisted() : null; } catch { return null; }
}

/**
 * Arma el respaldo y lo comparte (en el celular: Drive, WhatsApp, mail…) o lo descarga.
 * Va como .txt: Android no deja compartir archivos .json desde Chrome. Adentro es el mismo JSON.
 * Devuelve el nombre del archivo, o null si la persona canceló.
 */
export async function compartirRespaldo() {
  const json = await exportarTodo();
  const nombre = `nathorfit-respaldo-${fechaHoy()}.txt`;
  const archivo = new File([json], nombre, { type: 'text/plain' });
  let compartido = false;
  if (navigator.canShare?.({ files: [archivo] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [archivo], title: 'Respaldo de Nathor Fit' }); compartido = true; }
    catch (err) { if (err.name === 'AbortError') return null; /* si falla, se descarga */ }
  }
  if (!compartido) {
    const url = URL.createObjectURL(archivo);
    const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  await guardar('config', { clave: 'ultimo_respaldo', valor: fechaHoy() });
  return nombre;
}

/** Copia el respaldo entero al portapapeles (para pegarlo en la app de Android, en el mismo teléfono). */
export async function copiarRespaldo() {
  const json = await exportarTodo();
  await navigator.clipboard.writeText(json);
  await guardar('config', { clave: 'ultimo_respaldo', valor: fechaHoy() });
  return json.length;
}

/** Restaura desde un texto pegado. Devuelve true si restauró. */
export async function restaurarTexto(texto, opciones) {
  const limpio = String(texto ?? '').trim();
  if (!limpio) throw new Error('No pegaste nada. Volvé a Chrome, tocá «Copiar» y pegalo acá.');
  return restaurarArchivo({ text: async () => limpio }, opciones);
}

/** Lee un archivo de respaldo, pide confirmación y lo restaura. Devuelve true si restauró. */
export async function restaurarArchivo(archivo, { reemplaza = true } = {}) {
  const texto = await archivo.text();
  const r = leerRespaldo(texto);
  const cuando = r.fecha ? r.fecha.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'fecha desconocida';
  const aviso = reemplaza ? '\n\nVa a REEMPLAZAR todo lo que hay en este teléfono. ¿Seguir?' : '\n\n¿Recuperar estos datos?';
  if (!confirm(`Respaldo del ${cuando} (${r.comidas} comidas, ${r.pesos} pesos).${aviso}`)) return false;
  await importarTodo(texto);
  await protegerDatos();
  return true;
}

/** Para Hoy: ¿mostrar el aviso de guardar una copia? */
export async function tocaRespaldo(datos, hoy = fechaHoy()) {
  const fechas = [...(datos.comidas ?? []), ...(datos.pesos ?? [])].map(x => x.fecha).filter(Boolean).sort();
  return necesitaRespaldo({
    ultimo: (await obtener('config', 'ultimo_respaldo'))?.valor ?? null,
    primerDato: fechas[0] ?? null,
    posponerHasta: (await obtener('config', 'respaldo_posponer'))?.valor ?? null,
    hoy,
  });
}

/** "Ahora no": vuelve a aparecer en 3 días. */
export async function posponerRespaldo(hoy = new Date()) {
  const d = new Date(hoy); d.setDate(d.getDate() + 3);
  await guardar('config', { clave: 'respaldo_posponer', valor: fechaHoy(d) });
}
