// "Más": lo secundario, para que la barra de abajo quede con Inicio, Entrenador y Progreso.
import { obtener } from '../db.js';
import { ico } from './iconos.js';
import { esApp } from '../nativo.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const img = n => `<img src="img/iconos/${n}.webp" alt="" width="40" height="40">`;
const svg = (n, color) => `<span class="mas__svg mas__svg--${color}">${ico(n)}</span>`;

const GRUPOS = [
  ['Lo tuyo', [
    { href: '#/perfil', icono: img('perfil'), nombre: 'Perfil', dato: 'Tu cuenta, ajustes y copia' },
    { href: '#/datos', icono: img('editar'), nombre: 'Mis datos y meta', dato: 'Peso meta, ritmo, actividad' },
    { href: '#/avisos', icono: svg('alerta', 'amarillo'), nombre: 'Avisos', dato: 'Agua, comidas, pesarte, cerrar el día', soloApp: true },
    { href: '#/avisos', icono: svg('celular', 'verde'), nombre: 'App de Android', dato: 'Avisos, GPS bloqueado, voz y widget', soloWeb: true },
  ]],
  ['Motivación', [
    { href: '#/cierre?volver=mas', icono: svg('calendario', 'amarillo'), nombre: 'Mis días sellados', dato: 'Cerrar el día y tu calendario' },
    { href: '#/medidas', icono: svg('camara', 'violeta'), nombre: 'Medidas y fotos', dato: 'Cintura, cadera y antes/después' },
    { href: '#/porque', icono: svg('corazon', 'rojo'), nombre: 'Mi porqué', dato: 'Por qué empezaste' },
    { href: '#/antojo', icono: svg('reloj', 'verde'), nombre: 'Tengo antojo', dato: '10 minutos y opciones que entran' },
  ]],
  ['Juego', [
    { href: '#/retos', icono: img('retos'), nombre: 'Retos', dato: 'Logros y desafíos' },
    { href: '#/album', icono: svg('estrella', 'amarillo'), nombre: 'Álbum', dato: 'Tus figuritas' },
    { href: '#/pueblo', icono: svg('casa', 'verde'), nombre: 'Mi pueblo', dato: 'Lugares que ganaste' },
  ]],
  ['Salud', [
    { href: '#/salud', icono: svg('corazon', 'rojo'), nombre: 'Chequeo', dato: 'Sueño y cansancio' },
    { href: '#/semana', icono: svg('calendario', 'violeta'), nombre: 'Mi semana', dato: 'Resumen con estrellas' },
    { href: '#/plan', icono: svg('corredor', 'verde'), nombre: 'Mi plan', dato: 'Correr, caminar, bici' },
  ]],
];

export async function montar(c) {
  const perfil = await obtener('perfil', 'main');
  c.innerHTML = `
    <div class="pila mas">
      <header class="prog__top"><h1 tabindex="-1">Más</h1></header>
      ${GRUPOS.map(([titulo, items], g) => `
        <section aria-labelledby="mas-${g}">
          <h2 class="mas__grupo" id="mas-${g}">${esc(titulo)}</h2>
          <ul class="mas__lista">
            ${items.filter(i => (i.soloApp ? esApp() : i.soloWeb ? !esApp() : true)).map(i => `<li><a class="mas__item" href="${i.href}">
              <span class="mas__ico">${i.icono}</span>
              <span class="mas__txt"><b>${esc(i.href === '#/perfil' && perfil?.nombre ? perfil.nombre : i.nombre)}</b><small>${esc(i.dato)}</small></span>
              <span class="mas__flecha">${ico('flecha')}</span>
            </a></li>`).join('')}
          </ul>
        </section>`).join('')}
      <p class="ayuda" style="padding:0 8px"><a class="enlace" href="#/creditos">Créditos de fotos y mapas</a></p>
    </div>`;
}
