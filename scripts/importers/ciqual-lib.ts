/** Lecture de la table Ciqual (ANSES) au format xlsx, sans dépendance. Testé. */

export interface Per100g {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** Valeur de cellule Ciqual → nombre : « 44,1 », « traces » (0), « < 0,5 » (moitié du seuil), « - » (inconnue). */
export function ciqualValue(v: string | undefined): number | undefined {
  const s = (v ?? '').trim().toLowerCase();
  if (s === '' || s === '-') return undefined;
  if (s === 'traces') return 0;
  const below = s.startsWith('<');
  const n = Number(s.replace('<', '').replace(',', '.').trim());
  if (!Number.isFinite(n)) return undefined;
  return below ? n / 2 : n;
}

const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

/** Nutriments pour 100 g ; énergie recalculée (4 / 9 / 4 kcal/g) si la table ne la donne pas. */
export function nutrientsOf(raw: { kcal?: string; protein?: string; fat?: string; carbs?: string }): Per100g | undefined {
  const protein = ciqualValue(raw.protein);
  const fat = ciqualValue(raw.fat);
  const carbs = ciqualValue(raw.carbs);
  const kcal = ciqualValue(raw.kcal) ?? (protein != null && fat != null && carbs != null ? round(4 * protein + 9 * fat + 4 * carbs, 0) : undefined);
  if (kcal == null) return undefined;
  return { kcal, protein: protein ?? 0, fat: fat ?? 0, carbs: carbs ?? 0 };
}

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');

/** Texte d'un élément <si> ou <is> (éventuellement découpé en plusieurs <r><t>). */
const textOf = (xml: string) => decode([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));

/** Lignes d'une feuille xlsx (xl/worksheets/sheetN.xml + xl/sharedStrings.xml) : { colonne: texte }. */
export function sheetRows(sheetXml: string, sharedXml: string): Record<string, string>[] {
  const shared = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  const rows: Record<string, string>[] = [];
  for (const row of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const r: Record<string, string> = {};
    for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = c[1].match(/r="([A-Z]+)\d+"/)?.[1];
      const type = c[1].match(/t="(\w+)"/)?.[1];
      const body = c[2] ?? '';
      if (!col) continue;
      if (type === 'inlineStr') r[col] = textOf(body);
      else {
        const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        if (v == null) continue;
        r[col] = type === 's' ? shared[Number(v)] : decode(v);
      }
    }
    rows.push(r);
  }
  return rows;
}
