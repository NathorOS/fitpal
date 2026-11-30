/** Al volver a Hoy, queda abierta la figurita de Movimiento (para ver lo que acabás de guardar). */
export function verMovimiento() {
  try { sessionStorage.setItem('nathorfit-trio', 'act'); } catch { /* nada */ }
}
