// Tarjetas del déficit: la barra "gastás / tu meta / comiste" de Hoy y "Camino a tu meta"
// (cuánto falta y cuándo llegás). Las usan Hoy y Progreso.
import { FUENTES, textoPlazo } from '../deficit.js';
import { ico } from './iconos.js';
import { equivalencia } from '../motivacion.js';

const num = (n, d = 0) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: d });
const mesAnio = f => new Date(f + 'T12:00').toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0).toFixed(1);

/** Barra del día: todo lo que gastás, la parte de déficit y lo que ya comiste. */
export function deficitHTML(b, estado) {
  const encima = b.comido > b.gasto;
  const tope = Math.max(b.gasto, b.comido);
  return `<div class="deficit deficit--${estado.tipo}">
    <div class="deficit__cifras">
      <span>Gastás ≈ <b>${num(b.gasto)}</b></span>
      <span>Déficit planeado <b>${num(b.planeado)}</b> kcal</span>
    </div>
    <div class="deficit__barra" role="img" aria-label="Hoy gastás unas ${num(b.gasto)} kcal. Tu meta es ${num(b.objetivo)}: la diferencia, ${num(b.planeado)}, es el déficit. Comiste ${num(b.comido)}.">
      <i class="deficit__zona" style="left:${pct(b.objetivo, tope)}%;width:${(pct(b.gasto, tope) - pct(b.objetivo, tope)).toFixed(1)}%"></i>
      <i class="deficit__comido${encima ? ' deficit__comido--encima' : ''}" style="width:${pct(b.comido, tope)}%"></i>
      <i class="deficit__marca" style="left:${pct(b.objetivo, tope)}%"></i>
    </div>
    <div class="deficit__ref" aria-hidden="true"><span>0</span><span style="left:${pct(b.objetivo, tope)}%">meta ${num(b.objetivo)}</span></div>
    <p class="deficit__estado">${estado.texto}</p>
  </div>`;
}

/** "Camino a tu meta": dónde estás entre el peso de arranque y la meta, y cuándo llegás. */
export function caminoHTML(c, { enlace = true } = {}) {
  if (!c) return '';
  const pos = (c.avance * 100).toFixed(1);
  let fecha;
  if (c.llegaste) {
    fecha = `<p class="camino__fecha"><b>¡Llegaste a tu meta!</b> Ahora toca sostenerla: cambiá tu objetivo a mantener en Perfil.</p>`;
  } else if (c.semanas) {
    fecha = `<p class="camino__fecha">Llegás a los ${num(c.pesoMeta, 1)} kg en <b>${mesAnio(c.fecha)}</b><br><small>≈ ${textoPlazo(c.semanas)} · ${num(c.ritmo, 2)} kg por semana</small></p>
      <p class="camino__fuente">${FUENTES[c.fuente]}</p>`;
  } else {
    fecha = `<p class="camino__fecha">Con lo de estas semanas el peso no está bajando, así que todavía no hay fecha.</p>
      ${c.semanasPlan ? `<p class="camino__fuente">Si cumplís tu meta de calorías: ≈ ${textoPlazo(c.semanasPlan)}.</p>` : ''}`;
  }
  const cambio = c.cambio ? `<p class="camino__cambio camino__cambio--${c.cambio < 0 ? 'antes' : 'despues'}">
    ${c.cambio < 0 ? `Se adelantó ${textoPlazo(Math.round(-c.cambio / 7))}` : `Se atrasó ${textoPlazo(Math.round(c.cambio / 7))}`} desde la semana pasada.</p>` : '';
  const real = c.deficitReal?.dias ? `<li><span>Tu déficit real</span><b>${c.deficitReal.kcal > 0 ? num(c.deficitReal.kcal) : 0} kcal/día</b><small>promedio de ${c.deficitReal.dias} ${c.deficitReal.dias === 1 ? 'día completo' : 'días completos'}</small></li>` : '';
  return `<section class="tarjeta camino" aria-labelledby="t-camino">
    <div class="metrica__fila">
      <h2 class="metrica__titulo" id="t-camino">${ico('bandera')} Camino a tu meta</h2>
      ${enlace ? '<a class="enlace" href="#/progreso">Detalle</a>' : ''}
    </div>
    <div class="camino__pista" role="img" aria-label="Arrancaste en ${num(c.inicio, 1)} kg, hoy ${num(c.pesoActual, 1)} kg, meta ${num(c.pesoMeta, 1)} kg.">
      <i class="camino__hecho" style="width:${pos}%"></i>
      <span class="camino__yo" style="left:${pos}%"></span>
      <span class="camino__bandera">${ico('bandera')}</span>
    </div>
    <div class="camino__kilos"><span>${num(c.inicio, 1)} kg</span><b>Hoy ${num(c.pesoActual, 1)} kg</b><span>${num(c.pesoMeta, 1)} kg</span></div>
    ${fecha}${cambio}
    ${c.rapido ? '<p class="camino__ojo">Vas más rápido que el 1 % de tu peso por semana. Comé tu meta completa: así se va grasa y no músculo.</p>' : ''}
    <ul class="camino__datos">
      <li><span>Te faltan</span><b>${c.llegaste ? 0 : num(c.faltan, 1)} kg</b>${c.bajado ? `<small>ya bajaste ${num(c.bajado, 1)} kg${equivalencia(c.bajado) ? `: como ${equivalencia(c.bajado)}` : ''}</small>` : ''}</li>
      <li><span>Déficit de tu plan</span><b>${num(c.deficitPlan)} kcal/día</b><small>≈ ${num(c.ritmoPlan, 2)} kg por semana</small></li>
      ${real}
    </ul>
    <details class="camino__que">
      <summary>¿Qué es el déficit?</summary>
      <p>Para bajar de peso tu cuerpo tiene que gastar más energía de la que comés. Esa diferencia es el déficit: unas 7.700 kcal de déficit juntadas en varios días son ≈ 1 kg.
      Tu meta diaria ya lo trae calculado: si comés tu meta, hacés el déficit. Lo que quemás moviéndote se suma a la meta, así que el déficit no cambia.
      La fecha se recalcula sola con lo que anotás y con tus pesadas.</p>
    </details>
  </section>`;
}

/** Medalla dibujada para los festejos de kilos y porcentaje (no tienen insignia propia). */
export function medallaHTML(id, tam = 56) {
  const n = id.replace(/^\D+/, '');
  return `<span class="medalla${id.startsWith('pct-') ? ' medalla--pct' : ''}" style="--tam:${tam}px" aria-hidden="true"><b>${n}${id.startsWith('pct-') ? '%' : ''}</b><small>${id.startsWith('pct-') ? 'menos' : 'kg'}</small></span>`;
}
