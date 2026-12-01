// Puente con la app de Android (Capacitor). En el navegador no hace nada: todo cae a lo de siempre.
// La APK abre esta misma web y le suma avisos programados, GPS con la pantalla bloqueada, voz y widget.

const cap = () => globalThis.Capacitor;
export const esApp = () => Boolean(cap()?.isNativePlatform?.());
const cache = {};
const plugin = nombre => {
  if (!esApp()) return null;
  return (cache[nombre] ??= cap().registerPlugin?.(nombre) ?? cap().Plugins?.[nombre] ?? null);
};

// URL fija de la última APK (GitHub Releases)
export const URL_APK = 'https://github.com/NathorOS/fitpal/releases/latest/download/nathorfit.apk';

// ---------------------------------------------------------------------------
// Avisos (notificaciones locales: las programa el teléfono, llegan bloqueado y sin internet)
// ---------------------------------------------------------------------------
export const AVISOS = {
  agua: { nombre: 'Tomar agua', titulo: 'Un vaso de agua', texto: 'Un vaso ahora y llegás más fácil a tu meta de agua.', ruta: '#/hoy' },
  pesar: { nombre: 'Pesarte', titulo: 'Hora de pesarte', texto: 'En ayunas y después del baño: así el número se puede comparar.', ruta: '#/peso' },
  almuerzo: { nombre: 'Anotar el almuerzo', titulo: '¿Ya almorzaste?', texto: 'Anotalo ahora que te acordás: son 20 segundos.', ruta: '#/registrar' },
  racha: { nombre: 'Racha en peligro', titulo: 'Tu racha está en juego', texto: 'Anotá algo hoy y la racha sigue.', ruta: '#/registrar' },
  cierre: { nombre: 'Cerrar el día', titulo: 'Cerrá el día', texto: 'Repasá tu día y llevate el sello. ¿Sale oro hoy?', ruta: '#/cierre' },
};
export const AVISOS_INICIALES = {
  activos: false,
  agua: { on: true, horas: ['11:00', '15:00', '18:00'] },
  pesar: { on: true, hora: '08:00', dias: [1, 4] },          // lunes y jueves
  almuerzo: { on: true, hora: '15:00' },
  racha: { on: true, hora: '20:30' },
  cierre: { on: true, hora: '21:30' },
};
const TIPOS = Object.keys(AVISOS);
const DIAS_ADELANTE = 7;

const enFecha = (base, dias, hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias, h, m, 0, 0);
  return d;
};

/**
 * Qué avisos tocan en los próximos 7 días. Pura (se prueba en tests/nativo.test.js).
 * hoyCumplido: { almuerzo: bool (ya anotó algo), racha: bool (ya anotó algo), cierre: bool (ya selló) }
 */
export function planDeAvisos(conf, ahora = new Date(), hoyCumplido = {}) {
  if (!conf?.activos) return [];
  const out = [];
  for (let d = 0; d < DIAS_ADELANTE; d++) {
    TIPOS.forEach((tipo, t) => {
      const c = conf[tipo];
      if (!c?.on) return;
      if (d === 0 && hoyCumplido[tipo]) return;
      const fecha = enFecha(ahora, d, '00:00');
      if (tipo === 'pesar' && !(c.dias ?? [1]).includes(fecha.getDay())) return;
      const horas = tipo === 'agua' ? (c.horas ?? []) : [c.hora];
      horas.forEach((hh, k) => {
        if (!/^\d{2}:\d{2}$/.test(hh ?? '')) return;
        const at = enFecha(ahora, d, hh);
        if (at <= ahora) return;
        out.push({ id: 1000 + t * 100 + d * 10 + k, tipo, at });
      });
    });
  }
  return out;
}

export async function permisoAvisos({ pedir = false } = {}) {
  const LN = plugin('LocalNotifications');
  if (!LN) return 'no-disponible';
  try {
    let p = (await LN.checkPermissions()).display;
    if (p !== 'granted' && pedir) p = (await LN.requestPermissions()).display;
    return p;
  } catch { return 'denied'; }
}

