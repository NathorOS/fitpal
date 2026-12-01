// Planes con meta: elegís uno y la app te guía cada sesión con cronómetro, voz y vibración.
import { obtener, hoy as fechaHoy } from '../db.js';
import { pesoActual } from '../objetivo.js';
import { ultimosDias } from '../estadisticas.js';
import { activar, sonar, decir, callar } from '../sonido.js';
import { textoTiempo } from '../salida.js';
import {
  PLANES, POR_SEMANA, FASES, planDe, totalSesiones, duracion, proxima, descanso, faseEn,
  planActual, empezarPlan, dejarPlan, sesionEnCurso, guardarSesionEnCurso, borrarSesionEnCurso, marcarHecha, guardarEntrenoDePlan,
} from '../planes.js';
import { segundos, alternarPausa } from '../partido.js';
import { esfuerzoHTML, conectarEsfuerzo } from './esfuerzo.js';
import { imgAyudante } from './ayudante.js';
import { verMovimiento } from './ver-movimiento.js';
import { confeti } from './festejo.js';
import { ico } from './iconos.js';
import { esApp, mantenerViva, dejarGPS } from '../nativo.js';

const min = s => `${Math.round(s / 60)} min`;
const corto = s => (s % 60 ? `${s} s` : `${s / 60} min`);

/** "5 min entrada en calor · 7 × (1 min trote + 2 min caminata) · …" */
export function resumenFases(fases) {
  const medio = fases.slice(1, -1);
  const corre = medio.filter(f => f.tipo === 'correr');
  const camina = medio.find(f => f.tipo === 'caminar');
  const cuerpo = camina ? `${corre.length} veces: ${corto(corre[0].seg)} trotando y ${corto(camina.seg)} caminando`
    : corre.length > 1 ? `${corre.length} veces ${corto(corre[0].seg)} trotando`
      : `${corto(medio[0].seg)} ${medio[0].tipo === 'correr' ? 'trotando seguido' : medio[0].tipo === 'ligero' ? 'a paso vivo' : 'a ritmo parejo'}`;
  return `${corto(fases[0].seg)} para entrar en calor · ${cuerpo} · ${corto(fases.at(-1).seg)} para aflojar`;
}

