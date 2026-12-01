// Avisos: en la app de Android se eligen y se programan; en el navegador se explica cómo instalar la app.
import { todos, hoy as fechaHoy } from '../db.js';
import { leer, escribir } from '../motivacion.js';
import { esApp, AVISOS, AVISOS_INICIALES, permisoAvisos, programarAvisos, avisoDePrueba, URL_APK } from '../nativo.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
const NOMBRE_DIA = { 0: 'domingo', 1: 'lunes', 2: 'martes', 3: 'miércoles', 4: 'jueves', 5: 'viernes', 6: 'sábado' };

export async function configAvisos() {
  const c = await leer('avisos');
  return { ...AVISOS_INICIALES, ...(c ?? {}) };
}

/** Lo que ya se cumplió hoy: si anotaste algo no hace falta el aviso del almuerzo ni el de la racha. */
async function hoyCumplido() {
  const hoy = fechaHoy();
  const anoto = (await todos('registro')).some(r => r.fecha === hoy);
  return { almuerzo: anoto, racha: anoto, cierre: Boolean(await leer(`cierre-${hoy}`)) };
}

/** Vuelve a programar los avisos con la configuración guardada (lo llama Inicio cada vez que se abre). */
export async function reprogramar() {
  if (!esApp()) return 0;
  return programarAvisos(await configAvisos(), await hoyCumplido());
}

export async function montar(c) {
  const volver = '#/mas';
  if (!esApp()) return montarNavegador(c, volver);
  const conf = await configAvisos();
  const permiso = await permisoAvisos();
  const fila = (tipo, extra) => `<li class="aviso">
    <label class="aviso__si"><input type="checkbox" data-on="${tipo}" ${conf[tipo].on ? 'checked' : ''}> <b>${esc(AVISOS[tipo].nombre)}</b></label>
    <small>${esc(AVISOS[tipo].texto)}</small>${extra}</li>`;
  const hora = (tipo, i = null) => {
    const v = i == null ? conf[tipo].hora : conf[tipo].horas[i];
    return `<input class="campo-texto aviso__hora" type="time" value="${esc(v)}" data-hora="${tipo}"${i == null ? '' : ` data-i="${i}"`} aria-label="Hora de ${esc(AVISOS[tipo].nombre.toLowerCase())}${i == null ? '' : ` ${i + 1}`}">`;
  };

  c.innerHTML = `
    <section class="reg avisos">
      <header class="reg__top">
        <a class="icono-btn" href="${volver}" aria-label="Cerrar">${ico('cruz')}</a>
        <h1 tabindex="-1">Avisos</h1>
      </header>
      <section class="tarjeta">
        <p class="ayuda">Los programa el teléfono: llegan aunque esté bloqueado, la app cerrada o sin internet. Los de comida, racha y cierre se saltean solos si ya lo hiciste.</p>
        <label class="aviso__maestro"><input type="checkbox" data-activos ${conf.activos && permiso === 'granted' ? 'checked' : ''}> <b>Recibir avisos</b></label>
        ${permiso === 'denied' ? '<p class="ayuda" role="alert">Las notificaciones están bloqueadas para Nathor Fit. Activalas en Ajustes del teléfono → Apps → Nathor Fit → Notificaciones.</p>' : ''}
        <p class="ayuda" data-estado role="status"></p>
      </section>
      <section class="tarjeta" aria-labelledby="a-cuales">
        <h2 class="metrica__titulo" id="a-cuales">Cuáles y a qué hora</h2>
        <ul class="avisos__lista">
          ${fila('agua', `<div class="aviso__horas">${[0, 1, 2].map(i => hora('agua', i)).join('')}</div>`)}
          ${fila('pesar', `<div class="aviso__horas">${hora('pesar')}<div class="aviso__dias" role="group" aria-label="Días para pesarte">${DIAS.map(([d, l]) => `<label class="aviso__dia"><input type="checkbox" data-dia="${d}" ${conf.pesar.dias.includes(d) ? 'checked' : ''}><span aria-hidden="true">${l}</span><span class="visualmente-oculto">${NOMBRE_DIA[d]}</span></label>`).join('')}</div></div>`)}
          ${fila('almuerzo', `<div class="aviso__horas">${hora('almuerzo')}</div>`)}
          ${fila('racha', `<div class="aviso__horas">${hora('racha')}</div>`)}
          ${fila('cierre', `<div class="aviso__horas">${hora('cierre')}</div>`)}
        </ul>
        <button class="btn btn--secundario" data-probar>Probar un aviso (llega en 5 segundos)</button>
      </section>
      <section class="tarjeta" aria-labelledby="a-bateria">
        <h2 class="metrica__titulo" id="a-bateria">Si un aviso llega tarde</h2>
        <p class="ayuda">Algunas marcas (Xiaomi, Samsung, Motorola) frenan las apps para ahorrar batería. Entrá en Ajustes → Apps → Nathor Fit → Batería y elegí «Sin restricciones».</p>
      </section>
    </section>`;
  c.querySelector('h1').focus({ preventScroll: true });

  const estado = c.querySelector('[data-estado]');
  const guardar = async () => {
    await escribir('avisos', conf);
    const n = await reprogramar();
    estado.textContent = conf.activos ? `Listo: ${n} ${n === 1 ? 'aviso programado' : 'avisos programados'} para los próximos días.` : 'Avisos apagados.';
  };
  c.querySelector('[data-activos]').addEventListener('change', async e => {
    if (e.target.checked) {
      const p = await permisoAvisos({ pedir: true });
      if (p !== 'granted') { e.target.checked = false; estado.textContent = 'Sin permiso no puedo mandarte avisos. Activalo en los ajustes del teléfono.'; return; }
    }
    conf.activos = e.target.checked;
    guardar();
  });
  c.querySelectorAll('[data-on]').forEach(x => x.addEventListener('change', () => { conf[x.dataset.on] = { ...conf[x.dataset.on], on: x.checked }; guardar(); }));
  c.querySelectorAll('[data-hora]').forEach(x => x.addEventListener('change', () => {
    if (!/^\d{2}:\d{2}$/.test(x.value)) return;
    const t = x.dataset.hora;
    if (x.dataset.i != null) { const horas = [...conf[t].horas]; horas[Number(x.dataset.i)] = x.value; conf[t] = { ...conf[t], horas }; }
    else conf[t] = { ...conf[t], hora: x.value };
    guardar();
  }));
  c.querySelectorAll('[data-dia]').forEach(x => x.addEventListener('change', () => {
    const dias = [...c.querySelectorAll('[data-dia]:checked')].map(i => Number(i.dataset.dia));
    conf.pesar = { ...conf.pesar, dias };
    guardar();
  }));
  c.querySelector('[data-probar]').addEventListener('click', async () => {
    if ((await permisoAvisos({ pedir: true })) !== 'granted') { estado.textContent = 'Primero activá las notificaciones.'; return; }
    await avisoDePrueba();
    estado.textContent = 'Bloqueá el teléfono: en 5 segundos llega el aviso de prueba.';
  });
}

