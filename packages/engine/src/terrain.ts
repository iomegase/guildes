// Pente et exposition à partir d'une grille 3×3 d'altitudes (méthode de Horn).

export interface Offset {
  dx: number; // mètres vers l'est
  dy: number; // mètres vers le nord
}

/** Offsets des 9 points (ligne du nord vers le sud, colonne de l'ouest vers l'est). */
export function grid3x3Offsets(cell: number): Offset[] {
  const out: Offset[] = [];
  for (const dy of [cell, 0, -cell]) for (const dx of [-cell, 0, cell]) out.push({ dx, dy });
  return out;
}

/** Convertit des offsets métriques en coordonnées lon/lat autour d'un point. */
export function offsetsToLonLat(lon: number, lat: number, offsets: Offset[]): { lon: number; lat: number }[] {
  const mPerDegLat = 111_320;
  const mPerDegLon = 111_320 * Math.cos((lat * Math.PI) / 180);
  return offsets.map((o) => ({ lon: lon + o.dx / mPerDegLon, lat: lat + o.dy / mPerDegLat }));
}

/**
 * z : 9 altitudes dans l'ordre de grid3x3Offsets (a b c / d e f / g h i, nord en haut).
 * Retourne la pente (°) et l'exposition (°, 0 = nord, 90 = est, 180 = sud) ;
 * aspect = null si terrain plat.
 */
export function slopeAspect(z: number[], cell: number): { slopeDeg: number; aspectDeg: number | null } {
  if (z.length !== 9) throw new Error('Grille 3×3 attendue');
  const [a, b, c, d, , f, g, h, i] = z;
  // dz/dx positif = monte vers l'est ; dz/dy positif = monte vers le nord.
  const dzdx = (c + 2 * f + i - (a + 2 * d + g)) / (8 * cell);
  const dzdy = (a + 2 * b + c - (g + 2 * h + i)) / (8 * cell);
  const grad = Math.sqrt(dzdx * dzdx + dzdy * dzdy);
  const slopeDeg = (Math.atan(grad) * 180) / Math.PI;
  if (grad < 1e-4) return { slopeDeg: 0, aspectDeg: null };
  // La pente descend dans la direction opposée au gradient.
  const east = -dzdx;
  const north = -dzdy;
  let aspect = (Math.atan2(east, north) * 180) / Math.PI;
  if (aspect < 0) aspect += 360;
  return { slopeDeg: Math.round(slopeDeg * 10) / 10, aspectDeg: Math.round(aspect) };
}

export function aspectLabelFr(aspect: number | null | undefined): string {
  if (aspect == null) return 'Plat';
  const labels = ['Nord', 'Nord-Est', 'Est', 'Sud-Est', 'Sud', 'Sud-Ouest', 'Ouest', 'Nord-Ouest'];
  return labels[Math.round(aspect / 45) % 8];
}

/** Indice de lumière 0 (très ombragé) … 1 (plein soleil) dû au relief. */
export function reliefLightIndex(aspectDeg?: number | null, slopeDeg?: number): number {
  if (aspectDeg == null || !slopeDeg) return 1;
  // Composante nord : 1 plein nord, −1 plein sud.
  const northness = Math.cos((aspectDeg * Math.PI) / 180);
  const steep = Math.min(slopeDeg, 35) / 35;
  return Math.max(0.2, Math.min(1, 1 - Math.max(0, northness) * steep * 0.8));
}
