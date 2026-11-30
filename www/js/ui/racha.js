// Fase 5 — Festejo de racha: aparece con la primera comida del día.
// Cuenta de 0 al número de días seguidos y muestra la semana.
import { todos, obtener } from '../db.js';
import { confeti } from './festejo.js';
import { pjHTML } from './pj.js';
import { rachaConComodines, COMODIN_CADA, COMODINES_MAX } from '../estadisticas.js';
import { ico } from './iconos.js';
import { semanaDe } from '../retos.js';
import { hoy as fechaHoy } from '../db.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function fraseRacha(n) {
  if (n >= 30) return '¡Un mes entero! Esto ya es un hábito.';
  if (n >= 14) return '¡Dos semanas seguidas! Qué constancia.';
  if (n >= 7) return '¡Una semana completa! Vas muy bien.';
  if (n >= 3) return '¡Ya son varios días seguidos!';
  if (n === 2) return '¡Dos días seguidos! Mañana vamos por el tercero.';
  return '¡Primer día de tu racha! Volvé mañana y la seguimos.';
}

export async function montar(c) {
  const perfil = await obtener('perfil', 'main');
  const comidas = await todos('registro');
  const fechas = [...new Set(comidas.map(x => x.fecha))];
  const { racha: n, comodines, salvados } = rachaConComodines(fechas);
  const salvado = new Set(salvados);
  const set = new Set(fechas);
  const hoy = fechaHoy();
  const semana = semanaDe(new Date());

  c.innerHTML = `
    <section class="racha">
      <div class="racha__gato">${pjHTML('festeja', { titulo: perfil?.gato?.nombre })}</div>
      <p class="racha__num" aria-hidden="true"><span id="cuenta">0</span></p>
      <h1 tabindex="-1">${n === 1 ? 'día de racha' : 'días de racha'}<span class="visualmente-oculto">: ${n}</span></h1>
      <p class="racha__frase">${esc(fraseRacha(n))}</p>
      <ol class="semana" aria-label="Esta semana">
        ${semana.map((f, i) => `<li class="${set.has(f) ? 'hecho' : salvado.has(f) ? 'salvado' : ''}${f === hoy ? ' hoy' : ''}" aria-label="${LETRAS[i]}: ${set.has(f) ? 'anotado' : salvado.has(f) ? 'salvado con un comodín' : 'sin anotar'}">
          <span class="semana__letra">${LETRAS[i]}</span><span class="semana__marca" aria-hidden="true">${set.has(f) ? '✓' : salvado.has(f) ? ico('escudo') : ''}</span></li>`).join('')}
      </ol>
      <div class="comodines" aria-label="Comodines: ${comodines} de ${COMODINES_MAX}">
        ${Array.from({ length: COMODINES_MAX }, (_, i) => `<span class="comodines__uno${i < comodines ? ' si' : ''}" aria-hidden="true">${ico('escudo')}</span>`).join('')}
        <p><b>${comodines ? `${comodines} ${comodines === 1 ? 'comodín' : 'comodines'}` : 'Sin comodines todavía'}</b>
          <small>Cada ${COMODIN_CADA} días seguidos ganás uno (hasta ${COMODINES_MAX}). Si un día no anotás, se usa solo y la racha sigue.</small></p>
      </div>
      <p class="ayuda" style="text-align:center">Si un día no anotás y no tenés comodín, ${esc(perfil?.gato?.nombre || 'tu personaje')} se tira en el sillón y la racha vuelve a empezar.</p>
      <a class="btn" href="#/hoy">Seguir</a>
    </section>`;
  c.querySelector('h1').focus({ preventScroll: true });
  if (n > 1) setTimeout(() => confeti(c.querySelector('.racha__num'), { cantidad: 24 }), Math.min(1200, 250 * n));

  // Cuenta animada 0 → n
  const el = c.querySelector('#cuenta');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || n <= 1) { el.textContent = n; return; }
  const t0 = performance.now(), dur = Math.min(1200, 250 * n);
  const paso = t => {
    if (!el.isConnected) return;
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(n * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
