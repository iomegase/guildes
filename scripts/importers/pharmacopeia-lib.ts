import type { BodySystem, CareUse, TcmInfo, Tradition } from '@guildes/engine';
import { DUKE_ACTIVITY, DUKE_RISK, TCM_FR, traditionOf } from '../../packages/data/src/pharmacopeia-map';

export interface DukeRow {
  activity: string;
  genus: string;
  species: string;
  country: string;
}

export interface PharmaItem {
  uses: CareUse[];
  risks: { level: 'R2' | 'R3'; reason: string }[];
  tcm?: TcmInfo;
}

export const bin = (genus: string, species: string) => `${genus} ${species}`.trim().toLowerCase();

/**
 * Agrège Dr. Duke par espèce : usages regroupés par tradition (systèmes, propriétés les plus citées),
 * risques signalés. Activités non médicinales ou non affichables (cancer, poison…) : jamais des usages.
 */
export function aggregateDuke(rows: DukeRow[], keep: (binomial: string) => boolean): Map<string, PharmaItem> {
  const acc = new Map<string, { trad: Map<Tradition, { systems: Set<BodySystem>; props: Map<string, number> }>; risks: Map<string, 'R2' | 'R3'> }>();
  for (const r of rows) {
    if (!r.genus || !r.species) continue;
    const key = bin(r.genus, r.species);
    if (!keep(key)) continue;
    let a = acc.get(key);
    if (!a) acc.set(key, (a = { trad: new Map(), risks: new Map() }));
    const risk = DUKE_RISK[r.activity];
    if (risk) a.risks.set(risk.reason, risk.level);
    const m = DUKE_ACTIVITY[r.activity];
    if (!m) continue;
    const t = traditionOf(r.country);
    let u = a.trad.get(t);
    if (!u) a.trad.set(t, (u = { systems: new Set(), props: new Map() }));
    for (const s of m[0]) u.systems.add(s);
    if (m[1]) u.props.set(m[1], (u.props.get(m[1]) ?? 0) + 1);
  }
  const out = new Map<string, PharmaItem>();
  for (const [key, a] of acc) {
    const uses: CareUse[] = [...a.trad]
      .map(([tradition, u]) => ({
        tradition,
        systems: [...u.systems],
        properties: [...u.props].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([p]) => p),
      }))
      .sort((x, y) => (x.tradition === 'AUTRE' ? 1 : 0) - (y.tradition === 'AUTRE' ? 1 : 0) || y.systems.length - x.systems.length);
    const risks = [...a.risks].map(([reason, level]) => ({ level, reason }));
    if (uses.length || risks.length) out.set(key, { uses, risks });
  }
  return out;
}

export interface TcmPiece {
  id: string;
  hanzi: string;
  pinyin: string;
  english: string;
}

/**
 * Médecine chinoise : pour chaque espèce, la matière médicinale dont le nom anglais est exactement le binôme
 * (sinon la première), avec sa nature, ses saveurs et ses méridiens traduits.
 */
/**
 * Matières chinoises nommées par leur nom pharmaceutique (sans binôme dans TCM-MKG) → espèces officielles
 * (Pharmacopée de la République populaire de Chine). Liste restreinte aux matières dont l'espèce source est certaine.
 */