function montarNavegador(c, volver) {
  c.innerHTML = `
    <section class="reg avisos">
      <header class="reg__top">
        <a class="icono-btn" href="${volver}" aria-label="Cerrar">${ico('cruz')}</a>
        <h1 tabindex="-1">App de Android</h1>
      </header>
      <section class="tarjeta">
        <p class="ayuda">Desde el navegador no se pueden programar avisos ni seguir midiendo con la pantalla bloqueada. La app de Android es esta misma app, con eso sumado:</p>
        <ul class="avisos__ventajas">
          <li><b>Avisos</b> de agua, comidas, pesarte, racha y cerrar el día, aunque el teléfono esté bloqueado.</li>
          <li><b>Salidas con la pantalla bloqueada:</b> el GPS sigue midiendo con el teléfono en el bolsillo.</li>
          <li><b>Voz del plan</b> con la pantalla apagada.</li>
          <li><b>Widget</b> en la pantalla de inicio con las calorías que te quedan, el agua y la racha.</li>
        </ul>
        <p class="ayuda">Se actualiza sola: cada cambio de la app llega sin reinstalar.</p>
        <a class="btn" href="${URL_APK}" rel="noopener">${ico('flecha')} Descargar la app (APK)</a>
      </section>
      <section class="tarjeta" aria-labelledby="a-pasar">
        <h2 class="metrica__titulo" id="a-pasar">Cómo pasar tus datos</h2>
        <ol class="avisos__pasos">
          <li>Acá, en <a class="enlace" href="#/perfil">Perfil</a> → Tus datos, abrí «Pasar mis datos a la app de Android» y tocá <b>Copiar mis datos</b>.</li>
          <li>Descargá la APK e instalala. Android te va a pedir permiso para «instalar apps desconocidas» desde Chrome: es solo para esta vez.</li>
          <li>Abrí la app, tocá <b>Pegar mis datos</b>, mantené apretado el cuadro, elegí <b>Pegar</b> y tocá <b>Recuperar mis datos</b>.</li>
        </ol>
        <p class="ayuda">Si preferís un archivo: en Perfil tocá <b>Guardar</b> y en la app elegí «Tengo un respaldo».</p>
        <p class="ayuda">Las fotos de progreso y de «mi porqué» no van en la copia (por privacidad): en la app las volvés a sacar.</p>
      </section>
    </section>`;
  c.querySelector('h1').focus({ preventScroll: true });
}
