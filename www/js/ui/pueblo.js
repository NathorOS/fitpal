// Mi pueblo: el mapa con las cuadras que ya son tuyas y los lugares que vas desbloqueando.
import { crearMapa, aPixel, aLatLon, zoomQueEntra } from '../mapa.js';
import { salidas, distancia } from '../salida.js';
import {
  territorio, limitesDe, nivelDe, rango, estadoLugares, lugaresGuardados, buscarLugares, tipoLugar, esFotoWiki,
  lugarPropio, agregarLugarPropio, borrarLugar, TIPOS_LUGAR,
} from '../pueblo.js';
import { confeti } from './festejo.js';
import { sincronizarMisiones, POR_PREMIO, misionesGanadas, premiosPueblo, PREMIOS_PUEBLO } from '../misiones.js';
import { ico, ICONO_LUGAR } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString('es-AR');
const NIVEL = ['', 'Tuyo', 'Conocido', 'Dominado'];
const A_LA_VISTA = 12;
const DESTACADOS_A_LA_VISTA = 6;
const lejos = m => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km`);

export async function montar(contenedor) {
  const c = document.createElement('div');
  c.className = 'arc pueblo';
  contenedor.replaceChildren(c);
  const lista = await salidas();
  const tierra = territorio(lista);
  const celdas = [...tierra].map(([k, v]) => ({ ...limitesDe(k), nivel: nivelDe(v) }));
  let lugares = await lugaresGuardados();
  let mapa = null, centro = null, zoom = 16, aviso = '', buscando = false, verTodos = false, verDestacados = false;
  let agregando = false, avisoPropio = '';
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
        <span>Próximo premio: <b>${proximo.nombre}</b><br>${POR_PREMIO - (ganadas % POR_PREMIO) === 1 ? 'Falta 1 misión o destacado' : `Faltan ${POR_PREMIO} misiones o destacados`}</span></p>` : '<p class="arc__neon">¡Ya ganaste todo lo del pueblo para tu cuarto!</p>'}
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

  const botonBuscar = texto => `<button class="arc__btn arc__btn--oro" data-a="buscar" ${buscando ? 'disabled' : ''}>${buscando ? 'BUSCANDO…' : `${ico('buscar')} ${texto}`}</button>`;
  const PRIVACIDAD = `<p class="arc__nota">Al buscar, tu zona aproximada (a unos 100 m) se manda a Wikipedia y a Photon (un buscador sobre OpenStreetMap).
    Tus recorridos no se envían. No hace falta entrar a ningún lado: pasar por la vereda alcanza.</p>`;

  /** Un destacado es un premio: su foto se ve en color cuando pasás por ahí. */
  function destacado(l) {
    const desde = base();
    const [lat, lon] = centroDe(l);
    const foto = esFotoWiki(l.foto) ? l.foto : null;
    return `<li class="destacado${l.nivel ? ' destacado--mio' : ''}">
      <button data-ver="${esc(l.id)}">
        <span class="destacado__foto">${foto ? `<img src="${esc(foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ico(ICONO_LUGAR[l.tipo] ?? 'bandera')}
          <span class="destacado__sello">${ico(l.nivel ? 'trofeo' : 'candado')}</span></span>
        <b>${esc(l.nombre)}</b>
        <small>${l.nivel ? '¡Premio ganado!' : `${desde ? `A ${lejos(distancia(desde, { lat, lon }))} · ` : ''}Pasá para ganarlo`}</small>
      </button>
      ${foto && l.archivo ? `<a class="destacado__credito" href="https://es.wikipedia.org/wiki/Archivo:${encodeURIComponent(l.archivo)}" target="_blank" rel="noopener" aria-label="Autor y licencia de la foto de ${esc(l.nombre)}">Autor de la foto</a>` : ''}
    </li>`;
  }

  function htmlDestacados(estados) {
    const todos = estados.filter(l => l.destacado);
    if (!todos.length) return '';
    const ganados = todos.filter(l => l.nivel);
    const faltan = todos.filter(l => !l.nivel).sort((a, b) => Boolean(b.foto) - Boolean(a.foto));
    const visibles = [...ganados, ...(verDestacados ? faltan : faltan.slice(0, DESTACADOS_A_LA_VISTA))];
    return `<section class="arc__panel pila-chica" aria-labelledby="t-dest">
      <h2 id="t-dest">PREMIOS: LUGARES DESTACADOS · ${ganados.length}/${todos.length}</h2>
      <ul class="destacados">${visibles.map(destacado).join('')}</ul>
      ${!verDestacados && faltan.length > DESTACADOS_A_LA_VISTA ? `<button class="arc__btn" data-a="destacados">VER LOS ${todos.length} PREMIOS</button>` : ''}
      <p class="arc__nota">Fotos y datos de Wikipedia / Wikimedia Commons.</p>
    </section>`;
  }

  const htmlAgregar = () => `<details class="agregar"${agregando ? ' open' : ''}>
    <summary class="arc__btn">${ico('mas')} AGREGAR UN LUGAR DONDE ESTOY</summary>
    <div class="pila-chica">
      <label>Nombre del lugar<input id="propio-nombre" type="text" maxlength="40" autocomplete="off" placeholder="Por ejemplo: la plaza del centro"></label>
      <label>Qué es<select id="propio-tipo">${TIPOS_LUGAR.map(t => `<option value="${t.id}">${t.nombre}</option>`).join('')}</select></label>
      <button class="arc__btn arc__btn--oro" data-a="agregar">${ico('guardar')} GUARDAR ESTE LUGAR</button>
      <p class="pueblo__aviso" role="status">${esc(avisoPropio)}</p>
    </div></details>`;

  function pintar() {
    mapa?.destruir(); mapa = null;
    const estados = estadoLugares(lugares, lista);
    const abiertos = estados.filter(l => l.nivel > 0).length;
    const comunes = estados.filter(l => !l.destacado);
    const tuyos = comunes.filter(l => l.nivel > 0).sort((a, b) => b.visitas - a.visitas);
    const faltan = comunes.filter(l => !l.nivel);           // ya vienen ordenados del más cercano al más lejano
    const r = rango(tierra.size);
    const hayMapa = celdas.length || lugares.length;
    const fila = l => `<li class="pueblo__lugar${l.nivel ? ' pueblo__lugar--tuyo' : ''}${l.mio ? ' pueblo__lugar--propio' : ''}">
      <button data-ver="${esc(l.id)}">
        <span class="pueblo__marca" aria-hidden="true">${ico(l.nivel ? 'bandera' : 'candado')}</span>
        <span><b>${esc(l.nombre)}</b><small>${esc(tipoLugar(l.tipo))}${l.nivel ? ` · ${NIVEL[l.nivel]} (${l.visitas} ${l.visitas === 1 ? 'visita' : 'visitas'})` : ' · pasá cerca para desbloquearlo'}</small></span>
      </button>${l.mio ? `<button class="pueblo__sacar" data-sacar="${esc(l.id)}" aria-label="Borrar ${esc(l.nombre)}">${ico('cruz')}</button>` : ''}</li>`;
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
          <div><dt>LUGARES</dt><dd>${abiertos}${lugares.length ? `/${lugares.length}` : ''}</dd></div>
          <div><dt>DOMINADAS</dt><dd>${num(celdas.filter(k => k.nivel === 3).length)}</dd></div>
        </dl>
      </section>
      <p class="pueblo__aviso" id="aviso-pueblo" role="status">${esc(aviso)}</p>
      ${!lugares.some(l => !l.mio) ? `<section class="arc__panel arc__panel--alerta pila-chica" aria-labelledby="t-buscar">
        <h2 id="t-buscar">TODAVÍA NO HAY LUGARES</h2>
        <p>Buscá los destacados de tu pueblo para ganarlos como premios.</p>
        ${botonBuscar('BUSCAR LOS LUGARES DE MI PUEBLO')}
        ${PRIVACIDAD}
      </section>` : ''}
      ${htmlDestacados(estados)}
      ${htmlMisiones()}
      ${hayMapa ? `<div class="pueblo__caja">
        <div class="pueblo__mapa" id="mapa-pueblo"></div>
        <div class="pueblo__zoom"><button data-zoom="1" aria-label="Acercar el mapa">+</button><button data-zoom="-1" aria-label="Alejar el mapa">−</button></div>
      </div>
      <ul class="pueblo__leyenda" aria-label="Colores del mapa">
        <li><i class="n1"></i>Tuya</li><li><i class="n2"></i>Conocida (3 salidas)</li><li><i class="n3"></i>Dominada (7)</li></ul>`
        : '<p class="arc__panel">Tu pueblo está vacío. Hacé una salida en el modo arcade y cada cuadra que pises queda pintada acá.</p>'}
      <section class="arc__panel pila-chica" aria-labelledby="t-lug">
        <h2 id="t-lug">OTROS LUGARES DEL PUEBLO</h2>
        ${tuyos.length ? `<ul class="pueblo__lista">${tuyos.map(fila).join('')}</ul>` : ''}
        ${faltan.length ? `<h2>POR DESBLOQUEAR</h2><ul class="pueblo__lista">${faltan.slice(0, verTodos ? faltan.length : A_LA_VISTA).map(fila).join('')}</ul>
          ${faltan.length > A_LA_VISTA && !verTodos ? `<button class="arc__btn" data-a="todos">VER LOS ${faltan.length}</button>` : ''}` : ''}
        ${htmlAgregar()}
        ${lugares.some(l => !l.mio) ? `${botonBuscar('BUSCAR DE NUEVO O EN OTRA ZONA')}${PRIVACIDAD}` : ''}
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
      let donde = lugares.some(l => !l.mio) ? null : base();
      if (!donde) donde = await ubicacion().catch(() => base());
      if (!donde) { aviso = 'No pude saber dónde estás. Activá la ubicación o hacé primero una salida.'; return; }
      const r = await buscarLugares(donde.lat, donde.lon);
      lugares = r.todos;
      semana = await sincronizarMisiones();
      centro = null;
      aviso = r.nuevos ? `Encontré ${r.nuevos} lugares cerca${r.destacados ? `, ${r.destacados} ${r.destacados === 1 ? 'destacado' : 'destacados'}` : ''}.`
        : 'No encontré lugares cerca de ahí. Podés agregar los tuyos más abajo.';
      if (r.falto) aviso += ' Un servicio no contestó: probá de nuevo más tarde para sumar más.';
    } catch (err) {
      console.warn('Buscar lugares', err);
      aviso = 'No pude traer los lugares. Revisá la conexión y probá de nuevo en un rato.';
    } finally {
      buscando = false;
      if (c.isConnected) {
        pintar();
        c.querySelector('#aviso-pueblo').scrollIntoView({ block: 'center' });   // el resultado queda a la vista
        if (c.querySelector('.destacado--mio, .pueblo__lugar--tuyo')) confeti(c.querySelector('.pueblo__rango'), { cantidad: 22 });
      }
    }
  }

  /** Guarda un lugar propio en la posición actual. */
  async function agregar() {
    const nombre = c.querySelector('#propio-nombre').value.trim();
    const tipo = c.querySelector('#propio-tipo').value;
    const decirlo = t => { c.querySelector('.agregar .pueblo__aviso').textContent = t; };
    if (!nombre) { decirlo('Ponele un nombre al lugar.'); return c.querySelector('#propio-nombre').focus(); }
    decirlo('Buscando dónde estás…');
    const donde = await ubicacion().catch(() => null);
    if (!donde) return decirlo('No pude saber dónde estás. Activá la ubicación y probá de nuevo.');
    const lugar = lugarPropio(nombre, tipo, donde.lat, donde.lon);
    lugares = await agregarLugarPropio(lugar);
    agregando = false; centro = null;
    avisoPropio = '';
    aviso = `Guardé "${lugar.nombre}". Se desbloquea cuando pases en una salida.`;
    pintar();
    c.querySelector('#aviso-pueblo').scrollIntoView({ block: 'center' });
  }

  c.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.a === 'buscar') return buscar();
    if (b.dataset.a === 'agregar') { agregando = true; return agregar(); }
    if (b.dataset.a === 'destacados') { verDestacados = true; return pintar(); }
    if (b.dataset.sacar) {
      if (!confirm('¿Borrar este lugar?')) return;
      lugares = await borrarLugar(b.dataset.sacar);
      aviso = '';
      return pintar();
    }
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
