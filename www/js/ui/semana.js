// Resumen de la semana, como el final de un nivel: estrellas, objetivos y comparación con la anterior.
import { datosSemana, diasDeSemana, resumenSemana, balance } from '../semana.js';
import { imgAyudante } from './ayudante.js';
import { confeti, contar } from './festejo.js';
import { ico } from './iconos.js';

const num = (n, d = 0) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: d });
const dia = f => new Date(`${f}T12:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });

export async function montar(contenedor, params = new URLSearchParams()) {
  const c = document.createElement('div');
  c.className = 'arc semana-fin';
  contenedor.replaceChildren(c);
  const d = await datosSemana();
  const atras = Math.max(0, Math.min(26, Number(params.get('atras')) || 0));
  const r = resumenSemana(d, diasDeSemana(new Date(), atras));
  const antes = resumenSemana(d, diasDeSemana(new Date(), atras + 1));
  const b = balance(r);

  /** Flecha de comparación. */
  const cambio = (k, dec = 0, unidad = '') => {
    const dif = Math.round((r[k] - antes[k]) * 100) / 100;
    if (!dif) return '<small class="comp">igual que la anterior</small>';
    return `<small class="comp comp--${dif > 0 ? 'sube' : 'baja'}">${dif > 0 ? '▲' : '▼'} ${num(Math.abs(dif), dec)}${unidad} vs. anterior</small>`;
  };
  const ficha = (icono, nombre, valor, extra) => `<div class="arc__panel ficha-sem">
    <dt><span class="ficha-sem__ico">${ico(icono)}</span>${nombre}</dt><dd><b>${valor}</b>${extra}</dd></div>`;

  c.innerHTML = `
    <header class="arc__top">
      <a class="arc__x" href="#/hoy" aria-label="Cerrar">${ico('cruz')}</a>
      <span class="arc__marca">${atras === 0 ? 'ESTA SEMANA' : atras === 1 ? 'SEMANA PASADA' : `HACE ${atras} SEMANAS`}</span>
      <a class="arc__x" href="#/compartir?que=semana" aria-label="Compartir imagen">${ico('compartir')}</a>
    </header>
    <nav class="semana-fin__nav" aria-label="Cambiar de semana">
      <a class="arc__btn" href="#/semana?atras=${atras + 1}">‹ Anterior</a>
      <span>${dia(r.desde)} al ${dia(r.hasta)}</span>
      ${atras ? `<a class="arc__btn" href="#/semana${atras > 1 ? `?atras=${atras - 1}` : ''}">Siguiente ›</a>` : '<span></span>'}
    </nav>
    <section class="arc__panel semana-fin__titulo" aria-labelledby="t-sem">
      <div class="arc__pj">${imgAyudante('entrenador', b.estrellas >= 4 ? 'festejando' : b.estrellas >= 2 ? 'aplaudiendo' : 'silbato')}</div>
      <h1 id="t-sem" tabindex="-1">${b.titulo}</h1>
      <span class="arc__estrellas" role="img" aria-label="${b.estrellas} de 5 estrellas">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= b.estrellas ? 'si' : ''}">★</span>`).join('')}</span>
    </section>
    <section class="arc__panel pila-chica" aria-labelledby="t-obj">
      <h2 id="t-obj">OBJETIVOS</h2>
      <ul class="objetivos">${b.lista.map(o => `<li class="${o.hecho ? 'hecho' : ''}">
        <span class="objetivos__marca" aria-hidden="true">${o.hecho ? ico('check') : ''}</span><span>${o.texto}</span>
        <b>${Math.min(o.valor, o.meta)}/${o.meta}<span class="visualmente-oculto">${o.hecho ? ' cumplido' : ''}</span></b></li>`).join('')}</ul>
    </section>
    <dl class="semana-fin__fichas">
      ${ficha('corredor', 'KILÓMETROS', num(r.km, 2), cambio('km', 2, ' km'))}
      ${ficha('reloj', 'MINUTOS ACTIVOS', num(r.minutos), cambio('minutos', 0, ' min'))}
      ${ficha('rayo', 'KCAL QUEMADAS', num(r.kcalQuemadas), cambio('kcalQuemadas'))}
      ${ficha('bandera', 'CUADRAS NUEVAS', num(r.cuadras), cambio('cuadras'))}
      ${ficha('calendario', 'DÍAS ANOTADOS', `${r.diasAnotados}/7`, cambio('diasAnotados'))}
      ${ficha('check', 'DÍAS CON TU AGUA', `${r.diasAgua}/7`, cambio('diasAgua'))}
      ${ficha('corazon', 'SUEÑO PROMEDIO', r.sueno == null ? '–' : `${num(r.sueno, 1)} h`, `<small class="comp">${r.sueno == null ? 'anotalo en el chequeo' : 'por noche'}</small>`)}
      ${ficha('casa', 'PESO', r.pesoCambio == null ? '–' : `${r.pesoCambio > 0 ? '+' : ''}${num(r.pesoCambio, 1)} kg`, `<small class="comp">${r.pesoCambio == null ? 'pesate para verlo' : 'tendencia'}</small>`)}
    </dl>
    ${atras === 0 ? '<p class="arc__nota">La semana va de lunes a domingo: todavía podés sumar.</p>' : ''}
    <a class="arc__btn arc__btn--oro" href="#/compartir?que=semana">${ico('compartir')} Compartir mis kilómetros</a>`;
  c.querySelector('h1').focus({ preventScroll: true });
  contar(c);
  if (b.estrellas >= 4) setTimeout(() => confeti(c.querySelector('.semana-fin__titulo .arc__estrellas'), { cantidad: 30 }), 400);
}
