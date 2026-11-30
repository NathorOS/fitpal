// Modo partido: elegís el deporte, arranca el cronómetro, anotás los tantos y al final guardás cómo te fue.
import { obtener } from '../db.js';
import { pesoActual } from '../objetivo.js';
import { activar, sonar } from '../sonido.js';
import { imgAyudante } from './ayudante.js';
import { textoTiempo } from '../salida.js';
import {
  DEPORTES, deporteDe, nuevoPartido, segundos, alternarPausa, anotar, resultadoDe, filaPartido,
  partidoEnCurso, guardarPartidoEnCurso, borrarPartidoEnCurso, guardarPartido, partidos,
} from '../partido.js';
import { esfuerzoHTML, conectarEsfuerzo } from './esfuerzo.js';
import { verMovimiento } from './ver-movimiento.js';
import { confeti } from './festejo.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 0 });

export async function montar(contenedor) {
  const c = document.createElement('div');
  c.className = 'arc partido';
  contenedor.replaceChildren(c);
  const perfil = await obtener('perfil', 'main');
  const kg = (await pesoActual()) ?? perfil?.peso_kg ?? 70;
  let p = await partidoEnCurso();
  let vista = p ? 'juego' : 'lobby', elegido = 'futbol', guardado = null, reloj = null, wake = null;
  let historial = await partidos();

  const tope = (titulo, volver = '#/entrenador') => `<header class="arc__top">
    <a class="arc__x" href="${volver}" aria-label="Cerrar">${ico('cruz')}</a><span class="arc__marca">${titulo}</span><span class="arc__creditos"></span></header>`;

  function htmlLobby() {
    return `${tope('MODO PARTIDO')}
      <div class="arc__titulo"><div class="arc__pj">${imgAyudante('entrenador', 'silbato')}</div><div><h1 tabindex="-1">¡A LA CANCHA!</h1><p>Dejá el teléfono al costado.</p></div></div>
      <section class="arc__panel pila-chica" aria-labelledby="t-dep"><h2 id="t-dep">DEPORTE</h2>
        <div class="arc__modos" role="group" aria-label="Deporte">${DEPORTES.map(d => `<button data-deporte="${d.id}" aria-pressed="${d.id === elegido}">${d.nombre.toUpperCase()}</button>`).join('')}</div></section>
      <button class="arc__start" data-a="empezar">${ico('play')} EMPEZAR</button>
      ${historial.length ? `<section class="arc__panel pila-chica" aria-labelledby="t-hist"><h2 id="t-hist">ÚLTIMOS PARTIDOS</h2>
        <ul class="arc__lista">${historial.slice(0, 6).map(s => `<li><div class="arc__partida"><span class="arc__partida-emoji">${ico('pelota')}</span>
          <span><b>${esc(s.nombre)}</b><br><small>${esc(new Date(`${s.fecha}T12:00`).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }))} · ${s.minutos} min · ${num(s.kcal)} kcal</small></span></div></li>`).join('')}</ul></section>` : ''}`;
  }

  function htmlLado(quien, nombre, d) {
    return `<div class="marcador__lado"><h2>${nombre}</h2><b id="m-${quien}" aria-live="polite">${p[quien]}</b>
      <div class="marcador__botones">${d.tantos.map(n => `<button class="arc__btn arc__btn--oro" data-suma="${quien}" data-n="${n}" aria-label="${nombre}: sumar ${n}">+${n}</button>`).join('')}
      <button class="arc__btn" data-suma="${quien}" data-n="-1" aria-label="${nombre}: restar 1">−1</button></div></div>`;
  }

  function htmlJuego() {
    const d = deporteDe(p.deporte);
    return `${tope(d.nombre.toUpperCase())}
      <p class="partido__reloj"><span id="m-reloj">${textoTiempo(segundos(p))}</span><small id="m-estado">${p.desde ? 'EN JUEGO' : 'EN PAUSA'}</small></p>
      ${d.unidad ? `<p class="arc__nota">Se cuentan ${d.unidad}.</p>` : ''}
      <div class="marcador">${htmlLado('nosotros', 'NOSOTROS', d)}${htmlLado('ellos', 'ELLOS', d)}</div>
      ${d.mios ? `<div class="arc__panel partido__mios"><span>${d.mios.toUpperCase()}</span>
        <button class="arc__btn" data-suma="mios" data-n="-1" aria-label="${d.mios}: restar 1">−</button><b id="m-mios" aria-live="polite">${p.mios}</b>
        <button class="arc__btn arc__btn--oro" data-suma="mios" data-n="1" aria-label="${d.mios}: sumar 1">+</button></div>` : ''}
      <div class="arc__fila"><button class="arc__btn" data-a="pausa">${p.desde ? `${ico('pausa')} PAUSA` : `${ico('play')} SEGUIR`}</button>
        <button class="arc__btn arc__btn--rojo" data-a="fin">${ico('fin')} TERMINAR</button></div>
      <button class="arc__btn arc__btn--fantasma" data-a="descartar">Descartar partido</button>`;
  }

  function htmlFin() {
    const f = filaPartido(p, { fecha: '', hora: '', kg });
    const hayMarcador = p.nosotros || p.ellos;
    return `${tope('FINAL', '#/partido')}
      <div class="arc__fin pila-chica">
        <div class="arc__pj arc__pj--fin">${imgAyudante('entrenador', resultadoDe(p) === 'Ganaste' && hayMarcador ? 'festejando' : 'aplaudiendo')}</div>
        <h1 tabindex="-1">${hayMarcador ? `¡${resultadoDe(p).toUpperCase()}!` : '¡PARTIDO TERMINADO!'}</h1>
        ${hayMarcador ? `<p class="arc__puntaje-final"><b>${p.nosotros} - ${p.ellos}</b></p>` : ''}
      </div>
      <dl class="arc__datos"><div><dt>MINUTOS</dt><dd>${f.minutos}</dd></div><div><dt>KCAL</dt><dd>${num(f.kcal)}</dd></div>
        <div><dt>${deporteDe(p.deporte).mios ? 'TUYOS' : 'DEPORTE'}</dt><dd>${deporteDe(p.deporte).mios ? p.mios : esc(deporteDe(p.deporte).nombre)}</dd></div></dl>
      ${guardado ? `<div class="arc__panel pila-chica"><p class="arc__neon" role="status">¡Partido guardado!</p>${esfuerzoHTML(guardado)}
          <div class="arc__fila"><button class="arc__btn arc__btn--oro" data-a="otro">JUGAR OTRO</button><a class="arc__btn" href="#/hoy">VER MI DÍA</a></div></div>`
        : `<div class="arc__fila"><button class="arc__btn arc__btn--oro" data-a="guardar">${ico('guardar')} GUARDAR</button>
            <button class="arc__btn" data-a="volver">SEGUIR JUGANDO</button></div>
          <button class="arc__btn arc__btn--fantasma" data-a="descartar">Descartar partido</button>`}`;
  }

  async function pantalla(prender) {
    try {
      if (prender && navigator.wakeLock && document.visibilityState === 'visible') wake = await navigator.wakeLock.request('screen');
      else if (!prender) { await wake?.release?.(); wake = null; }
    } catch { /* sin Wake Lock: sigue igual */ }
  }

  function correr() {
    clearInterval(reloj);
    reloj = setInterval(() => {
      if (!c.isConnected) { clearInterval(reloj); pantalla(false); return; }
      const el = c.querySelector('#m-reloj');
      if (el && vista === 'juego') el.textContent = textoTiempo(segundos(p));
    }, 1000);
  }

  function pintar(foco = true) {
    c.innerHTML = vista === 'lobby' ? htmlLobby() : vista === 'juego' ? htmlJuego() : htmlFin();
    if (foco) c.querySelector('h1')?.focus({ preventScroll: true });
    if (vista === 'juego') { correr(); pantalla(Boolean(p.desde)); } else { clearInterval(reloj); pantalla(false); }
  }

  c.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.deporte) { elegido = b.dataset.deporte; pintar(false); return c.querySelector(`[data-deporte="${elegido}"]`).focus(); }
    if (b.dataset.suma) {
      activar();
      p = anotar(p, b.dataset.suma, Number(b.dataset.n));
      for (const q of ['nosotros', 'ellos', 'mios']) { const el = c.querySelector(`#m-${q}`); if (el) el.textContent = p[q]; }
      if (Number(b.dataset.n) > 0) { sonar('moneda'); navigator.vibrate?.(40); }
      return guardarPartidoEnCurso(p);
    }
    const a = b.dataset.a;
    if (a === 'empezar') { activar(); sonar('ya'); p = nuevoPartido(elegido); await guardarPartidoEnCurso(p); vista = 'juego'; guardado = null; return pintar(); }
    if (a === 'pausa') { p = alternarPausa(p); await guardarPartidoEnCurso(p); pintar(false); return c.querySelector('[data-a="pausa"]').focus(); }
    if (a === 'fin') { if (p.desde) p = alternarPausa(p); await guardarPartidoEnCurso(p); vista = 'fin'; return pintar(); }
    if (a === 'volver') { p = alternarPausa(p); await guardarPartidoEnCurso(p); vista = 'juego'; return pintar(); }
    if (a === 'descartar') {
      if (!confirm('¿Descartar el partido? No se guarda nada.')) return;
      await borrarPartidoEnCurso(); p = null; vista = 'lobby'; return pintar();
    }
    if (a === 'guardar' && !guardado) {
      b.disabled = true;
      guardado = await guardarPartido(p, kg);
      verMovimiento();
      historial = await partidos();
      pintar(false);
      if (resultadoDe(p) === 'Ganaste') confeti(c.querySelector('.arc__puntaje-final'), { cantidad: 30 });
      return;
    }
    if (a === 'otro') { p = null; guardado = null; vista = 'lobby'; return pintar(); }
  });
  conectarEsfuerzo(c);
  pintar();
}