export const CHINESE_OFFICIAL: Readonly<Record<string, string[]>> = {
  'Fructus Lycii': ['lycium barbarum'],
  'Cortex Lycii': ['lycium chinense', 'lycium barbarum'],
  'Radix et Rhizoma Glycyrrhizae': ['glycyrrhiza uralensis', 'glycyrrhiza glabra', 'glycyrrhiza inflata'],
  'Flos Chrysanthemi': ['chrysanthemum morifolium'],
  'Fructus Crataegi': ['crataegus pinnatifida'],
  'Fructus Mori': ['morus alba'],
  'Folium Mori': ['morus alba'],
  'Cortex Mori': ['morus alba'],
  'Radix Bupleuri': ['bupleurum chinense', 'bupleurum scorzonerifolium'],
  'Cortex Cinnamomi': ['cinnamomum cassia'],
  'Ramulus Cinnamomi': ['cinnamomum cassia'],
  'Fructus Corni': ['cornus officinalis'],
  'Herba Taraxaci': ['taraxacum mongolicum'],
  'Spica Prunellae': ['prunella vulgaris'],
  'Fructus Piperis': ['piper nigrum'],
  'Rhizoma Cyperi': ['cyperus rotundus'],
  'Herba Epimedii': ['epimedium brevicornu', 'epimedium sagittatum', 'epimedium pubescens', 'epimedium koreanum'],
  'Herba Leonuri': ['leonurus japonicus'],
  'Radix Sanguisorbae': ['sanguisorba officinalis'],
  'Cortex Eucommiae': ['eucommia ulmoides'],
  'Rhizoma Gastrodiae': ['gastrodia elata'],
  'Rhizoma Bletillae': ['bletilla striata'],
  'Fructus Rubi': ['rubus chingii'],
  'Flos Lonicerae Japonicae': ['lonicera japonica'],
  'Radix Asparagi': ['asparagus cochinchinensis'],
  'Rhizoma Polygonati Odorati': ['polygonatum odoratum'],
  'Bulbus Lilii': ['lilium lancifolium', 'lilium pumilum'],
  'Fructus Akebiae': ['akebia quinata', 'akebia trifoliata'],
  'Fructus Crotonis': ['croton tiglium'],
  'Rhizoma Corydalis': ['corydalis yanhusuo'],
  'Semen Torreyae': ['torreya grandis'],
  'Herba Saururi': ['saururus chinensis'],
  'Semen Vaccariae': ['vaccaria hispanica'],
  'Radix Dichroae': ['dichroa febrifuga'],
  'Semen Hoveniae': ['hovenia dulcis', 'hovenia acerba'],
  'Ramulus Euonymi': ['euonymus alatus'],
  'Caulis Trachelospermi': ['trachelospermum jasminoides'],
  'Fructus Schisandrae Chinensis': ['schisandra chinensis'],
  'Fructus Jujubae': ['ziziphus jujuba'],
  'Semen Ginkgo': ['ginkgo biloba'],
  'Folium Ginkgo': ['ginkgo biloba'],
  'Radix Paeoniae Alba': ['paeonia lactiflora'],
  'Cortex Moutan': ['paeonia suffruticosa'],
  'Flos Magnoliae': ['magnolia biondii', 'magnolia denudata'],
  'Cortex Magnoliae Officinalis': ['magnolia officinalis'],
  'Fructus Forsythiae': ['forsythia suspensa'],
  'Radix Platycodonis': ['platycodon grandiflorus'],
  'Rhizoma Zingiberis': ['zingiber officinale'],
  'Rhizoma Zingiberis Recens': ['zingiber officinale'],
  'Radix Angelicae Sinensis': ['angelica sinensis'],
  'Radix Astragali': ['astragalus mongholicus', 'astragalus membranaceus'],
  'Folium Perillae': ['perilla frutescens'],
  'Fructus Perillae': ['perilla frutescens'],
  'Semen Persicae': ['prunus persica', 'prunus davidiana'],
  'Semen Armeniacae Amarum': ['prunus armeniaca', 'prunus sibirica'],
  'Fructus Mume': ['prunus mume'],
  'Flos Carthami': ['carthamus tinctorius'],
  'Fructus Foeniculi': ['foeniculum vulgare'],
  'Semen Coicis': ['coix lacryma-jobi'],
  'Fructus Chaenomelis': ['chaenomeles speciosa'],
  'Fructus Gardeniae': ['gardenia jasminoides'],
  'Rhizoma Dioscoreae': ['dioscorea polystachya', 'dioscorea opposita'],
  'Semen Nelumbinis': ['nelumbo nucifera'],
  'Folium Nelumbinis': ['nelumbo nucifera'],
  'Fructus Aurantii': ['citrus aurantium'],
  'Pericarpium Citri Reticulatae': ['citrus reticulata'],
  'Fructus Cannabis': ['cannabis sativa'],
  'Semen Sesami Nigrum': ['sesamum indicum'],
  'Herba Menthae': ['mentha canadensis', 'mentha haplocalyx'],
  'Folium Artemisiae Argyi': ['artemisia argyi'],
  'Herba Artemisiae Annuae': ['artemisia annua'],
  'Fructus Arctii': ['arctium lappa'],
  'Herba Houttuyniae': ['houttuynia cordata'],
  'Flos Sophorae': ['styphnolobium japonicum', 'sophora japonica'],
  'Cortex Phellodendri Chinensis': ['phellodendron chinense'],
  'Cortex Phellodendri Amurensis': ['phellodendron amurense'],
  'Radix Puerariae Lobatae': ['pueraria montana', 'pueraria lobata'],
  'Fructus Hippophae': ['hippophae rhamnoides'],
  'Semen Cassiae': ['senna obtusifolia', 'cassia obtusifolia'],
  'Herba Agastachis': ['agastache rugosa'],
  'Rhizoma Polygoni Cuspidati': ['reynoutria japonica', 'polygonum cuspidatum', 'fallopia japonica'],
  'Folium Eriobotryae': ['eriobotrya japonica'],
  'Semen Juglandis': ['juglans regia'],
  'Fructus Ligustri Lucidi': ['ligustrum lucidum'],
  'Fructus Rosae Laevigatae': ['rosa laevigata'],
  'Flos Rosae Rugosae': ['rosa rugosa'],
  'Fructus Kochiae': ['bassia scoparia', 'kochia scoparia'],
  'Herba Portulacae': ['portulaca oleracea'],
  'Semen Plantaginis': ['plantago asiatica', 'plantago depressa'],
  'Herba Plantaginis': ['plantago asiatica', 'plantago depressa'],
  'Fructus Tribuli': ['tribulus terrestris'],
  'Herba Equiseti Hiemalis': ['equisetum hyemale'],
  'Folium Isatidis': ['isatis tinctoria', 'isatis indigotica'],
  'Radix Isatidis': ['isatis tinctoria', 'isatis indigotica'],
};

