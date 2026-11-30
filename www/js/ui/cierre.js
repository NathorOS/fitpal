// Cerrar el día: un repaso de 20 segundos y un sello (oro, plata o bronce) en el calendario.
// Parámetros: fecha=YYYY-MM-DD (hoy o ayer), volver=hoy|mas
import { obtener, hoy as fechaHoy } from '../db.js';
import { metaVigente, pesoActual } from '../objetivo.js';
import { aguaDelDia, metaAgua, actividadesDelDia, pasosDelDia, kcalExtraDelDia } from '../actividad.js';
import { comidasDelDia, sumar } from '../registro.js';
import { MINIMO_KCAL } from '../calculos.js';
import { chequeosDia, selloDe, SELLOS, leer, escribir, cierres } from '../motivacion.js';
import { masDias } from '../deficit.js';
import { confeti } from './festejo.js';
import { sonar } from './sonido.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ANIMOS = [['bien', 'Bien'], ['normal', 'Normal'], ['dificil', 'Costó']];
const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Los chequeos de un día, con los mismos números que muestra Hoy. */
export async function chequeosDeFecha(fecha) {
  const [perfil, meta, comidas, kg] = await Promise.all([
    obtener('perfil', 'main'), metaVigente(new Date(fecha + 'T12:00')), comidasDelDia(fecha), pesoActual(),
  ]);
  const [agua, acts, pasos] = await Promise.all([aguaDelDia(fecha), actividadesDelDia(fecha), pasosDelDia(fecha)]);
  const extra = kcalExtraDelDia({ actividades: acts, pasos, kg: kg ?? 70, nivel: perfil?.actividad });
  return chequeosDia({
    comido: sumar(comidas).kcal, objetivo: (meta?.kcal_objetivo ?? 0) + extra.suma, piso: MINIMO_KCAL[perfil?.sexo] ?? 1200,
    nComidas: comidas.length, aguaMl: agua, aguaMeta: metaAgua(kg ?? 70),
    minutos: acts.reduce((a, x) => a + (x.minutos || 0), 0), pasos, metaPasos: perfil?.meta_pasos || 8000,
  });
}

/** Sello chiquito (círculo con borde dentado) para el calendario y para Hoy. */
export const selloHTML = (tipo, chico = false) => `<span class="sello sello--${tipo}${chico ? ' sello--chico' : ''}" aria-hidden="true">${ico('check')}</span>`;

export async function montar(c, params = new URLSearchParams()) {
  const hoyStr = fechaHoy();
  const ayer = masDias(hoyStr, -1);
  const fecha = params.get('fecha') === ayer ? ayer : hoyStr;
  const volver = params.get('volver') === 'mas' ? '#/mas' : '#/hoy';
  const [chequeos, ya, todos] = await Promise.all([chequeosDeFecha(fecha), leer(`cierre-${fecha}`), cierres()]);
  const sello = selloDe(chequeos);
  const nombreDia = fecha === hoyStr ? 'hoy' : 'ayer';

  // Calendario del mes de la fecha
  const [a, m] = fecha.split('-').map(Number);
  const primero = new Date(a, m - 1, 1), dias = new Date(a, m, 0).getDate();
  const blancos = (primero.getDay() + 6) % 7;
  const delMes = Object.entries(todos).filter(([f]) => f.startsWith(fecha.slice(0, 7)));
  const cuenta = t => delMes.filter(([, v]) => v.sello === t).length;
  const mes = primero.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

  c.innerHTML = `
    <section class="reg cierre">
      <header class="reg__top">
        <a class="icono-btn" href="${volver}" aria-label="Cerrar">${ico('cruz')}</a>
        <h1 tabindex="-1">Cerrar ${nombreDia}</h1>
      </header>

      <section class="tarjeta" aria-labelledby="c-repaso">
        <h2 class="metrica__titulo" id="c-repaso">Cómo fue ${nombreDia}</h2>
        <ul class="cierre__lista">${chequeos.map(x => `<li class="${x.ok ? 'si' : 'no'}">
          <span class="cierre__marca" aria-hidden="true">${ico(x.ok ? 'check' : 'cruz')}</span>
          <span><b>${esc(x.texto)}</b>${x.ok ? '' : `<small>${esc(x.falta)}</small>`}</span>
          <span class="visualmente-oculto">${x.ok ? 'cumplido' : 'no cumplido'}</span></li>`).join('')}</ul>
        <fieldset class="cierre__animo">
          <legend>¿Cómo te sentiste?</legend>
          <div class="chips" role="radiogroup" aria-label="Cómo te sentiste">${ANIMOS.map(([v, t]) => `<button type="button" class="chip chip--opcion" role="radio" aria-checked="${ya?.animo === v}" data-animo="${v}">${t}</button>`).join('')}</div>
        </fieldset>
        <div class="cierre__resultado">
          ${selloHTML(sello)}
          <div><b>${SELLOS[sello].nombre}</b><small>${SELLOS[sello].frase}</small></div>
        </div>
        <button class="btn" data-sellar>${ya ? 'Volver a sellar' : `Sellar ${nombreDia}`}</button>
        <p class="ayuda" data-aviso role="status">${ya ? `Ya lo sellaste. Si anotaste algo después, sellalo de nuevo.` : ''}</p>
      </section>

      <section class="tarjeta" aria-labelledby="c-mes">
        <h2 class="metrica__titulo" id="c-mes">Tus días sellados de ${esc(mes)}</h2>
        <p class="prog__dato">${delMes.length ? `<b>${delMes.length}</b> ${delMes.length === 1 ? 'día' : 'días'} · ${cuenta('oro')} de oro · ${cuenta('plata')} de plata · ${cuenta('bronce')} de bronce` : 'Todavía no sellaste ningún día este mes.'}</p>
        <ol class="calendario" aria-label="Días del mes">
          ${LETRAS.map(l => `<li class="calendario__letra" aria-hidden="true">${l}</li>`).join('')}
          ${'<li class="calendario__blanco" aria-hidden="true"></li>'.repeat(blancos)}
          ${Array.from({ length: dias }, (_, i) => {
            const f = `${fecha.slice(0, 8)}${String(i + 1).padStart(2, '0')}`;
            const s = todos[f]?.sello;
            return `<li class="${f === hoyStr ? 'hoy' : ''}" aria-label="${i + 1}: ${s ? SELLOS[s].nombre : 'sin sellar'}">${s ? selloHTML(s, true) : ''}<span>${i + 1}</span></li>`;
          }).join('')}
        </ol>
      </section>
    </section>`;

  c.querySelector('h1').focus({ preventScroll: true });
  let animo = ya?.animo ?? null;
  c.querySelectorAll('[data-animo]').forEach(b => b.addEventListener('click', () => {
    animo = b.dataset.animo;
    c.querySelectorAll('[data-animo]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
  }));
  c.querySelector('[data-sellar]').addEventListener('click', async () => {
    await escribir(`cierre-${fecha}`, { fecha, sello, animo, ok: chequeos.filter(x => x.ok).map(x => x.id) });
    sonar(sello === 'oro' ? 'festejo' : 'moneda');
    confeti(c.querySelector('.cierre__resultado .sello'), { cantidad: sello === 'oro' ? 40 : 20 });
    if (volver === '#/hoy') try { sessionStorage.setItem('nathorfit-aviso', `${SELLOS[sello].nombre}: ${nombreDia} quedó sellado.`); } catch { /* nada */ }
    setTimeout(() => { location.hash = volver; }, 900);
  });
}
