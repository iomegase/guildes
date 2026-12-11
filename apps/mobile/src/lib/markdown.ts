/**
 * Markdown réduit des articles « Savoir » : titres ##, paragraphes, chapô (paragraphe tout en italique),
 * encadrés >, listes 1. et -, tableaux | … |. En ligne : **gras**, *italique*, [lien](url), appels de source [n].
 */
export type Block =
  | { kind: 'h2'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'lead'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'ol' | 'ul'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] };

export type Inline =
  | { t: 'text' | 'b' | 'i'; text: string }
  | { t: 'link'; text: string; url: string }
  | { t: 'ref'; n: number };

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

export function parseBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  const paras = md.replace(/\r/g, '').split(/\n\s*\n/);
  for (const raw of paras) {
    const lines = raw.split('\n').filter((l) => l.trim() !== '');
    if (!lines.length) continue;
    const first = lines[0].trim();
    if (first.startsWith('## ')) blocks.push({ kind: 'h2', text: first.slice(3).trim() });
    else if (first.startsWith('>')) blocks.push({ kind: 'quote', text: lines.map((l) => l.replace(/^\s*>\s?/, '')).join(' ').trim() });
    else if (/^\d+\.\s/.test(first)) blocks.push({ kind: 'ol', items: lines.map((l) => l.replace(/^\s*\d+\.\s+/, '').trim()) });
    else if (/^-\s/.test(first)) blocks.push({ kind: 'ul', items: lines.map((l) => l.replace(/^\s*-\s+/, '').trim()) });
    else if (first.startsWith('|')) {
      const [head, , ...rest] = lines;
      blocks.push({ kind: 'table', head: cells(head), rows: rest.map(cells) });
    } else {
      const text = lines.map((l) => l.trim()).join(' ');
      const lead = /^\*(?!\*)(.+)\*$/.exec(text);
      blocks.push(lead && !lead[1].includes('*') ? { kind: 'lead', text: lead[1] } : { kind: 'p', text });
    }
  }
  return blocks;
}

const INLINE = /\*\*(.+?)\*\*|\*(?!\s)(.+?)\*|\[([^\]]+)\]\((https?:[^)\s]+)\)|\[(\d+)\]/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push({ t: 'text', text: text.slice(last, m.index) });
    if (m[1] != null) out.push({ t: 'b', text: m[1] });
    else if (m[2] != null) out.push({ t: 'i', text: m[2] });
    else if (m[3] != null) out.push({ t: 'link', text: m[3], url: m[4] });
    else out.push({ t: 'ref', n: Number(m[5]) });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', text: text.slice(last) });
  return out;
}

/** Texte brut (recherche, accessibilité). */
export const plain = (text: string) => parseInline(text).map((x) => (x.t === 'ref' ? '' : x.text)).join('');
