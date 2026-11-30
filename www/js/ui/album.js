// Álbum de figuritas: logros, lugares del pueblo y cosas del cuarto. Las que faltan se ven apagadas.
import { todos } from '../db.js';
import { LOGROS } from './logro.js';
import { salidas } from '../salida.js';
import { estadoLugares, lugaresGuardados, tipoLugar, esFotoWiki } from '../pueblo.js';
import { premiosPueblo, PREMIOS_PUEBLO, misionesGanadas, POR_PREMIO } from '../misiones.js';
import { premiosGanados, PREMIOS } from '../personaje-estado.js';
import { ico, ICONO_LUGAR } from './iconos.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function montar(contenedor, params = new URLSearchParams()) {
  const c = document.createElement('div');
  c.className = 'arc album';
  contenedor.replaceChildren(c);
  const [logros, lista, lugares] = await Promise.all([todos('logros'), salidas(), lugaresGuardados()]);
  const ganados = new Set(logros.map(l => l.id));
  const medallas = Object.entries(LOGROS).filter(([id]) => id !== 'cofre')
    .map(([id, [nombre]]) => ({ nombre, tiene: ganados.has(id), img: `img/insignias/${id}.webp` }));
  const sitios = estadoLugares(lugares, lista).sort((a, b) => b.visitas - a.visitas || Boolean(b.destacado) - Boolean(a.destacado));
  const delCuarto = new Set([...premiosGanados(logros), ...premiosPueblo(logros)].map(p => p.id));
  const cosas = [...PREMIOS.map(p => ({ ...p, carpeta: 'escena', nombre: p.id.replace('premio-', '').replace('-', ' ') })), ...PREMIOS_PUEBLO]
    .map(p => ({ nombre: p.nombre.charAt(0).toUpperCase() + p.nombre.slice(1), tiene: delCuarto.has(p.id), img: `img/${p.carpeta}/${p.id}.webp` }));

  const PESTAÑAS = [
    ['logros', 'Logros', medallas.filter(x => x.tiene).length, medallas.length],
    ['lugares', 'Lugares', sitios.filter(x => x.nivel).length, sitios.length],
    ['cuarto', 'Cuarto', cosas.filter(x => x.tiene).length, cosas.length],
  ];
  let pestaña = PESTAÑAS.some(p => p[0] === params.get('ver')) ? params.get('ver') : 'logros';

  const figurita = x => `<li class="figurita-a${x.tiene ? ' figurita-a--mia' : ''}">
    <span class="figurita-a__marco"><img src="${x.img}" alt="" width="72" height="72" loading="lazy"></span>
    <b>${esc(x.nombre)}</b><span class="visualmente-oculto">${x.tiene ? ': la tenés' : ': todavía no'}</span></li>`;
  const sitio = l => `<li class="figurita-a figurita-a--n${l.nivel}${l.nivel ? ' figurita-a--mia' : ''}">
    <span class="figurita-a__marco">${esFotoWiki(l.foto) ? `<img class="figurita-a__foto" src="${esc(l.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ico(l.nivel ? ICONO_LUGAR[l.tipo] ?? 'bandera' : 'candado')}</span>
    <b>${esc(l.nombre)}</b><small>${esc(tipoLugar(l.tipo))}</small><span class="visualmente-oculto">${l.nivel ? ': desbloqueado' : ': bloqueado'}</span></li>`;

  function pintar() {
    const [, nombre, tengo, total] = PESTAÑAS.find(p => p[0] === pestaña);
    const cuerpo = pestaña === 'logros' ? medallas.map(figurita)
      : pestaña === 'cuarto' ? cosas.map(figurita) : sitios.slice(0, 120).map(sitio);
    c.innerHTML = `
      <header class="arc__top">
        <a class="arc__x" href="#/retos" aria-label="Cerrar">${ico('cruz')}</a>
        <span class="arc__marca">ÁLBUM</span><span class="arc__creditos"></span>
      </header>
      <h1 tabindex="-1">Mis figuritas</h1>
      <div class="arc__modos album__tabs" role="group" aria-label="Qué figuritas">
        ${PESTAÑAS.map(([id, n, t, de]) => `<button data-ver="${id}" aria-pressed="${id === pestaña}">${n}<small>${t}/${de}</small></button>`).join('')}
      </div>
      <div class="arc__pista arc__pista--neon" role="progressbar" aria-label="${nombre}" aria-valuemin="0" aria-valuemax="${total || 1}" aria-valuenow="${tengo}"><i style="width:${total ? (tengo / total) * 100 : 0}%"></i></div>
      ${cuerpo.length ? `<ul class="album__grilla">${cuerpo.join('')}</ul>`
        : '<p class="arc__panel">Todavía no hay lugares. Entrá a <a href="#/pueblo">Mi pueblo</a> y tocá buscar.</p>'}
      ${pestaña === 'lugares' && sitios.some(l => l.foto) ? '<p class="arc__nota">Fotos de Wikipedia / Wikimedia Commons. El autor de cada una se ve en Mi pueblo.</p>' : ''}
      ${pestaña === 'cuarto' ? `<p class="arc__nota">Se ganan con hitos, rachas, cofres y cada ${POR_PREMIO} misiones o destacados del pueblo (llevás ${misionesGanadas(logros)}).</p>` : ''}`;
  }
  c.addEventListener('click', e => {
    const b = e.target.closest('[data-ver]');
    if (!b) return;
    pestaña = b.dataset.ver;
    pintar();
    c.querySelector(`[data-ver="${pestaña}"]`).focus({ preventScroll: true });
  });
  pintar();
  c.querySelector('h1').focus({ preventScroll: true });
}
