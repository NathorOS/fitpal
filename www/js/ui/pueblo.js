// Mi pueblo: el mapa con las cuadras que ya son tuyas y los lugares que vas desbloqueando.
import { crearMapa, aPixel, aLatLon, zoomQueEntra } from '../mapa.js';
import { salidas } from '../salida.js';
import { territorio, limitesDe, nivelDe, rango, estadoLugares, lugaresGuardados, buscarLugares, tipoLugar } from '../pueblo.js';
import { confeti } from './festejo.js';
import { sincronizarMisiones, POR_PREMIO, misionesGanadas, premiosPueblo, PREMIOS_PUEBLO } from '../misiones.js';
import { ico } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString('es-AR');
const NIVEL = ['', 'Tuyo', 'Conocido', 'Dominado'];
const A_LA_VISTA = 12;

export async function montar(contenedor) {
  const c = document.createElement('div');
  c.className = 'arc pueblo';
  contenedor.replaceChildren(c);
  const lista = await salidas();
  const tierra = territorio(lista);
  const celdas = [...tierra].map(([k, v]) => ({ ...limitesDe(k), nivel: nivelDe(v) }));
  let lugares = await lugaresGuardados();
  let mapa = null, centro = null, zoom = 16, aviso = '', buscando = false, verTodos = false;
  let semana = await sincronizarMisiones();

  function htmlMisiones() {
    const ganadas = misionesGanadas(semana.logros);
    const proximo = PREMIOS_PUEBLO[premiosPueblo(semana.logros).length];
    return `<section class="arc__panel pila-chica" aria-labelledby="t-mis">
      <h2 id="t-mis">MISIONES DE LA SEMANA</h2>
      <ul class="objetivos">${semana.misiones.map(m => `<li class="${m.hecha ? 'hecho' : ''}">
        <span class="objetivos__marca">${ico(m.hecha ? 'check' : m.icono)}</span>
        <span>${m.titulo}${m.ayuda ? `<small>${m.ayuda}</small>` : ''}</span>
        <b>${m.valor}/${m.meta}<span class="visualmente-oculto">${m.hecha ? ' cumplida' : ''}</span></b></li>`).join('')}</ul>
      ${proximo ? `<p class="arc__premio"><img src="img/tienda/${proximo.id}.webp" alt="" width="56" height="56">
        <span>Próximo premio: <b>${proximo.nombre}</b><br>Faltan ${POR_PREMIO - (ganadas % POR_PREMIO)} misiones</span></p>` : '<p class="arc__neon">¡Ya ganaste todo lo del pueblo para tu cuarto!</p>'}
      <div class="arc__fila"><a class="arc__btn" href="#/album?ver=lugares">${ico('estrella')} VER MI ÁLBUM</a>
        <a class="arc__btn" href="#/compartir?que=todo">${ico('compartir')} COMPARTIR</a></div>
    </section>`;
  }

  const centroDe = l => [(l.minlat + l.maxlat) / 2, (l.minlon + l.maxlon) / 2];
  const ultima = lista.find(s => s.ruta?.length);
  /** De dónde salió tu última partida (para buscar los lugares sin pedir la ubicación de nuevo). */
  const base = () => (ultima ? { lat: ultima.ruta[0][0], lon: ultima.ruta[0][1] } : null);

  /** Primera vista: encuadra tus cuadras; sin cuadras, el primer lugar encontrado. */
  function encuadrar(ancho, alto) {
    const puntos = celdas.flatMap(k => [[k.minlat, k.minlon], [k.maxlat, k.maxlon]]);
    if (!puntos.length && lugares.length) puntos.push(centroDe(lugares[0]));
    if (!puntos.length) return false;
    zoom = Math.max(12, Math.min(17, zoomQueEntra(puntos, ancho, alto, { min: 12, max: 17, margen: 28 })));
    const lats = puntos.map(p => p[0]), lons = puntos.map(p => p[1]);
    centro = [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lons) + Math.max(...lons)) / 2];
    return true;
  }

  function dibujar(estados) {
    if (!mapa || !centro) return;
    mapa.mostrar({ centro, zoom, celdas, yo: false, lugares: estados.map(l => ({ punto: centroDe(l), abierto: l.nivel > 0 })) });
  }

  function pintar() {
    mapa?.destruir(); mapa = null;
    const estados = estadoLugares(lugares, lista);
    const tuyos = estados.filter(l => l.nivel > 0).sort((a, b) => b.visitas - a.visitas);
    const faltan = estados.filter(l => !l.nivel);           // ya vienen ordenados del más cercano al más lejano
    const r = rango(tierra.size);
    const hayMapa = celdas.length || lugares.length;
    const fila = l => `<li class="pueblo__lugar${l.nivel ? ' pueblo__lugar--tuyo' : ''}">
      <button data-ver="${esc(l.id)}">
        <span class="pueblo__marca" aria-hidden="true">${ico(l.nivel ? 'bandera' : 'candado')}</span>
        <span><b>${esc(l.nombre)}</b><small>${esc(tipoLugar(l.tipo))}${l.nivel ? ` · ${NIVEL[l.nivel]} (${l.visitas} ${l.visitas === 1 ? 'visita' : 'visitas'})` : ' · pasá cerca para desbloquearlo'}</small></span>
      </button></li>`;
    c.innerHTML = `
      <header class="arc__top">
        <a class="arc__x" href="#/salida" aria-label="Volver al arcade">${ico('cruz')}</a>
        <span class="arc__marca">MI PUEBLO</span>
        <span class="arc__creditos">${ico('casa')}</span>
      </header>
      <section class="arc__panel pueblo__rango" aria-labelledby="t-rango">
        <h1 id="t-rango" tabindex="-1">${esc(r.nombre)}</h1>
        <div class="arc__pista arc__pista--neon" aria-hidden="true"><i style="width:${Math.round(r.avance * 100)}%"></i></div>
        <p>${r.siguiente ? `Te faltan <b>${num(r.siguiente.faltan)}</b> ${r.siguiente.faltan === 1 ? 'cuadra' : 'cuadras'} para ser <b>${esc(r.siguiente.nombre)}</b>.` : '¡Llegaste al rango más alto!'}</p>
        <dl class="arc__records">
          <div><dt>CUADRAS</dt><dd>${num(tierra.size)}</dd></div>
          <div><dt>LUGARES</dt><dd>${tuyos.length}${lugares.length ? `/${lugares.length}` : ''}</dd></div>
          <div><dt>DOMINADAS</dt><dd>${num(celdas.filter(k => k.nivel === 3).length)}</dd></div>
        </dl>
      </section>
      ${htmlMisiones()}
      ${hayMapa ? `<div class="pueblo__caja">
        <div class="pueblo__mapa" id="mapa-pueblo"></div>
        <div class="pueblo__zoom"><button data-zoom="1" aria-label="Acercar el mapa">+</button><button data-zoom="-1" aria-label="Alejar el mapa">−</button></div>
      </div>
      <ul class="pueblo__leyenda" aria-label="Colores del mapa">
        <li><i class="n1"></i>Tuya</li><li><i class="n2"></i>Conocida (3 salidas)</li><li><i class="n3"></i>Dominada (7)</li></ul>`
        : '<p class="arc__panel">Tu pueblo está vacío. Hacé una salida en el modo arcade y cada cuadra que pises queda pintada acá.</p>'}
      <section class="arc__panel pila-chica" aria-labelledby="t-lug">
        <h2 id="t-lug">LUGARES DEL PUEBLO</h2>
        ${tuyos.length ? `<ul class="pueblo__lista">${tuyos.map(fila).join('')}</ul>` : ''}
        ${faltan.length ? `<h2>POR DESBLOQUEAR</h2><ul class="pueblo__lista">${faltan.slice(0, verTodos ? faltan.length : A_LA_VISTA).map(fila).join('')}</ul>
          ${faltan.length > A_LA_VISTA && !verTodos ? `<button class="arc__btn" data-a="todos">VER LOS ${faltan.length}</button>` : ''}` : ''}
        <button class="arc__btn arc__btn--oro" data-a="buscar" ${buscando ? 'disabled' : ''}>${buscando ? 'BUSCANDO…' : lugares.length ? `${ico('buscar')} BUSCAR LUGARES EN OTRA ZONA` : `${ico('buscar')} BUSCAR LOS LUGARES DE MI PUEBLO`}</button>
        <p class="pueblo__aviso" role="status">${esc(aviso)}</p>
        <p class="arc__nota">Al buscar, tu zona aproximada (a unos 100 m) se manda a un servidor público de OpenStreetMap. Tus recorridos no se envían.
          No hace falta entrar a ningún lado: pasar por la vereda alcanza.</p>
      </section>`;
    if (!hayMapa) return;
    const el = c.querySelector('#mapa-pueblo');
    mapa = crearMapa(el);
    if (!centro) encuadrar(el.clientWidth || 340, el.clientHeight || 320);
    dibujar(estados);
    arrastrar(el, estados);
  }

  /** Arrastrar con el dedo para mover el mapa. */
  function arrastrar(el, estados) {
    let desde = null;
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('a')) return;
      desde = { x: e.clientX, y: e.clientY, px: aPixel(centro[0], centro[1], zoom) };
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (!desde) return;
      centro = aLatLon(desde.px[0] - (e.clientX - desde.x), desde.px[1] - (e.clientY - desde.y), zoom);
      dibujar(estados);
    });
    const soltar = () => { desde = null; };
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', soltar);
  }

  const ubicacion = () => new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error('sin GPS'));
    navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), no, { timeout: 15000, maximumAge: 60000 });
  });

  async function buscar() {
    buscando = true; aviso = ''; pintar();
    try {
      // "En otra zona" usa dónde estás ahora; la primera vez alcanza con tu última salida
      let donde = lugares.length ? null : base();
      if (!donde) donde = await ubicacion().catch(() => base());
      if (!donde) { aviso = 'No pude saber dónde estás. Activá la ubicación o hacé primero una salida.'; return; }
      const r = await buscarLugares(donde.lat, donde.lon);
      lugares = r.todos;
      semana = await sincronizarMisiones();
      centro = null;
      aviso = r.nuevos ? `Encontré ${r.nuevos} lugares cerca.` : 'No encontré lugares con nombre cerca de ahí.';
    } catch (err) {
      console.warn('Buscar lugares', err);
      aviso = 'No pude traer los lugares. Revisá la conexión y probá de nuevo en un rato.';
    } finally {
      buscando = false;
      if (c.isConnected) {
        pintar();
        const tuyos = c.querySelector('.pueblo__lugar--tuyo');
        if (tuyos) confeti(c.querySelector('.pueblo__rango'), { cantidad: 22 });
      }
    }
  }

  c.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.a === 'buscar') return buscar();
    if (b.dataset.a === 'todos') { verTodos = true; return pintar(); }
    if (b.dataset.zoom) {
      zoom = Math.max(12, Math.min(18, zoom + Number(b.dataset.zoom)));
      return dibujar(estadoLugares(lugares, lista));
    }
    if (b.dataset.ver) {
      const l = lugares.find(x => x.id === b.dataset.ver);
      if (!l) return;
      centro = centroDe(l); zoom = 17;
      dibujar(estadoLugares(lugares, lista));
      c.querySelector('.pueblo__caja')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  });

  pintar();
  c.querySelector('h1').focus({ preventScroll: true });
  if (semana.nuevas.length) setTimeout(() => confeti(c.querySelector('.objetivos li.hecho'), { cantidad: 24 }), 300);
}