export function tcmBySpecies(
  pieces: TcmPiece[],
  props: { id: string; value: string; cls: string }[],
  keep: (binomial: string) => boolean,
  genera: { genus: string; binomials: string[] }[] = [],
): Map<string, TcmInfo> {
  const byId = new Map<string, { value: string; cls: string }[]>();
  for (const p of props) {
    const l = byId.get(p.id) ?? [];
    l.push(p);
    byId.set(p.id, l);
  }
  const chosen = new Map<string, TcmPiece>();
  for (const p of pieces) {
    const words = p.english.trim().split(/\s+/);
    if (words.length < 2 || !/^[A-Z][a-z-]+$/.test(words[0]) || !/^[a-z-]+$/.test(words[1])) continue;
    const key = bin(words[0], words[1]);
    if (!keep(key)) continue;
    const exact = words.length === 2;
    const prev = chosen.get(key);
    if (!prev || (exact && prev.english.trim().split(/\s+/).length > 2)) chosen.set(key, p);
  }
  // Noms pharmaceutiques (« Fructus Lycii ») : rattachés uniquement aux espèces officielles connues (CHINESE_OFFICIAL).
  // Une espèce source de plusieurs matières : celle dont elle est la source principale (1re de la liste) l'emporte.
  const out = new Map<string, TcmInfo>();
  const rank = new Map<string, number>();
  for (const p of pieces) {
    const name = p.english.split(';')[0].trim();
    (CHINESE_OFFICIAL[name] ?? []).forEach((b, i) => {
      if (!keep(b) || chosen.has(b) || (rank.get(b) ?? Infinity) <= i) return;
      const info = describe(p);
      if (!info) return;
      out.set(b, { ...info, pharmaName: name });
      rank.set(b, i);
    });
  }
  for (const [key, p] of chosen) {
    const info = describe(p);
    if (info) out.set(key, info);
  }
  return out;

  function describe(p: TcmPiece): TcmInfo | undefined {
    const ps = byId.get(p.id) ?? [];
    const fr = (cls: string) => [...new Set(ps.filter((x) => x.cls === cls).map((x) => TCM_FR[x.value]).filter((x): x is string => !!x))];
    const nature = fr('Therapeutic nature')[0];
    const info: TcmInfo = { pinyin: p.pinyin, hanzi: p.hanzi, flavors: fr('Medicinal flavor'), meridians: fr('Meridian tropism') };
    if (nature) info.nature = nature;
    return info.nature || info.flavors.length || info.meridians.length ? info : undefined;
  }
}

/** CSV avec champs entre guillemets (Dr. Duke). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

/** TSV simple (TCM-MKG). */
export function parseTsv(text: string): Record<string, string>[] {
  const [head, ...lines] = text.split(/\r?\n/).filter(Boolean);
  const h = head.split('\t');
  return lines.map((l) => {
    const c = l.split('\t');
    return Object.fromEntries(h.map((k, i) => [k, c[i] ?? '']));
  });
}
