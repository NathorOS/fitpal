// Botón de antojo: 10 minutos, un vaso de agua y opciones que entran en lo que te queda.
// No prohíbe nada: si después de esperar seguís con hambre, es hambre de verdad.
import { obtener, hoy as fechaHoy } from '../db.js';
import { metaVigente, pesoActual } from '../objetivo.js';
import { actividadesDelDia, pasosDelDia, kcalExtraDelDia, sumarAgua } from '../actividad.js';
import { comidasDelDia, sumar } from '../registro.js';
import { IDEAS, totalIdea } from '../sugerencias.js';
import { sonar } from './sonido.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 0 });
export const ESPERA_MIN = 10;
const CLAVE = 'nathorfit-antojo';
const TRUCOS = ['Tomá un vaso de agua: a veces la sed se disfraza de hambre.', 'Lavate los dientes o masticá un chicle sin azúcar.',
  'Salí a caminar cinco minutos o subí unas escaleras.', 'Hacé otra cosa con las manos: ordená algo, mandá un mensaje.'];

/** Hasta 3 ideas que entran en las calorías que quedan, de la más liviana a la más grande. */
export function ideasAntojo(quedan) {
  return IDEAS.map(i => ({ ...i, ...totalIdea(i) })).filter(i => i.kcal <= Math.max(quedan, 0))
    .sort((a, b) => a.kcal - b.kcal).slice(0, 3);
}

export async function montar(c) {
  const hoyStr = fechaHoy();
  const [perfil, meta, comidas, kg] = await Promise.all([obtener('perfil', 'main'), metaVigente(), comidasDelDia(hoyStr), pesoActual()]);
  const [acts, pasos] = await Promise.all([actividadesDelDia(hoyStr), pasosDelDia(hoyStr)]);
  const extra = kcalExtraDelDia({ actividades: acts, pasos, kg: kg ?? 70, nivel: perfil?.actividad }).suma;
  const quedan = meta ? Math.round(meta.kcal_objetivo + extra - sumar(comidas).kcal) : null;
  const ideas = quedan != null ? ideasAntojo(quedan) : [];

  let inicio = null;
  try { const g = JSON.parse(sessionStorage.getItem(CLAVE) || 'null'); if (g && Date.now() - g < ESPERA_MIN * 60000) inicio = g; } catch { /* nada */ }

  c.innerHTML = `
    <section class="reg antojo">
      <header class="reg__top">
        <a class="icono-btn" href="#/hoy" aria-label="Cerrar">${ico('cruz')}</a>
        <h1 tabindex="-1">Tengo antojo</h1>
      </header>
      <section class="tarjeta antojo__reloj" aria-labelledby="a-espera">
        <h2 class="metrica__titulo" id="a-espera">Esperá ${ESPERA_MIN} minutos</h2>
        <p class="ayuda">Los antojos suben como una ola y bajan solos. Si después de esperar seguís con hambre, es hambre de verdad: comé con tranquilidad.</p>
        <div class="antojo__dial" style="--p:0"><b data-reloj>${ESPERA_MIN}:00</b></div>
        <button class="btn" data-empezar>${inicio ? 'Esperando…' : 'Empezar los 10 minutos'}</button>
        <p class="ayuda" data-fin role="status"></p>
      </section>
      <section class="tarjeta" aria-labelledby="a-mientras">
        <h2 class="metrica__titulo" id="a-mientras">Mientras tanto</h2>
        <button class="btn btn--secundario" data-agua><img class="ico ico--chico" src="img/iconos/agua.webp" alt=""> Tomar un vaso de agua (+250 ml)</button>
        <ul class="antojo__trucos">${TRUCOS.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </section>
      <section class="tarjeta" aria-labelledby="a-ideas">
        <h2 class="metrica__titulo" id="a-ideas">Si es hambre de verdad</h2>
        ${quedan == null ? '<p class="ayuda">Elegí algo con proteína y verdura: llena más y dura más.</p>'
          : ideas.length ? `<p class="ayuda">Te quedan <b>${num(quedan)} kcal</b>. Estas opciones entran:</p>
            <ul class="antojo__ideas">${ideas.map(i => `<li><a href="#/registrar?q=${encodeURIComponent(i.nombre.split(' ')[0])}"><b>${esc(i.nombre)}</b><small>${num(i.kcal)} kcal · ${i.prot} g de proteína</small>${ico('flecha')}</a></li>`).join('')}</ul>`
          : '<p class="ayuda">Hoy ya estás cerca de tu meta. Si el hambre es de verdad, elegí algo liviano, como una fruta o un yogur: un día no cambia nada, cuenta la semana.</p>'}
      </section>
    </section>`;
  c.querySelector('h1').focus({ preventScroll: true });

  const reloj = c.querySelector('[data-reloj]'), dial = c.querySelector('.antojo__dial'), btn = c.querySelector('[data-empezar]');
  let timer = null;
  const pintar = () => {
    if (!c.isConnected) { clearInterval(timer); return; }
    const resta = Math.max(0, ESPERA_MIN * 60000 - (Date.now() - inicio));
    reloj.textContent = `${Math.floor(resta / 60000)}:${String(Math.floor((resta % 60000) / 1000)).padStart(2, '0')}`;
    dial.style.setProperty('--p', (1 - resta / (ESPERA_MIN * 60000)).toFixed(3));
    if (!resta) {
      clearInterval(timer);
      try { sessionStorage.removeItem(CLAVE); } catch { /* nada */ }
      btn.textContent = 'Listo'; btn.disabled = true;
      c.querySelector('[data-fin]').textContent = '¡Pasaron los 10 minutos! Si el antojo se fue, ganaste vos. Si seguís con hambre, comé algo de la lista.';
      sonar('moneda');
    }
  };
  const arrancar = () => { btn.textContent = 'Esperando…'; btn.disabled = true; pintar(); timer = setInterval(pintar, 1000); };
  if (inicio) arrancar();
  btn.addEventListener('click', () => {
    inicio = Date.now();
    try { sessionStorage.setItem(CLAVE, JSON.stringify(inicio)); } catch { /* nada */ }
    arrancar();
  });
  const agua = c.querySelector('[data-agua]');
  agua.addEventListener('click', async () => {
    await sumarAgua(hoyStr, 250);
    sonar('plop');
    agua.textContent = 'Listo: +250 ml de agua. ¿Otro?';
  });
}