export async function montar(contenedor) {
  const c = document.createElement('div');
  c.className = 'arc plan-c';
  contenedor.replaceChildren(c);
  const perfil = await obtener('perfil', 'main');
  const kg = (await pesoActual()) ?? perfil?.peso_kg ?? 70;
  let estado = await planActual();
  let curso = await sesionEnCurso();
  let vista = !estado ? 'elegir' : curso ? 'sesion' : 'plan';
  let guardado = null, reloj = null, wake = null, ultimaFase = -1;
  let viva = null;

  const tope = (titulo, volver = '#/entrenador') => `<header class="arc__top">
    <a class="arc__x" href="${volver}" aria-label="Cerrar">${ico('cruz')}</a><span class="arc__marca">${titulo}</span><span class="arc__creditos"></span></header>`;

  function htmlElegir() {
    return `${tope('PLANES')}
      <h1 tabindex="-1">Elegí tu meta</h1>
      ${PLANES.map(p => `<section class="arc__panel pila-chica plan-c__opcion" aria-labelledby="p-${p.id}">
        <div class="plan-c__cab"><span class="plan-c__ico">${ico(p.icono)}</span><div><h2 id="p-${p.id}">${p.nombre}</h2><p>${p.semanas.length} semanas · ${POR_SEMANA} por semana</p></div></div>
        <p>${p.meta} ${p.requisito}</p>
        <button class="arc__btn arc__btn--oro" data-elegir="${p.id}" aria-label="Empezar el plan ${p.nombre}">EMPEZAR</button></section>`).join('')}
      <p class="arc__nota">Si tenés una lesión, una condición de salud o hace mucho que no te movés, consultá antes con un profesional.</p>`;
  }

  function htmlPlan() {
    const p = planDe(estado.plan);
    const sig = proxima(estado);
    const d = descanso(estado, fechaHoy(), ultimosDias(2)[0]);
    const total = totalSesiones(p);
    return `${tope('MI PLAN')}
      <section class="arc__panel pila-chica"><div class="plan-c__cab"><span class="plan-c__ico">${ico(p.icono)}</span><div><h1 tabindex="-1">${p.nombre}</h1><p>${estado.hechas.length} de ${total} sesiones</p></div></div>
        <div class="arc__pista arc__pista--neon" role="progressbar" aria-label="Avance del plan" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${estado.hechas.length}"><i style="width:${(estado.hechas.length / total) * 100}%"></i></div>
        <ol class="plan-c__mapa" aria-label="Semanas">${p.semanas.map((_, s) => `<li><span>S${s + 1}</span>${[0, 1, 2].map(k => {
          const n = s * POR_SEMANA + k;
          return `<i class="${n < estado.hechas.length ? 'hecha' : n === estado.hechas.length ? 'sigue' : ''}"><span class="visualmente-oculto">${n < estado.hechas.length ? 'hecha' : n === estado.hechas.length ? 'la que sigue' : 'pendiente'}</span></i>`;
        }).join('')}</li>`).join('')}</ol></section>
      ${sig ? `<section class="arc__panel pila-chica" aria-labelledby="t-sig">
          <h2 id="t-sig">SEMANA ${sig.semana + 1} · SESIÓN ${sig.dia}</h2>
          <p>${resumenFases(sig.fases)}.</p><p class="arc__neon">En total, ${min(duracion(sig.fases))}.</p>
          ${d ? `<p class="plan-c__descanso">${d === 'hoy' ? 'Hoy ya cumpliste. La próxima, después de descansar.' : 'Entrenaste ayer: conviene descansar un día.'}</p>` : ''}
          <button class="arc__start" data-a="empezar">${ico('play')} EMPEZAR</button>
          <div class="arc__fila"><button class="arc__btn" data-a="ya">Ya la hice</button>${estado.hechas.length ? '<button class="arc__btn" data-a="atras">Repetir la anterior</button>' : ''}</div>
        </section>`
        : `<section class="arc__panel pila-chica"><div class="arc__pj arc__pj--fin">${imgAyudante('entrenador', 'festejando')}</div><h2>¡PLAN COMPLETO!</h2><p>${p.meta} Lo lograste.</p></section>`}
      <button class="arc__btn arc__btn--fantasma" data-a="dejar">${sig ? 'Dejar este plan' : 'Elegir otro plan'}</button>`;
  }

  function htmlSesion() {
    const sig = proxima(estado);
    const f = faseEn(sig.fases, segundos(curso));
    return `${tope(`SEMANA ${sig.semana + 1} · SESIÓN ${sig.dia}`)}
      <section class="guia guia--${f.fase.tipo}" id="guia">
        <h1 tabindex="-1" id="g-fase">${FASES[f.fase.tipo].nombre}</h1>
        <b id="g-queda">${textoTiempo(f.queda)}</b>
        <small id="g-paso">Parte ${f.i + 1} de ${sig.fases.length}</small>
        <p id="g-sig">${sig.fases[f.i + 1] ? `Después: ${FASES[sig.fases[f.i + 1].tipo].nombre}` : 'Última parte'}</p>
        <p class="visualmente-oculto" aria-live="assertive" id="g-anuncio"></p>
      </section>
      <div class="arc__pista" aria-hidden="true"><i id="g-barra" style="width:${(segundos(curso) / duracion(sig.fases)) * 100}%"></i></div>
      <div class="arc__fila"><button class="arc__btn" data-a="pausa">${curso.desde ? `${ico('pausa')} PAUSA` : `${ico('play')} SEGUIR`}</button>
        <button class="arc__btn" data-a="saltar">SALTAR PARTE</button><button class="arc__btn arc__btn--rojo" data-a="cortar">${ico('fin')} CORTAR</button></div>
      <p class="arc__nota">Si sentís dolor (no cansancio), mareos o falta de aire, cortá. La pantalla tiene que quedar prendida para escuchar los cambios.</p>`;
  }

  function htmlFin() {
    return `${tope('MUY BIEN', '#/plan')}
      <div class="arc__fin pila-chica"><div class="arc__pj arc__pj--fin">${imgAyudante('entrenador', 'festejando')}</div><h1 tabindex="-1">¡SESIÓN CUMPLIDA!</h1></div>
      <div class="arc__panel pila-chica">${guardado ? esfuerzoHTML(guardado) : ''}
        <div class="arc__fila"><button class="arc__btn arc__btn--oro" data-a="ver-plan">VER MI PLAN</button><a class="arc__btn" href="#/hoy">VER MI DÍA</a></div></div>`;
  }

  async function pantalla(prender) {
    // En la app de Android, un aviso fijo mantiene viva la sesión para que la voz suene con la pantalla bloqueada
    if (esApp()) {
      if (prender && !viva) viva = mantenerViva('Sesión del plan en curso', 'Te aviso por voz cada cambio de parte.');
      else if (!prender && viva) { dejarGPS(viva); viva = null; }
    }
    try {
      if (prender && navigator.wakeLock && document.visibilityState === 'visible') wake = await navigator.wakeLock.request('screen');
      else if (!prender) { await wake?.release?.(); wake = null; }
    } catch { /* sin Wake Lock: sigue igual */ }
  }

  async function terminar() {
    clearInterval(reloj);
    const p = planDe(estado.plan);
    const minutos = Math.max(1, Math.round(segundos(curso) / 60));
    const hecho = curso; curso = null;
    guardado = await guardarEntrenoDePlan(p, Math.min(minutos, Math.round(duracion(proxima(estado).fases) / 60)), kg);
    estado = await marcarHecha(fechaHoy());
    verMovimiento();
    vista = 'fin'; pintar();
    if (hecho) { sonar('meta'); decir('¡Sesión cumplida! Muy bien.'); confeti(c.querySelector('.arc__fin h1'), { cantidad: 30 }); }
  }

  function tictac() {
    if (!c.isConnected) { clearInterval(reloj); callar(); pantalla(false); return; }
    if (vista !== 'sesion' || !curso) return;
    const sig = proxima(estado);
    const s = segundos(curso);
    const f = faseEn(sig.fases, s);
    if (f.terminada) return terminar();
    c.querySelector('#g-queda').textContent = textoTiempo(f.queda);
    c.querySelector('#g-barra').style.width = `${(s / duracion(sig.fases)) * 100}%`;
    if (f.i !== ultimaFase) {
      const primera = ultimaFase === -1;
      ultimaFase = f.i;
      c.querySelector('#g-fase').textContent = FASES[f.fase.tipo].nombre;
      c.querySelector('#guia').className = `guia guia--${f.fase.tipo}`;
      c.querySelector('#g-paso').textContent = `Parte ${f.i + 1} de ${sig.fases.length}`;
      c.querySelector('#g-sig').textContent = sig.fases[f.i + 1] ? `Después: ${FASES[sig.fases[f.i + 1].tipo].nombre}` : 'Última parte';
      c.querySelector('#g-anuncio').textContent = FASES[f.fase.tipo].voz;
      if (!primera) { sonar('desafio'); navigator.vibrate?.([200, 80, 200]); }
      decir(FASES[f.fase.tipo].voz);
    }
  }

  function pintar(foco = true) {
    c.innerHTML = vista === 'elegir' ? htmlElegir() : vista === 'plan' ? htmlPlan() : vista === 'sesion' ? htmlSesion() : htmlFin();
    if (foco) c.querySelector('h1')?.focus({ preventScroll: true });
    clearInterval(reloj);
    if (vista === 'sesion') { ultimaFase = -1; tictac(); reloj = setInterval(tictac, 500); pantalla(Boolean(curso?.desde)); } else pantalla(false);
  }

  c.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.elegir) { await empezarPlan(b.dataset.elegir); estado = await planActual(); vista = 'plan'; return pintar(); }
    const a = b.dataset.a;
    if (a === 'empezar') { activar(); curso = { desde: Date.now(), acumulado: 0 }; await guardarSesionEnCurso(curso); vista = 'sesion'; return pintar(); }
    if (a === 'pausa') {
      activar(); curso = alternarPausa(curso); await guardarSesionEnCurso(curso);
      if (!curso.desde) callar();
      b.innerHTML = curso.desde ? `${ico('pausa')} PAUSA` : `${ico('play')} SEGUIR`;
      return pantalla(Boolean(curso.desde));
    }
    if (a === 'saltar') {
      const f = faseEn(proxima(estado).fases, segundos(curso));
      curso = { ...curso, acumulado: curso.acumulado + f.queda * 1000 };
      await guardarSesionEnCurso(curso);
      return tictac();
    }
    if (a === 'cortar') {
      if (!confirm('¿Cortar la sesión? No se marca como hecha.')) return;
      callar(); await borrarSesionEnCurso(); curso = null; vista = 'plan'; return pintar();
    }
    if (a === 'ya') {
      if (!confirm('¿Marcar esta sesión como hecha? No suma actividad (para eso, anotala aparte).')) return;
      estado = await marcarHecha(fechaHoy()); return pintar();
    }
    if (a === 'atras') {
      const { guardar } = await import('../db.js');
      estado = { ...estado, hechas: estado.hechas.slice(0, -1) };
      await guardar('config', { clave: 'plan_actual', valor: estado }); return pintar();
    }
    if (a === 'dejar') {
      if (proxima(estado) && !confirm('¿Dejar este plan? Se pierde el avance (lo entrenado queda anotado).')) return;
      await dejarPlan(); estado = null; vista = 'elegir'; return pintar();
    }
    if (a === 'ver-plan') { vista = 'plan'; guardado = null; return pintar(); }
  });
  conectarEsfuerzo(c);
  pintar();
}
