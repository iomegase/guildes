import { describe, expect, it } from 'vitest';
import { cleanAuthor, creditFrom, isAllowedLicense, wikidataNames, withRetry } from './photos-lib';

describe('importeur photos — règles', () => {
  it('licences acceptées : domaine public, CC0, CC BY, CC BY-SA', () => {
    for (const l of ['Public domain', 'PD', 'CC0', 'CC BY 2.0', 'CC BY-SA 4.0', 'CC BY-SA 3.0 de', 'CC BY-SA'])
      expect(isAllowedLicense(l), l).toBe(true);
  });
  it('licences refusées : NC, ND, GFDL seule, inconnue', () => {
    for (const l of ['CC BY-NC 2.0', 'CC BY-NC-SA 4.0', 'CC BY-ND 4.0', 'GFDL', '', 'All rights reserved'])
      expect(isAllowedLicense(l), l).toBe(false);
  });
  it('auteur : HTML retiré, entités décodées, longueur bornée', () => {
    expect(cleanAuthor('<a href="//x">Jean &amp; Marie</a>&nbsp;(talk)')).toBe('Jean & Marie (talk)');
    expect(cleanAuthor(undefined)).toBe('Auteur inconnu');
    expect(cleanAuthor('x'.repeat(300))).toHaveLength(120);
  });
  it('réessaie sur service saturé puis réussit', async () => {
    let calls = 0;
    const r = await withRetry(
      async () => {
        calls++;
        if (calls < 3) throw Object.assign(new Error('HTTP 429'), { status: 429 });
        return 'ok';
      },
      { tries: 4, baseMs: 1 },
    );
    expect(r).toBe('ok');
    expect(calls).toBe(3);
  });
  it('respecte le délai demandé par le serveur (Retry-After)', async () => {
    let calls = 0;
    const t0 = Date.now();
    await withRetry(
      async () => {
        if (++calls < 2) throw Object.assign(new Error('HTTP 429'), { status: 429, retryAfterMs: 120 });
        return 'ok';
      },
      { tries: 3, baseMs: 1 },
    );
    expect(Date.now() - t0).toBeGreaterThanOrEqual(110);
  });
  it('réessaie après une coupure réseau (pas de statut HTTP)', async () => {
    let calls = 0;
    const r = await withRetry(
      async () => {
        calls++;
        if (calls < 2) throw new TypeError('terminated');
        return 'ok';
      },
      { tries: 3, baseMs: 1 },
    );
    expect(r).toBe('ok');
    expect(calls).toBe(2);
  });
  it('ne réessaie pas une erreur définitive (404)', async () => {
    let calls = 0;
    await expect(
      withRetry(
        async () => {
          calls++;
          throw Object.assign(new Error('HTTP 404'), { status: 404 });
        },
        { tries: 4, baseMs: 1 },
      ),
    ).rejects.toThrow('404');
    expect(calls).toBe(1);
  });
});

describe('importeur photos — noms Wikidata', () => {
  it('hybrides : « × » avec ou sans espace, et la lettre x en secours', () => {
    expect(wikidataNames('mentha x piperita')).toEqual(['Mentha × piperita', 'Mentha ×piperita', 'Mentha x piperita']);
    expect(wikidataNames('malus domestica')).toEqual(['Malus domestica']);
  });
});

describe('importeur photos — crédit', () => {
  it('auteur, sinon attribution, sinon personne ayant versé la photo', () => {
    expect(creditFrom({ Artist: { value: '<a>Kim Hansen</a>' } }, 'Uploader')).toBe('Kim Hansen');
    expect(creditFrom({ Attribution: { value: 'Photo : Jean Dupont' } }, 'Uploader')).toBe('Photo : Jean Dupont');
    expect(creditFrom({ Credit: { value: 'Own work' } }, 'Rasbak')).toBe('Rasbak (Wikimedia Commons)');
    expect(creditFrom({}, undefined)).toBe('Auteur inconnu');
  });
});