let escuchando = false;
/** Vuelve a programar todos los avisos (se llama al abrir Inicio, al anotar y al cambiar la configuración). */
export async function programarAvisos(conf, hoyCumplido = {}) {
  const LN = plugin('LocalNotifications');
  if (!LN) return 0;
  if (!escuchando) {
    escuchando = true;
    LN.addListener?.('localNotificationActionPerformed', e => {
      const ruta = e?.notification?.extra?.ruta;
      if (ruta) location.hash = ruta;
    });
    await LN.createChannel?.({ id: 'avisos', name: 'Recordatorios', description: 'Agua, comidas, pesarte y cerrar el día', importance: 4 }).catch(() => {});
  }
  const pendientes = (await LN.getPending().catch(() => ({ notifications: [] }))).notifications ?? [];
  const mios = pendientes.filter(n => n.id >= 1000 && n.id < 2000).map(n => ({ id: n.id }));
  if (mios.length) await LN.cancel({ notifications: mios }).catch(() => {});
  if ((await permisoAvisos()) !== 'granted') return 0;
  const lista = planDeAvisos(conf, new Date(), hoyCumplido);
  if (!lista.length) return 0;
  await LN.schedule({
    notifications: lista.map(a => ({
      id: a.id, title: AVISOS[a.tipo].titulo, body: AVISOS[a.tipo].texto, channelId: 'avisos',
      smallIcon: 'ic_stat_nathor', iconColor: '#0F8F6A',
      schedule: { at: a.at, allowWhileIdle: true }, extra: { ruta: AVISOS[a.tipo].ruta },
    })),
  });
  return lista.length;
}

export async function avisoDePrueba() {
  const LN = plugin('LocalNotifications');
  if (!LN) return false;
  await LN.schedule({ notifications: [{ id: 1999, title: 'Así se ven los avisos', body: 'Llegan aunque el teléfono esté bloqueado.', channelId: 'avisos',
    smallIcon: 'ic_stat_nathor', iconColor: '#0F8F6A', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }] });
  return true;
}

// ---------------------------------------------------------------------------
// GPS con la pantalla bloqueada (servicio en primer plano con un aviso fijo)
// ---------------------------------------------------------------------------
/**
 * Igual que navigator.geolocation.watchPosition pero sigue con el teléfono bloqueado.
 * Devuelve una promesa con el id para dejarGPS(). Null si no es la app.
 */
export async function vigilarGPS(alPunto, alFallar, { titulo = 'Salida en curso', mensaje = 'Nathor Fit está midiendo tu recorrido.' } = {}) {
  const BG = plugin('BackgroundGeolocation');
  if (!BG) return null;
  return BG.addWatcher({
    backgroundTitle: titulo, backgroundMessage: mensaje, requestPermissions: true, stale: false, distanceFilter: 0,
  }, (loc, err) => {
    if (err) {
      alFallar?.({ code: err.code === 'NOT_AUTHORIZED' ? 1 : 2, message: err.message });
      if (err.code === 'NOT_AUTHORIZED') BG.openSettings?.().catch(() => {});
      return;
    }
    if (!loc) return;
    alPunto({
      coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy ?? 30, altitude: loc.altitude ?? null, speed: loc.speed ?? null },
      timestamp: loc.time ?? Date.now(),
    });
  });
}
export async function dejarGPS(id) {
  const BG = plugin('BackgroundGeolocation');
  if (!BG || id == null) return;
  await BG.removeWatcher({ id: await id }).catch(() => {});
}

/** Mantiene viva la app con la pantalla bloqueada (para la voz del plan). Devuelve el id o null. */
export function mantenerViva(titulo, mensaje) {
  return vigilarGPS(() => {}, () => {}, { titulo, mensaje });
}

// ---------------------------------------------------------------------------
// Voz nativa (suena también con la pantalla apagada)
// ---------------------------------------------------------------------------
export function decirNativo(texto) {
  const TTS = plugin('TextToSpeech');
  if (!TTS) return false;
  TTS.speak({ text: texto, lang: 'es-AR', rate: 1.0, pitch: 1.0, volume: 1.0, category: 'playback' }).catch(() => {});
  return true;
}
export function callarNativo() {
  const TTS = plugin('TextToSpeech');
  if (!TTS) return false;
  TTS.stop().catch(() => {});
  return true;
}

// ---------------------------------------------------------------------------
// Widget de la pantalla de inicio
// ---------------------------------------------------------------------------
export async function actualizarWidget(datos) {
  const W = plugin('NathorWidget');
  if (!W) return false;
  try { await W.actualizar(datos); return true; } catch { return false; }
}
