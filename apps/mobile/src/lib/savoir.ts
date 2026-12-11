import compost from '../content/savoir/compost';
import densite from '../content/savoir/densite';
import entretien from '../content/savoir/entretien';
import etages from '../content/savoir/etages';
import fertilite from '../content/savoir/fertilite';
import logique from '../content/savoir/logique';
import paillage from '../content/savoir/paillage';
import { parseBlocks, type Block } from './markdown';

/** Bibliothèque « Savoir » : articles de fond sur le jardin-forêt, sourcés, lisibles hors ligne. */
export type Theme = 'comprendre' | 'sol' | 'entretenir';

export const THEME_LABEL: Record<Theme, string> = {
  comprendre: 'Comprendre le jardin-forêt',
  sol: 'Sol et fertilité',
  entretenir: 'Installer et entretenir',
};

export interface Article {
  slug: string;
  theme: Theme;
  title: string;
  /** Titre court (liste, carte). */
  short: string;
  minutes: number;
  blocks: Block[];
  /** Chapô : premier paragraphe en italique. */
  lead: string;
  /** Numéros des sources listées en fin d'article. */
  sources: number[];
}

function make(slug: string, theme: Theme, short: string, title: string, minutes: number, md: string): Article {
  const blocks = parseBlocks(md);
  const lead = blocks.find((b) => b.kind === 'lead');
  const table = blocks.filter((b) => b.kind === 'table').at(-1);
  const sources = table && table.kind === 'table' && table.head[0] === '#' ? table.rows.map((r) => Number(r[0])) : [];
  return { slug, theme, short, title, minutes, blocks, lead: lead && 'text' in lead ? lead.text : '', sources };
}

export const ARTICLES: Article[] = [
  make('logique', 'comprendre', 'La logique du jardin-forêt', 'La forêt comme modèle : la logique du jardin-forêt', 8, logique),
  make('etages', 'comprendre', 'Les étages', 'Sept étages et une seule lumière', 7, etages),
  make('densite', 'comprendre', 'La densité', 'Planter serré ou planter juste ? La densité au jardin-forêt', 7, densite),
  make('fertilite', 'sol', 'La fertilité', 'Nourrir le sol sans sac d’engrais : la fertilité au jardin-forêt', 8, fertilite),
  make('compost', 'sol', 'Le compost', 'Le compost, une cuisine à trente pour un', 9, compost),
  make('paillage', 'sol', 'Le paillage', 'Le paillage, ou l’art de ne jamais laisser le sol nu', 8, paillage),
  make('entretien', 'entretenir', 'L’entretien', 'Trois ans d’attention, puis la liberté : l’entretien du jardin-forêt', 7, entretien),
];

export const ARTICLE_BY_SLUG = new Map(ARTICLES.map((a) => [a.slug, a]));
