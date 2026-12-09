/** Lecture des fiches climatologiques Météo-France (format « .data », texte ; séparateur « ; »). Testé. */

export interface ParsedFiche {
  name: string;
  alt: number;
  rain: number[];
  tmin: number[];
  tmax: number[];
  frost: number;
  below5: number;
  below10: number;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Cellule de fiche → nombre ; « . » signifie 0 (aucun jour). */
const cell = (v: string): number | undefined => {
  const t = v.trim();
  if (t === '.') return 0;
  if (t === '') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
};

/** Les 13 valeurs (12 mois + année) d'une ligne « libellé ; v1 ; … ; v13 ; ». */
function values(line: string): (number | undefined)[] {
  return line.split(';').slice(1, 14).map(cell);
}

const months = (vs: (number | undefined)[] | undefined) => (vs && vs.slice(0, 12).every((v) => v != null) ? (vs.slice(0, 12) as number[]) : undefined);

export function parseFiche(text: string): ParsedFiche | undefined {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const header = lines.find((l) => /Indicatif\s*:/.test(l));
  const alt = header ? Number(header.match(/alt\s*:\s*(-?\d+)\s*m/)?.[1]) : NaN;
  const name = header?.split(/\s+\(|\s{2,}Indicatif/)[0].trim() ?? '';

  // Ligne de valeurs qui suit un titre de section.
  const after = (title: string) => {
    const i = lines.findIndex((l) => norm(l).startsWith(norm(title)));
    if (i < 0) return undefined;
    const next = lines.slice(i + 1).find((l) => /^\s*;/.test(l));
    return next ? values(next) : undefined;
  };
  // Ligne « Tn <= -5°C ; … » : valeur annuelle (13e colonne).
  const yearly = (threshold: string) => {
    const line = lines.find((l) => norm(l).replace(/ /g, '').startsWith(`tn<=${threshold}°c`));
    return line ? values(line)[12] : undefined;
  };

  const tmax = months(after('Température maximale (Moyenne'));
  const tmin = months(after('Température minimale (Moyenne'));
  const rain = months(after('Précipitations : Hauteur moyenne mensuelle'));
  const frost = yearly('0');
  const below5 = yearly('-5');
  const below10 = yearly('-10');
  if (!tmax || !tmin || !rain || frost == null || below5 == null || below10 == null || !Number.isFinite(alt)) return undefined;
  return { name, alt, rain, tmin, tmax, frost, below5, below10 };
}
