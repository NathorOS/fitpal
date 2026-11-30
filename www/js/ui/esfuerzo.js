// "¿Cuánto te costó?" del 1 al 10. Se usa al terminar una salida, un entrenamiento o un partido, y en el chequeo.
import { guardarEsfuerzo, textoEsfuerzo } from '../salud.js';

export function esfuerzoHTML(id, actual = 0, titulo = '¿Cuánto te costó?') {
  return `<div class="esfuerzo" data-esfuerzo="${Number(id)}">
    <p class="esfuerzo__titulo" id="esf-${Number(id)}">${titulo}</p>
    <div class="esfuerzo__escala" role="radiogroup" aria-labelledby="esf-${Number(id)}">
      ${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<button type="button" role="radio" aria-checked="${n === actual}" data-v="${n}" aria-label="${n}: ${textoEsfuerzo(n)}" class="e${Math.ceil(n / 2)}">${n}</button>`).join('')}
    </div>
    <p class="esfuerzo__texto" role="status">${actual ? textoEsfuerzo(actual) : '1 es muy suave · 10 es al límite'}</p>
  </div>`;
}

/** Escucha los toques dentro de `raiz` (una sola vez por raíz). */
export function conectarEsfuerzo(raiz, alGuardar) {
  raiz.addEventListener('click', async e => {
    const b = e.target.closest('.esfuerzo button[data-v]');
    if (!b) return;
    const caja = b.closest('.esfuerzo');
    const v = Number(b.dataset.v);
    caja.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    caja.querySelector('.esfuerzo__texto').textContent = `${textoEsfuerzo(v)} · guardado`;
    await guardarEsfuerzo(caja.dataset.esfuerzo, v);
    alGuardar?.(Number(caja.dataset.esfuerzo), v);
  });
}
