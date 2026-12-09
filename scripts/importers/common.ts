/**
 * Outils communs aux importeurs. Les importeurs tournent sur ta machine (ou en CI),
 * à partir de fichiers téléchargés depuis les sites sources : ils produisent des
 * « overlays » JSON dans packages/data/imports/, fusionnés par merge.ts.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plant } from '@guildes/engine';

export type ImportedPlant = Partial<Omit<Plant, 'source'>> & { latin: string };

export interface Overlay {
  source: string;
  licence: string;
  importedAt: string;
  records: ImportedPlant[];
}

/** Parseur CSV minimal (guillemets, séparateur configurable). */
export function parseCsv(text: string, sep = ','): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') inQuotes = false;
      else cell += c;
    } else if (c === '"') inQuotes = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [header, ...data] = rows.filter((r) => r.some((x) => x.trim() !== ''));
  return data.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

export function readCsv(path: string, sep = ','): Record<string, string>[] {
  return parseCsv(readFileSync(path, 'utf8'), sep);
}

/** Nom latin normalisé « Genre espèce » (sans auteur ni variété) pour l'appariement. */
export function binomial(latin: string): string {
  const parts = latin.replace(/[×x]\s+/, 'x ').split(/\s+/);
  if (parts[1] === 'x') return `${parts[0]} x ${parts[2] ?? ''}`.trim().toLowerCase();
  return `${parts[0]} ${parts[1] ?? ''}`.trim().toLowerCase();
}

export function num(v: string | undefined): number | undefined {
  if (v == null || v === '') return undefined;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

export function writeOverlay(o: Overlay): string {
  const dir = resolve(__dirname, '../../packages/data/imports');
  mkdirSync(dir, { recursive: true });
  const path = resolve(dir, `${o.source}.json`);
  writeFileSync(path, JSON.stringify(o, null, 1));
  console.log(`${o.source} : ${o.records.length} fiches → ${path}`);
  return path;
}

export function arg(name: string): string {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0 || !process.argv[i + 1]) throw new Error(`Argument manquant : --${name} <chemin>`);
  return process.argv[i + 1];
}
