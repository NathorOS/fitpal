// Chequeo: cómo dormiste, cómo estás, qué te duele, cuánto te costó entrenar y qué conviene hacer hoy.
import { hoy as fechaHoy } from '../db.js';
import { ANIMOS, DOLORES, consejoDeHoy, cargaSemanas, diaSalud, guardarDiaSalud, sesionesDeportivas } from '../salud.js';
import { ultimosDias } from '../estadisticas.js';
import { esfuerzoHTML, conectarEsfuerzo } from './esfuerzo.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d = 0) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: d });
const fechaCorta = f => new Date(`${f}T12:00`).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' });
const ICONO = { descanso: 'luna', suave: 'caminar', dale: 'rayo', 'sin-datos': 'corazon' };

export async function montar(contenedor) {
  const c = document.createElement('div');
  contenedor.replaceChildren(c);
  const hoy = fechaHoy();
  let dia = await diaSalud(hoy);
  let sesiones = await sesionesDeportivas();

  const datos = () => ({ sueno: null, animo: null, dolores: [], fuerte: false, ...dia });

  function htmlConsejo() {
    const k = consejoDeHoy({ dia, sesiones });
    return `<div class="consejo consejo--${k.nivel}" role="status">
      <span class="consejo__ico">${ico(ICONO[k.nivel])}</span>
      <div><h2>${esc(k.titulo)}</h2>${k.motivos.map(m => `<p>${esc(m)}</p>`).join('')}</div></div>`;
  }

  function htmlCarga() {
    const s = cargaSemanas(sesiones);
    const max = Math.max(1, ...s.map(x => x.carga));
    const nombres = ['Hace 3', 'Hace 2', 'Anterior', 'Estos 7 días'];
    const falta = s.at(-1).sinEsfuerzo;
    return `<ul class="carga">${s.map((x, i) => `<li${i === s.length - 1 ? ' class="carga--hoy"' : ''}>
        <b>${num(x.carga)}</b><span class="carga__barra" aria-hidden="true"><i style="height:${Math.round((x.carga / max) * 100)}%"></i></span><small>${nombres[i]}</small></li>`).join('')}</ul>
      <p class="ayuda">Carga = minutos × esfuerzo. Conviene que suba de a poco.${falta ? ` Te falta puntuar ${falta} de estos 7 días.` : ''}</p>`;
  }

  function pintar() {
    const d = datos();
    const recientes = sesiones.filter(s => ultimosDias(7).includes(s.fecha)).slice(0, 5);
    c.innerHTML = `
      <section class="reg salud">
        <header class="reg__top">
          <a class="icono-btn" href="#/hoy" aria-label="Cerrar">${ico('cruz')}</a>
          <h1 tabindex="-1">Chequeo</h1>
        </header>
        <div id="consejo">${htmlConsejo()}</div>

        <section class="tarjeta" aria-labelledby="s-sueno">
          <h2 class="metrica__titulo" id="s-sueno">¿Cuánto dormiste anoche?</h2>
          <div class="contador">
            <button class="icono-btn" data-sueno="-0.5" aria-label="Media hora menos">–</button>
            <div class="contador__centro"><b class="salud__horas" id="horas">${d.sueno == null ? '–' : num(d.sueno, 1)}</b><span class="contador__unidad">horas</span></div>
            <button class="icono-btn" data-sueno="0.5" aria-label="Media hora más">+</button>
          </div>
        </section>

        <section class="tarjeta" aria-labelledby="s-animo">
          <h2 class="metrica__titulo" id="s-animo">¿Cómo estás hoy?</h2>
          <div class="chips" role="radiogroup" aria-labelledby="s-animo">
            ${ANIMOS.map(a => `<button type="button" class="chip chip--opcion" role="radio" aria-checked="${d.animo === a.id}" data-animo="${a.id}">${a.nombre}</button>`).join('')}
          </div>
        </section>

        <section class="tarjeta" aria-labelledby="s-dolor">
          <h2 class="metrica__titulo" id="s-dolor">¿Te duele algo?</h2>
          <div class="chips" role="group" aria-labelledby="s-dolor">
            ${DOLORES.map(x => `<button type="button" class="chip chip--opcion" role="checkbox" aria-checked="${d.dolores.includes(x)}" data-dolor="${x}">${x}</button>`).join('')}
          </div>
          <label class="casilla" ${d.dolores.length ? '' : 'hidden'}><input type="checkbox" data-fuerte ${d.fuerte ? 'checked' : ''}><span>Es un dolor fuerte (no es cansancio)</span></label>
        </section>

        <section class="tarjeta" aria-labelledby="s-esf">
          <h2 class="metrica__titulo" id="s-esf">Tus entrenamientos</h2>
          ${recientes.length ? recientes.map(s => esfuerzoHTML(s.id, s.esfuerzo, `${esc(s.nombre)} · ${esc(fechaCorta(s.fecha))} · ${s.minutos} min`)).join('')
            : '<p class="ayuda">Cuando anotes actividad, la puntuás acá.</p>'}
        </section>

        <section class="tarjeta" aria-labelledby="s-carga">
          <h2 class="metrica__titulo" id="s-carga">Tu carga</h2>
          <div id="carga">${htmlCarga()}</div>
        </section>
        <p class="ayuda">Es orientativo: no reemplaza a tu médico. Si sentís dolor en el pecho, mareos o falta de aire, pará y pedí atención.</p>
      </section>`;
  }

  async function guardar(cambios) {
    dia = { ...datos(), ...cambios };
    await guardarDiaSalud(hoy, dia);
    const foco = document.activeElement?.closest('button, input');
    const sel = foco && ['data-sueno', 'data-animo', 'data-dolor', 'data-fuerte'].map(a => (foco.hasAttribute(a) ? `[${a}="${foco.getAttribute(a)}"]` : null)).find(Boolean);
    pintar();
    if (sel) c.querySelector(sel)?.focus({ preventScroll: true });
  }

  c.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = datos();
    if (b.dataset.sueno) {
      const v = d.sueno == null ? 7 : Math.max(0, Math.min(14, d.sueno + Number(b.dataset.sueno)));
      return guardar({ sueno: v });
    }
    if (b.dataset.animo) return guardar({ animo: b.dataset.animo });
    if (b.dataset.dolor) {
      const dolores = d.dolores.includes(b.dataset.dolor) ? d.dolores.filter(x => x !== b.dataset.dolor) : [...d.dolores, b.dataset.dolor];
      return guardar({ dolores, fuerte: dolores.length ? d.fuerte : false });
    }
  });
  c.addEventListener('change', e => { if (e.target.matches('[data-fuerte]')) guardar({ fuerte: e.target.checked }); });
  conectarEsfuerzo(c, async () => {
    sesiones = await sesionesDeportivas();
    c.querySelector('#consejo').innerHTML = htmlConsejo();
    c.querySelector('#carga').innerHTML = htmlCarga();
  });
  pintar();
  c.querySelector('h1').focus({ preventScroll: true });
}
