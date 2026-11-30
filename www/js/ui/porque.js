// Mi porqué: por qué empezaste, con una foto si querés. Aparece en Hoy en los días difíciles.
import { leer, escribir, achicarFoto } from '../motivacion.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MAX_PORQUE = 200;

/** Tarjeta para Hoy (la usa hoy.js). */
export function porqueHTML(motivo, texto, foto) {
  return `<section class="tarjeta porque-t" aria-labelledby="t-porque">
    <h2 class="metrica__titulo" id="t-porque">${ico('corazon')} Mi porqué</h2>
    <p class="porque-t__motivo">${esc(motivo)}</p>
    <div class="porque-t__caja">${foto ? `<img src="${foto}" alt="Tu foto de por qué empezaste">` : ''}<blockquote>${esc(texto)}</blockquote></div>
    <button class="enlace" data-porque-ok>Gracias, sigo</button>
  </section>`;
}

export async function montar(c, params = new URLSearchParams()) {
  const volver = params.get('volver') === 'hoy' ? '#/hoy' : '#/mas';
  const [dato, foto] = await Promise.all([leer('porque'), leer('foto_porque')]);
  c.innerHTML = `
    <section class="reg porque">
      <header class="reg__top">
        <a class="icono-btn" href="${volver}" aria-label="Cerrar">${ico('cruz')}</a>
        <h1 tabindex="-1">Mi porqué</h1>
      </header>
      <form class="tarjeta" data-form>
        <p class="ayuda">¿Por qué empezaste? Escribilo con tus palabras. Te lo vamos a mostrar cuando más lo necesites: después de un día pesado o cuando vuelvas después de unos días.</p>
        <label class="campo"><span class="campo__etiqueta">Mi porqué</span>
          <textarea class="campo-texto campo-texto--area" name="texto" maxlength="${MAX_PORQUE}" placeholder="Por ejemplo: jugar con mi familia sin cansarme">${esc(dato?.texto ?? '')}</textarea></label>
        <p class="ayuda" aria-hidden="true"><span data-cuenta>${(dato?.texto ?? '').length}</span>/${MAX_PORQUE}</p>
        <div class="porque__foto">
          ${foto ? `<img src="${foto}" alt="Tu foto de por qué empezaste">` : ''}
          <label class="btn btn--secundario">${ico('camara')} ${foto ? 'Cambiar la foto' : 'Sumar una foto (opcional)'}
            <input type="file" accept="image/*" data-foto hidden></label>
          ${foto ? '<button type="button" class="btn btn--fantasma" data-sin-foto>Quitar la foto</button>' : ''}
        </div>
        <p class="ayuda">La foto queda solo en este teléfono: no va en la copia de seguridad.</p>
        <button class="btn" type="submit">Guardar</button>
        <p class="ayuda" data-aviso role="status"></p>
      </form>
    </section>`;
  c.querySelector('h1').focus({ preventScroll: true });
  const f = c.querySelector('[data-form]');
  f.texto.addEventListener('input', () => { c.querySelector('[data-cuenta]').textContent = f.texto.value.length; });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const texto = f.texto.value.trim().slice(0, MAX_PORQUE);
    await escribir('porque', texto ? { texto, fecha: new Date().toISOString().slice(0, 10) } : null);
    c.querySelector('[data-aviso]').textContent = texto ? 'Guardado. Te lo vamos a recordar cuando haga falta.' : 'Lo borraste.';
  });
  c.querySelector('[data-foto]').addEventListener('change', async e => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    try { await escribir('foto_porque', await achicarFoto(archivo, 700)); }
    catch { c.querySelector('[data-aviso]').textContent = 'No se pudo leer la foto. Probá con otra.'; return; }
    const texto = f.texto.value;
    await montar(c, params);
    c.querySelector('[data-form]').texto.value = texto;
  });
  c.querySelector('[data-sin-foto]')?.addEventListener('click', async () => { await escribir('foto_porque', null); montar(c, params); });
}
