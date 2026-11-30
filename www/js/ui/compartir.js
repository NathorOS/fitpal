// Compartir: arma una imagen con tus kilómetros sobre el mapa (con las calles) y la manda por donde quieras.
// Parámetros: que=semana|todo · salida=<id>
import { salidas, textoTiempo } from '../salida.js';
import { elegir, totales, extremos, tramosVisibles, celdasVisibles, RADIO_OCULTO } from '../compartir.js';
import { aPixel, zoomQueEntra } from '../mapa.js';
import { ico } from './iconos.js';

const ANCHO = 1080, ALTO = 1350;
const MAPA = { x: 40, y: 190, w: 1000, h: 820 };
const num = (n, d = 0) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: d });

const baldosa = (z, x, y) => new Promise(ok => {
  const img = new Image();
  img.crossOrigin = 'anonymous';                       // para poder guardar la imagen
  img.onload = () => ok(img); img.onerror = () => ok(null);
  img.src = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
});

function caja(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** Dibuja la imagen completa. Devuelve { mapa: true|false } (false si no cargaron las calles). */
async function dibujar(canvas, { titulo, t, tramos, celdas }) {
  const ctx = canvas.getContext('2d');
  await document.fonts?.load('700 90px Fredoka').catch(() => {});
  const F = 'Fredoka, ui-rounded, system-ui, sans-serif';
  ctx.fillStyle = '#0E0B1F'; ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = '#3DFFB5'; ctx.font = `700 40px ${F}`; ctx.fillText('NATHOR FIT', 40, 80);
  ctx.fillStyle = '#FFD23F'; ctx.font = `700 68px ${F}`; ctx.fillText(titulo.toUpperCase(), 40, 158, 1000);

  // Mapa
  const puntos = [...tramos.flat(), ...celdas.flatMap(c => [[c.minlat, c.minlon], [c.maxlat, c.maxlon]])];
  let conCalles = false;
  ctx.save();
  caja(ctx, MAPA.x, MAPA.y, MAPA.w, MAPA.h, 36); ctx.clip();
  ctx.fillStyle = '#E8EEF0'; ctx.fillRect(MAPA.x, MAPA.y, MAPA.w, MAPA.h);
  if (puntos.length) {
    // Se arma a la mitad del tamaño y se agranda al doble: las calles y sus nombres se leen en el teléfono
    const E = 2, w = MAPA.w / E, h = MAPA.h / E;
    const z = zoomQueEntra(puntos.length > 1 ? puntos : [puntos[0], puntos[0]], w, h, { min: 3, max: 17, margen: 30 });
    const px = puntos.map(([la, lo]) => aPixel(la, lo, z));
    const xs = px.map(p => p[0]), ys = px.map(p => p[1]);
    const ox = (Math.min(...xs) + Math.max(...xs)) / 2 - w / 2, oy = (Math.min(...ys) + Math.max(...ys)) / 2 - h / 2;
    const local = ([la, lo]) => { const [x, y] = aPixel(la, lo, z); return [MAPA.x + (x - ox) * E, MAPA.y + (y - oy) * E]; };
    const n = 2 ** z, pedidos = [];
    for (let tx = Math.floor(ox / 256); tx <= Math.floor((ox + w) / 256); tx++) {
      for (let ty = Math.floor(oy / 256); ty <= Math.floor((oy + h) / 256); ty++) {
        if (ty < 0 || ty >= n) continue;
        pedidos.push(baldosa(z, ((tx % n) + n) % n, ty).then(img => {
          if (!img) return;
          conCalles = true;
          ctx.drawImage(img, MAPA.x + (tx * 256 - ox) * E, MAPA.y + (ty * 256 - oy) * E, 256 * E, 256 * E);
        }));
      }
    }
    await Promise.all(pedidos);
    const COLOR = ['', '15,143,106', '214,51,160', '224,150,0'];
    for (const c of celdas) {
      const [x0, y0] = local([c.maxlat, c.minlon]), [x1, y1] = local([c.minlat, c.maxlon]);
      ctx.fillStyle = `rgba(${COLOR[c.nivel]},.28)`; ctx.fillRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2);
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [ancho, color] of [[18, '#1E1B2E'], [10, '#FF3FA4']]) {
      ctx.lineWidth = ancho; ctx.strokeStyle = color;
      for (const tr of tramos) {
        ctx.beginPath();
        tr.forEach((p, i) => { const [x, y] = local(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.stroke();
      }
    }
  }
  // Crédito del mapa (obligatorio)
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(MAPA.x + MAPA.w - 262, MAPA.y + MAPA.h - 40, 262, 40);
  ctx.fillStyle = '#1E1B2E'; ctx.textAlign = 'right'; ctx.fillText('© OpenStreetMap', MAPA.x + MAPA.w - 20, MAPA.y + MAPA.h - 13);
  ctx.restore();
  caja(ctx, MAPA.x, MAPA.y, MAPA.w, MAPA.h, 36); ctx.strokeStyle = '#4B3FA0'; ctx.lineWidth = 6; ctx.stroke();

  // Kilómetros bien grandes
  ctx.textAlign = 'left'; ctx.fillStyle = '#FFFFFF'; ctx.font = `700 170px ${F}`;
  const km = num(t.km, 2);
  ctx.fillText(km, 40, 1180, 620);
  const anchoKm = Math.min(620, ctx.measureText(km).width);
  ctx.fillStyle = '#3DFFB5'; ctx.font = `700 64px ${F}`; ctx.fillText('km', 60 + anchoKm, 1180);
  const datos = [['TIEMPO', textoTiempo(t.segundos)], [t.salidas === 1 ? 'SALIDA' : 'SALIDAS', num(t.salidas)], ['CUADRAS', num(t.cuadras)]];
  datos.forEach(([nombre, valor], i) => {
    const x = 40 + i * 340;
    ctx.fillStyle = '#B9B2E6'; ctx.font = `600 30px ${F}`; ctx.fillText(nombre, x, 1250);
    ctx.fillStyle = '#FFD23F'; ctx.font = `700 52px ${F}`; ctx.fillText(valor, x, 1308, 310);
  });
  return { mapa: conCalles };
}

export async function montar(contenedor, params = new URLSearchParams()) {
  const c = document.createElement('div');
  c.className = 'arc compartir';
  contenedor.replaceChildren(c);
  const lista = await salidas();
  const unica = lista.find(s => String(s.id) === params.get('salida'));
  let que = unica ? String(unica.id) : params.get('que') === 'todo' ? 'todo' : 'semana';
  if (que === 'semana' && !elegir(lista, 'semana').salidas.length && lista.length) que = 'todo';
  let ocultar = true, archivo = null, turno = 0;

  const opciones = [...(unica ? [[String(unica.id), 'ESTA SALIDA']] : []), ['semana', 'MI SEMANA'], ['todo', 'TODO']];
  c.innerHTML = `
    <header class="arc__top">
      <a class="arc__x" href="#/${unica ? `salida?ver=${unica.id}` : 'semana'}" aria-label="Cerrar">${ico('cruz')}</a>
      <span class="arc__marca">COMPARTIR</span><span class="arc__creditos"></span>
    </header>
    <h1 tabindex="-1">Mis kilómetros</h1>
    ${lista.length ? `
      <div class="arc__modos" role="group" aria-label="Qué compartir" style="grid-template-columns:repeat(${opciones.length},1fr)">
        ${opciones.map(([v, n]) => `<button data-que="${v}" aria-pressed="${v === que}">${n}</button>`).join('')}</div>
      <label class="compartir__ocultar"><input type="checkbox" data-ocultar checked>
        <span>Esconder dónde empiezo y termino (${RADIO_OCULTO} m a la redonda)</span></label>
      <canvas class="compartir__lienzo" width="${ANCHO}" height="${ALTO}" role="img" aria-label="Vista previa de la imagen"></canvas>
      <p class="compartir__estado" role="status">Armando la imagen…</p>
      <button class="arc__start" data-a="compartir" disabled>${ico('compartir')} COMPARTIR</button>
      <button class="arc__btn" data-a="guardar" disabled>${ico('guardar')} GUARDAR IMAGEN</button>
      <p class="arc__nota">La imagen muestra las calles por donde anduviste. Mirala antes de mandarla.</p>`
      : '<p class="arc__panel">Todavía no tenés salidas con GPS. Hacé una en el <a href="#/salida">modo arcade</a> y volvé.</p>'}`;
  c.querySelector('h1').focus({ preventScroll: true });
  if (!lista.length) return;

  const lienzo = c.querySelector('canvas');
  const estado = c.querySelector('.compartir__estado');
  const botones = c.querySelectorAll('[data-a]');

  async function armar() {
    const mio = ++turno;
    archivo = null;
    botones.forEach(b => { b.disabled = true; });
    estado.textContent = 'Armando la imagen…';
    const sel = elegir(lista, que);
    const t = totales(sel.salidas);
    const ocultos = ocultar ? extremos(sel.salidas) : [];
    const tramos = tramosVisibles(sel.salidas.map(s => s.ruta ?? []), ocultos);
    const celdas = celdasVisibles(sel.salidas, ocultos);
    const borrador = document.createElement('canvas');
    borrador.width = ANCHO; borrador.height = ALTO;
    const r = await dibujar(borrador, { titulo: sel.titulo, t, tramos, celdas });
    if (mio !== turno || !c.isConnected) return;
    lienzo.getContext('2d').drawImage(borrador, 0, 0);
    const blob = await new Promise(ok => borrador.toBlob(ok, 'image/png'));
    if (mio !== turno || !c.isConnected) return;
    if (!blob) { estado.textContent = 'No pude armar la imagen en este teléfono.'; return; }
    archivo = new File([blob], 'nathor-fit.png', { type: 'image/png' });
    botones.forEach(b => { b.disabled = false; });
    estado.textContent = !sel.salidas.length ? 'No hay salidas en este período.'
      : !tramos.length ? 'El recorrido quedó todo dentro de la zona escondida: sacá la tilde para mostrarlo.'
        : !r.mapa ? 'Sin conexión no cargan las calles: probá de nuevo con internet.' : 'Lista para compartir.';
  }

  function descargar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(archivo); a.download = archivo.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    estado.textContent = 'Imagen guardada en tus descargas.';
  }

  c.addEventListener('change', e => { if (e.target.matches('[data-ocultar]')) { ocultar = e.target.checked; armar(); } });
  c.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.que) {
      que = b.dataset.que;
      c.querySelectorAll('[data-que]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      return armar();
    }
    if (!archivo) return;
    if (b.dataset.a === 'guardar') return descargar();
    if (b.dataset.a === 'compartir') {
      if (!navigator.canShare?.({ files: [archivo] })) return descargar();
      try { await navigator.share({ files: [archivo], title: 'Mis kilómetros en Nathor Fit' }); }
      catch (err) { if (err.name !== 'AbortError') descargar(); }
    }
  });
  armar();
}
