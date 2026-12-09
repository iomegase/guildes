import { describe, expect, it } from 'vitest';
import { ciqualValue, nutrientsOf, sheetRows } from './ciqual-lib';

describe('importeur Ciqual — valeurs', () => {
  it('virgule décimale, traces, inférieur au seuil, manquant', () => {
    expect(ciqualValue('44,1')).toBe(44.1);
    expect(ciqualValue(' 12 ')).toBe(12);
    expect(ciqualValue('traces')).toBe(0);
    expect(ciqualValue('< 0,5')).toBe(0.25); // sous le seuil de quantification : moitié du seuil
    expect(ciqualValue('-')).toBeUndefined();
    expect(ciqualValue('')).toBeUndefined();
    expect(ciqualValue(undefined)).toBeUndefined();
  });
  it('énergie manquante : recalculée à partir des macronutriments (4/9/4)', () => {
    const n = nutrientsOf({ kcal: '-', protein: '1', fat: '0,3', carbs: '10,6' });
    expect(n).toEqual({ kcal: 49, protein: 1, fat: 0.3, carbs: 10.6 });
  });
  it('rien d’exploitable : undefined', () => {
    expect(nutrientsOf({ kcal: '-', protein: '-', fat: '-', carbs: '-' })).toBeUndefined();
  });
});

describe('importeur Ciqual — feuille xlsx', () => {
  const shared = '<sst><si><t>alim_code</t></si><si><t>Energy (kcal</t></si><si><r><t>Fat &amp; </t></r><r><t>oil</t></r></si><si><t>44,1</t></si></sst>';
  const sheet =
    '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="s"><v>2</v></c></row>' +
    '<row r="2"><c r="A2"><v>13039</v></c><c r="B2" t="s"><v>3</v></c><c r="D2" t="inlineStr"><is><t>&lt; 0,5</t></is></c></row></sheetData></worksheet>';
  it('lit en-têtes, chaînes partagées, cellules vides et chaînes en ligne', () => {
    expect(sheetRows(sheet, shared)).toEqual([{ A: 'alim_code', B: 'Energy (kcal', D: 'Fat & oil' }, { A: '13039', B: '44,1', D: '< 0,5' }]);
  });
});
