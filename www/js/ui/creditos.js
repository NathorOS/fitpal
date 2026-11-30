// Créditos: de quién es cada foto y de dónde salen los mapas y los lugares.
import { FOTOS, LICENCIAS } from '../datos/creditos-fotos.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enlace = (href, texto, etiqueta) => `<a class="enlace" href="${href}" target="_blank" rel="noopener"${etiqueta ? ` aria-label="${esc(etiqueta)}"` : ''}>${esc(texto)}</a>`;

export async function montar(c) {
  c.innerHTML = `
    <section class="reg creditos">
      <header class="reg__top">
        <a class="icono-btn" href="#/perfil" aria-label="Cerrar">${ico('cruz')}</a>
        <h1 tabindex="-1">Créditos</h1>
      </header>
      <section class="tarjeta" aria-labelledby="c-fotos">
        <h2 class="metrica__titulo" id="c-fotos">Fotos de comida</h2>
        <p class="ayuda">Son de Wikimedia Commons, recortadas y reducidas. Cada una conserva su licencia; las adaptadas de fotos CC BY-SA se comparten bajo esa misma licencia.</p>
        <ul class="creditos__lista">${FOTOS.map(([clave, comida, autor, licencia, archivo]) => `<li>
          <img src="img/comidas/${clave}.webp" alt="" width="56" height="56" loading="lazy">
          <div><b>${esc(comida)}</b><small>${esc(autor)}</small>
            <small>${LICENCIAS[licencia] ? enlace(LICENCIAS[licencia], licencia, `Licencia ${licencia} de la foto de ${comida}`) : esc(licencia)}
              ${enlace(`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(archivo)}`, 'Ver original', `Foto original de ${comida}`)}</small></div></li>`).join('')}</ul>
      </section>
      <section class="tarjeta" aria-labelledby="c-mapas">
        <h2 class="metrica__titulo" id="c-mapas">Mapas y lugares</h2>
        <p class="ayuda">Mapas y lugares: ${enlace('https://www.openstreetmap.org/copyright', '© OpenStreetMap')}, con búsqueda de ${enlace('https://photon.komoot.io/', 'Photon')}.
          Lugares destacados y sus fotos: Wikipedia y Wikimedia Commons. Datos de productos envasados: Open Food Facts.</p>
      </section>
    </section>`;
  c.querySelector('h1').focus({ preventScroll: true });
}
