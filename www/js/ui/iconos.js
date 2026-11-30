// Íconos propios dibujados en SVG (trazo grueso, como historieta), en lugar de emojis:
// se ven iguales en todos los teléfonos y toman el color del texto. Son decorativos (aria-hidden).

const T = {
  play: '<path class="r" d="M7 4.5 20 12 7 19.5Z"/>',
  pausa: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  fin: '<rect class="r" x="6" y="6" width="12" height="12" rx="2"/>',
  luna: '<path class="r" d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
  sonido: '<path class="r" d="M4 9h4l5-4.5v15L8 15H4Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  mudo: '<path class="r" d="M4 9h4l5-4.5v15L8 15H4Z"/><path d="m16.5 9.5 5 5m0-5-5 5"/>',
  voz: '<path d="M5 5h14v10H11l-4.5 4v-4H5Z"/><path d="M9 10h.01M12 10h.01M15 10h.01" stroke-width="3"/>',
  bandera: '<path d="M6 21V4"/><path class="r" d="M6 4h12l-3 4 3 4H6Z"/>',
  candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  trofeo: '<path class="r" d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M7 6H4a4 4 0 0 0 4 5M17 6h3a4 4 0 0 1-4 5M12 14v4M8 20h8"/>',
  estrella: '<path class="r" d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1-4.5-4.3 6.1-.8Z"/>',
  moneda: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v9"/>',
  fantasma: '<path d="M5 21V11a7 7 0 0 1 14 0v10l-2.3-2-2.3 2-2.4-2-2.4 2-2.3-2Z"/><path d="M9.5 11h.01M14.5 11h.01" stroke-width="3.2"/>',
  casa: '<path d="M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5h4v5"/>',
  guardar: '<path d="M5 4h11l3 3v13H5ZM8 4v5h7V4M8 20v-6h8v6"/>',
  buscar: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  control: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M18 13.5h.01" stroke-width="2.6"/>',
  pelota: '<circle cx="12" cy="12" r="9"/><path d="m12 8 3.8 2.8-1.5 4.4H9.7l-1.5-4.4ZM12 8V3M15.8 10.8l4.8-1.6M14.3 15.2l3 4M9.7 15.2l-3 4M8.2 10.8 3.4 9.2"/>',
  reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2.5h6"/>',
  corredor: '<circle class="r" cx="15" cy="4.5" r="2.2"/><path d="m13 8-4 5 4 3-2 5M13 8l3 4h4M13 8l-5 1-2 3M9 13l-5 4"/>',
  caminar: '<circle class="r" cx="13" cy="4.5" r="2.2"/><path d="m12 8-1 6 3 3 1 4M11 14l-3 7M12 8l3 3 3 1M12 8l-4 2v3"/>',
  bici: '<circle cx="5.5" cy="16" r="4"/><circle cx="18.5" cy="16" r="4"/><path d="M5.5 16 9 9h7l2.5 7M9 9l3.5 7 3.5-7M7 7h3M15 6h2l1 3"/>',
  compartir: '<circle cx="6" cy="12" r="2.8"/><circle cx="17.5" cy="5.5" r="2.8"/><circle cx="17.5" cy="18.5" r="2.8"/><path d="m8.5 10.6 6.5-3.7M8.5 13.4l6.5 3.7"/>',
  corazon: '<path class="r" d="M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 20.500 9c0 6-8.5 11-8.5 11Z"/>',
  calendario: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7" stroke-width="3.500"/>',
  rayo: '<path class="r" d="M13 2 5 13.500h6L10 22l9-12.500h-6Z"/>',
  senal: '<path d="M12 20h.01M8.5 16a5 5 0 0 1 7 0M5 12.500a10 10 0 0 1 14 0M2 9a15 15 0 0 1 20 0"/>',
  arbol: '<path class="r" d="M12 2.500a5.500 5.500 0 0 1 4.800 8.200A4.5 4.5 0 0 1 14 18h-4a4.5 4.5 0 0 1-2.800-7.300A5.500 5.500 0 0 1 12 2.500Z"/><path d="M12 12v10"/>',
  libro: '<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14"/>',
  monumento: '<path d="M3 9 12 3l9 6ZM5 21h14M3 21h18M7 12v6M12 12v6M17 12v6"/>',
  tren: '<rect x="5" y="3" width="14" height="14" rx="4"/><path d="M5 10h14M9 14h.01M15 14h.01M8 21l2-4M16 21l-2-4" />',
  cruz: '<path d="m6 6 12 12M18 6 6 18" stroke-width="3"/>',
  flecha: '<path d="m9 5 7 7-7 7" stroke-width="3"/>',
  mas: '<path d="M12 5v14M5 12h14" stroke-width="3"/>',
  chispa: '<path class="r" d="M12 2.500 14 10l7.500 2-7.500 2-2 7.500-2-7.500-7.500-2 7.500-2Z"/>',
};

export const ico = (nombre, clase = '') =>
  `<svg class="i ${clase}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${T[nombre] ?? T.estrella}</svg>`;

/** Ícono de cada tipo de lugar del pueblo. */
export const ICONO_LUGAR = { plaza: 'arbol', deporte: 'pelota', estudio: 'libro', cultura: 'monumento', estacion: 'tren' };
/** Ícono de cada modo del arcade. */
export const ICONO_MODO = { caminar: 'caminar', correr: 'corredor', bici: 'bici' };
