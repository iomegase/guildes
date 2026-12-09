/**
 * Permapeople — fiches permaculture (API bêta sur demande, ou export JSON).
 * Usage :
 *   npx tsx scripts/importers/permapeople.ts --file ./downloads/permapeople.json
 *   PERMAPEOPLE_KEY_ID=… PERMAPEOPLE_KEY_SECRET=… npx tsx scripts/importers/permapeople.ts --api
 *
 * Chaque fiche Permapeople contient un nom scientifique et une liste de paires clé/valeur (`data`).
 * Les clés ci-dessous sont celles attendues ; vérifier sur un échantillon et adapter KEYS au besoin.
 * Licence : à vérifier avant toute redistribution ou usage commercial.
 */
import { readFileSync } from 'node:fs';
import type { Light, Stratum } from '@guildes/engine';
import { ImportedPlant, writeOverlay } from './common';

const KEYS = {
  light: 'Light requirement',
  water: 'Water requirement',
  usda: 'USDA Hardiness zone',
  layer: 'Layer',
  height: 'Height',
  width: 'Width',
  ph: 'Soil pH',
  edible: 'Edible',
  growth: 'Growth',
  nfix: 'Nitrogen fixer',
};

interface PPPlant {
  scientific_name?: string;
  name?: string;
  data?: { key: string; value: string }[];
}

const API = 'https://permapeople.org/api';

async function fetchAll(): Promise<PPPlant[]> {
  const id = process.env.PERMAPEOPLE_KEY_ID;
  const secret = process.env.PERMAPEOPLE_KEY_SECRET;
  if (!id || !secret) throw new Error('PERMAPEOPLE_KEY_ID et PERMAPEOPLE_KEY_SECRET requis');
  const out: PPPlant[] = [];
  let lastId = 0;
  for (;;) {
    const res = await fetch(`${API}/plants?last_id=${lastId}`, { headers: { 'x-permapeople-key-id': id, 'x-permapeople-key-secret': secret } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = (await res.json()) as { plants: (PPPlant & { id: number })[] };
    if (!body.plants?.length) break;
    out.push(...body.plants);
    lastId = body.plants[body.plants.length - 1].id;
    await new Promise((r) => setTimeout(r, 300)); // respect de l'API
  }
  return out;
}

const range = (v: string) => v.match(/[\d.]+/g)?.map(Number) ?? [];

function toRecord(p: PPPlant): ImportedPlant | undefined {
  if (!p.scientific_name) return undefined;
  const d = new Map((p.data ?? []).map((x) => [x.key, x.value]));
  const rec: ImportedPlant = { latin: p.scientific_name, common: p.name };
  const light = d.get(KEYS.light)?.toLowerCase();
  if (light) {
    const l: Light[] = [];
    if (light.includes('full sun')) l.push('SUN');
    if (light.includes('partial')) l.push('PART');
    if (light.includes('shade') && !light.includes('partial')) l.push('SHADE');
    if (l.length) rec.light = l;
  }
  const water = d.get(KEYS.water)?.toLowerCase();
  if (water) rec.water = (water.includes('wet') ? 5 : water.includes('moist') ? 3 : water.includes('dry') ? 2 : 3) as ImportedPlant['water'];
  const z = range(d.get(KEYS.usda) ?? '');
  if (z.length) rec.usdaMin = Math.min(...z);
  const ph = range(d.get(KEYS.ph) ?? '');
  if (ph.length >= 2) [rec.phMin, rec.phMax] = [Math.min(...ph), Math.max(...ph)];
  const h = range(d.get(KEYS.height) ?? '');
  if (h.length) rec.height = Math.max(...h);
  const w = range(d.get(KEYS.width) ?? '');
  if (w.length) rec.width = Math.max(...w);
  const layer = d.get(KEYS.layer)?.toLowerCase() ?? '';
  const map: [string, Stratum][] = [
    ['canopy', 'CANOPY'],
    ['sub-canopy', 'SUBCANOPY'],
    ['understory', 'SUBCANOPY'],
    ['shrub', 'SHRUB'],
    ['herb', 'HERBACEOUS'],
    ['ground', 'GROUNDCOVER'],
    ['root', 'RHIZOSPHERE'],
    ['climber', 'CLIMBER'],
    ['vine', 'CLIMBER'],
  ];
  const st = map.filter(([k]) => layer.includes(k)).map(([, v]) => v);
  if (st.length) rec.strata = [...new Set(st)];
  if ((d.get(KEYS.nfix) ?? '').toLowerCase().startsWith('y')) rec.functions = ['NITROGEN_FIXER'];
  return rec;
}

async function main() {
  const fileIdx = process.argv.indexOf('--file');
  const plants: PPPlant[] = fileIdx > 0 ? JSON.parse(readFileSync(process.argv[fileIdx + 1], 'utf8')) : await fetchAll();
  const records = plants.map(toRecord).filter((r): r is ImportedPlant => !!r);
  writeOverlay({ source: 'permapeople', licence: 'à vérifier', importedAt: new Date().toISOString(), records });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
