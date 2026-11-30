// Medidas (cintura, cadera, brazo, muslo) y fotos de progreso con comparador antes/después.
// Las fotos se achican y quedan solo en este teléfono: no van en la copia de seguridad.
import { hoy as fechaHoy, todos } from '../db.js';
import { leer, escribir, achicarFoto } from '../motivacion.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d = 1) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: d });
const diaCorto = f => new Date(f + 'T12:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: '2-digit' });
export const PARTES = [['cintura', 'Cintura'], ['cadera', 'Cadera'], ['brazo', 'Brazo'], ['muslo', 'Muslo']];

export async function montar(c, params = new URLSearchParams()) {
  const hoyStr = fechaHoy();
  const volver = params.get('volver') === 'progreso' ? '#/progreso' : '#/mas';
  const medidas = (await leer('medidas', [])).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const fotos = (await todos('config')).filter(x => x.clave.startsWith('foto_progreso_')).map(x => ({ fecha: x.clave.slice(14), url: x.valor }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const hoyM = medidas.find(m => m.fecha === hoyStr) ?? {};
  const primera = medidas[0];
  const ultima = medidas.at(-1);

  c.innerHTML = `
    <section class="reg medidas">
      <header class="reg__top">
        <a class="icono-btn" href="${volver}" aria-label="Cerrar">${ico('cruz')}</a>
        <h1 tabindex="-1">Medidas y fotos</h1>
      </header>

      <form class="tarjeta" data-form aria-labelledby="m-hoy">
        <h2 class="metrica__titulo" id="m-hoy">Medidas de hoy (cm)</h2>
        <p class="ayuda">Una vez por semana alcanza, a la mañana y con la cinta sin apretar. Cuando la balanza se planta, la cintura suele seguir bajando.</p>
        <div class="medidas__campos">${PARTES.map(([k, t]) => `<label class="campo"><span class="campo__etiqueta">${t}</span>
          <input class="campo-texto" type="text" inputmode="decimal" autocomplete="off" name="${k}" value="${hoyM[k] != null ? num(hoyM[k]) : ''}" placeholder="${ultima?.[k] != null ? num(ultima[k]) : ''}"></label>`).join('')}</div>
        <button class="btn" type="submit">Guardar medidas</button>
        <p class="ayuda" data-aviso role="status"></p>
      </form>

      ${medidas.length ? `<section class="tarjeta" aria-labelledby="m-hist">
        <h2 class="metrica__titulo" id="m-hist">Cómo vienen</h2>
        ${primera !== ultima ? `<ul class="medidas__cambios">${PARTES.filter(([k]) => primera[k] && ultima[k]).map(([k, t]) => {
          const d = ultima[k] - primera[k];
          return `<li class="${d < 0 ? 'baja' : ''}"><span>${t}</span><b>${d < 0 ? '−' : d > 0 ? '+' : ''}${num(Math.abs(d))} cm</b><small>desde el ${esc(diaCorto(primera.fecha))}</small></li>`;
        }).join('')}</ul>` : ''}
        <table class="tabla-medidas"><thead><tr><th scope="col">Día</th>${PARTES.map(([, t]) => `<th scope="col">${t}</th>`).join('')}<th scope="col"><span class="visualmente-oculto">Borrar</span></th></tr></thead>
          <tbody>${[...medidas].reverse().map(m => `<tr><th scope="row">${esc(diaCorto(m.fecha))}</th>${PARTES.map(([k]) => `<td>${m[k] ? num(m[k]) : '–'}</td>`).join('')}
            <td><button class="icono-btn icono-btn--chico" data-borrar-medida="${m.fecha}" aria-label="Borrar las medidas del ${esc(diaCorto(m.fecha))}">${ico('cruz')}</button></td></tr>`).join('')}</tbody></table>
      </section>` : ''}

      <section class="tarjeta" aria-labelledby="m-fotos">
        <h2 class="metrica__titulo" id="m-fotos">Fotos de progreso</h2>
        <p class="ayuda">Siempre con la misma luz, ropa y distancia. Quedan solo en este teléfono: no van en la copia de seguridad ni se mandan a ningún lado.</p>
        <label class="btn btn--secundario medidas__subir">${ico('camara')} Sacar o elegir la foto de hoy
          <input type="file" accept="image/*" capture="environment" data-foto hidden></label>
        ${fotos.length >= 2 ? `<div class="comparar" data-comparar>
          <div class="comparar__marco">
            <img class="comparar__despues" src="${fotos.at(-1).url}" alt="Foto del ${esc(diaCorto(fotos.at(-1).fecha))}">
            <img class="comparar__antes" src="${fotos[0].url}" alt="Foto del ${esc(diaCorto(fotos[0].fecha))}" style="--corte:50%">
            <span class="comparar__linea" style="left:50%" aria-hidden="true"></span>
          </div>
          <div class="campos-2">
            <label class="campo"><span class="campo__etiqueta">Antes</span><select class="campo-texto" data-elegir="antes">${fotos.map((f, i) => `<option value="${i}"${i === 0 ? ' selected' : ''}>${esc(diaCorto(f.fecha))}</option>`).join('')}</select></label>
            <label class="campo"><span class="campo__etiqueta">Después</span><select class="campo-texto" data-elegir="despues">${fotos.map((f, i) => `<option value="${i}"${i === fotos.length - 1 ? ' selected' : ''}>${esc(diaCorto(f.fecha))}</option>`).join('')}</select></label>
          </div>
          <label class="campo"><span class="campo__etiqueta">Deslizá para comparar</span><input type="range" min="0" max="100" value="50" data-deslizar></label>
        </div>` : fotos.length ? '<p class="ayuda">Con una foto más, acá vas a poder comparar el antes y el después.</p>' : ''}
        ${fotos.length ? `<ul class="medidas__fotos">${[...fotos].reverse().map(f => `<li>
          <img src="${f.url}" alt="Foto del ${esc(diaCorto(f.fecha))}" loading="lazy"><span>${esc(diaCorto(f.fecha))}</span>
          <button class="icono-btn icono-btn--chico" data-borrar-foto="${f.fecha}" aria-label="Borrar la foto del ${esc(diaCorto(f.fecha))}">${ico('cruz')}</button></li>`).join('')}</ul>` : ''}
      </section>
    </section>`;

  c.querySelector('h1').focus({ preventScroll: true });
  const recargar = () => montar(c, params);

  c.querySelector('[data-form]').addEventListener('submit', async e => {
    e.preventDefault();
    const fila = { fecha: hoyStr };
    for (const [k] of PARTES) {
      const v = Number(String(e.target[k].value).replace(',', '.'));
      if (v >= 20 && v <= 250) fila[k] = Math.round(v * 10) / 10;
    }
    const aviso = c.querySelector('[data-aviso]');
    if (Object.keys(fila).length === 1) { aviso.textContent = 'Anotá al menos una medida entre 20 y 250 cm.'; return; }
    await escribir('medidas', [...medidas.filter(m => m.fecha !== hoyStr), fila]);
    await recargar();
    c.querySelector('[data-aviso]').textContent = 'Medidas guardadas.';
  });
  c.querySelectorAll('[data-borrar-medida]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('¿Borrar estas medidas?')) return;
    await escribir('medidas', medidas.filter(m => m.fecha !== b.dataset.borrarMedida));
    recargar();
  }));
  c.querySelector('[data-foto]').addEventListener('change', async e => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    try {
      await escribir(`foto_progreso_${hoyStr}`, await achicarFoto(archivo));
      recargar();
    } catch { c.querySelector('[data-aviso]').textContent = 'No se pudo leer la foto. Probá con otra.'; }
  });
  c.querySelectorAll('[data-borrar-foto]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('¿Borrar esta foto? No se puede recuperar.')) return;
    await escribir(`foto_progreso_${b.dataset.borrarFoto}`, null);
    recargar();
  }));

  const comp = c.querySelector('[data-comparar]');
  if (comp) {
    const antes = comp.querySelector('.comparar__antes'), despues = comp.querySelector('.comparar__despues'), linea = comp.querySelector('.comparar__linea');
    comp.querySelector('[data-deslizar]').addEventListener('input', e => {
      antes.style.setProperty('--corte', `${e.target.value}%`); linea.style.left = `${e.target.value}%`;
    });
    comp.querySelectorAll('[data-elegir]').forEach(s => s.addEventListener('change', () => {
      const f = fotos[Number(s.value)], img = s.dataset.elegir === 'antes' ? antes : despues;
      img.src = f.url; img.alt = `Foto del ${diaCorto(f.fecha)}`;
    }));
  }
}
