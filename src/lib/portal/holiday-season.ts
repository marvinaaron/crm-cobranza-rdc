/**
 * Temporada navideña del portal: 1 dic → 6 ene (inclusive).
 */
export function isHolidaySeason(hoy = new Date()): boolean {
  const m = hoy.getMonth(); // 0-index
  const d = hoy.getDate();
  if (m === 11) return d >= 1; // diciembre
  if (m === 0) return d <= 6; // enero
  return false;
}
