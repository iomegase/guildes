import { describe, expect, it } from 'vitest';
import { parseBlocks, parseInline } from './markdown';

describe('lecture des articles', () => {
  it('découpe titres, paragraphes, encadrés, listes et tableaux', () => {
    const md = [
      '## Les repères',
      '',
      'Un paragraphe',
      'sur deux lignes.',
      '',
      '> **En bref.** Pailler.',
      '',
      '1. Arracher',
      '2. Pailler',
      '',
      '- **Jeunes arbres** : un cercle',
      '- Couvre-sol',
      '',
      '| Paramètre | Valeur |',
      '| --- | --- |',
      '| Épaisseur | 5 cm |',
    ].join('\n');
    expect(parseBlocks(md)).toEqual([
      { kind: 'h2', text: 'Les repères' },
      { kind: 'p', text: 'Un paragraphe sur deux lignes.' },
      { kind: 'quote', text: '**En bref.** Pailler.' },
      { kind: 'ol', items: ['Arracher', 'Pailler'] },
      { kind: 'ul', items: ['**Jeunes arbres** : un cercle', 'Couvre-sol'] },
      { kind: 'table', head: ['Paramètre', 'Valeur'], rows: [['Épaisseur', '5 cm']] },
    ]);
  });

  it('un paragraphe entièrement en italique devient le chapô', () => {
    expect(parseBlocks('*Dans une forêt, personne ne paille.*')).toEqual([{ kind: 'lead', text: 'Dans une forêt, personne ne paille.' }]);
  });

  it('gras, italique, liens et appels de source', () => {
    expect(parseInline('**Gras** puis *italique*, [RHS](https://rhs.org.uk) [2][8].')).toEqual([
      { t: 'b', text: 'Gras' },
      { t: 'text', text: ' puis ' },
      { t: 'i', text: 'italique' },
      { t: 'text', text: ', ' },
      { t: 'link', text: 'RHS', url: 'https://rhs.org.uk' },
      { t: 'text', text: ' ' },
      { t: 'ref', n: 2 },
      { t: 'ref', n: 8 },
      { t: 'text', text: '.' },
    ]);
  });

  it('un « < 7 cm » dans un tableau reste du texte', () => {
    expect(parseInline('BRF (rameaux < 7 cm)')).toEqual([{ t: 'text', text: 'BRF (rameaux < 7 cm)' }]);
  });
});
