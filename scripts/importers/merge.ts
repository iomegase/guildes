/**
 * Fusionne les overlays de packages/data/imports/*.json avec la curation v0.1.
 * Règles :
 *  - plante existante (même binôme latin) : les champs vides sont complétés ; la curation reste prioritaire
 *    sauf si --prefer <source> est passé ;
 *  - plante inconnue : ajoutée si les champs minimaux sont présents (strate, pH, hauteur), sinon ignorée ;
 *  - provenance conservée champ par champ dans plants.merged.json (champ `provenance`).
 * Usage : npx tsx scripts/importers/merge.ts [--prefer usda-plants]
 * Sortie : packages/data/imports/plants.merged.json
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PLANTS } from '../../packages/data/src';
import type { Plant } from '@guildes/engine';
import { binomial, Overlay } from './common';

const dir = resolve(__dirname, '../../packages/data/imports');
const preferIdx = process.argv.indexOf('--prefer');
const prefer = preferIdx > 0 ? process.argv[preferIdx + 1] : undefined;

type Merged = Plant & { provenance: Record<string, string> };
const byKey = new Map<string, Merged>();
for (const p of PLANTS) byKey.set(binomial(p.latin), { ...p, provenance: { '*': p.source } });

const overlays: Overlay[] = existsSync(dir)
  ? readdirSync(dir)
      .filter((f) => f.endsWith('.json') && f !== 'plants.merged.json')
      .map((f) => JSON.parse(readFileSync(resolve(dir, f), 'utf8')))
  : [];

let added = 0;
let enriched = 0;
for (const o of overlays) {
  for (const rec of o.records) {
    const key = binomial(rec.latin);
    const cur = byKey.get(key);
    if (cur) {
      for (const [k, v] of Object.entries(rec)) {
        if (k === 'latin' || v == null) continue;
        const bag = cur as unknown as Record<string, unknown>;
        const has = bag[k] != null;
        if (!has || o.source === prefer) {
          bag[k] = v;
          cur.provenance[k] = o.source;
          enriched++;
        }
      }
    } else if (rec.strata && rec.phMin != null && rec.phMax != null && rec.height) {
      const id = key.replace(/[^a-z0-9]+/g, '-');
      byKey.set(key, {
        id,
        common: rec.common ?? rec.latin,
        family: rec.family ?? 'Inconnue',
        categories: rec.categories ?? [],
        functions: rec.functions ?? [],
        lifecycle: rec.lifecycle ?? 'PERENNIAL',
        water: rec.water ?? 3,
        usdaMin: rec.usdaMin ?? 6,
        light: rec.light ?? ['SUN'],
        width: rec.width ?? rec.height,
        growth: rec.growth ?? 'MEDIUM',
        yearsToMaturity: rec.yearsToMaturity ?? 3,
        hydromorphyTolerance: rec.hydromorphyTolerance ?? 0,
        ...rec,
        strata: rec.strata,
        phMin: rec.phMin,
        phMax: rec.phMax,
        height: rec.height,
        source: o.source,
        provenance: { '*': o.source },
      } as Merged);
      added++;
    }
  }
}
const out = [...byKey.values()];
writeFileSync(resolve(dir, 'plants.merged.json'), JSON.stringify(out));
console.log(`${overlays.length} sources · ${out.length} plantes (${added} ajoutées, ${enriched} champs complétés)`);
