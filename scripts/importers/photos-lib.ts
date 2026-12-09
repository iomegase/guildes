/** Règles et outils de l'importeur de photos (purs, testés dans photos-lib.test.ts). */

/** Licences compatibles avec une app : domaine public, CC0, CC BY, CC BY-SA (pas NC, pas ND). */
export function isAllowedLicense(license: string): boolean {
  const l = license.trim().toLowerCase();
  if (/^(public domain|pd)\b/.test(l) || /^cc0\b/.test(l)) return true;
  return /^cc by(-sa)?(\s|$)/.test(l);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

/** Auteur Commons : HTML retiré, entités décodées, espaces réduits, 120 caractères au plus. */
export function cleanAuthor(html: string | undefined): string {
  if (!html) return 'Auteur inconnu';
  const text = html
    .replace(/<[^>]+>/g, '')
    .replace(/&(#?\w+);/g, (m, e: string) => ENTITIES[e] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
  return (text || 'Auteur inconnu').slice(0, 120);
}

/** Erreur HTTP portant son statut, pour décider s'il faut réessayer. */
export class HttpError extends Error {
  /** Délai demandé par le serveur (en-tête Retry-After), en millisecondes. */
  constructor(public status: number, url: string, public retryAfterMs?: number) {
    super(`HTTP ${status} ${url}`);
  }
}

/** Service saturé (429), panne serveur (5xx) ou coupure réseau (pas de statut) : on réessaie. */
const RETRYABLE = (status?: number) => status == null || status === 429 || status >= 500;

/** Réessaie sur service saturé, panne serveur ou coupure réseau, avec attente croissante ; échoue aussitôt sinon (404…). */
export async function withRetry<T>(fn: () => Promise<T>, { tries = 4, baseMs = 2000 } = {}): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (attempt >= tries || !RETRYABLE(status)) throw e;
      // On attend au moins ce que le serveur demande (429 + Retry-After), plafonné à 2 minutes.
      const asked = Math.min((e as { retryAfterMs?: number }).retryAfterMs ?? 0, 120_000);
      await new Promise((r) => setTimeout(r, Math.max(asked, baseMs * 2 ** (attempt - 1))));
    }
  }
}

/** Noms tels que Wikidata les écrit : majuscule initiale, hybrides avec « × » (et la lettre « x » en secours). */
export function wikidataNames(key: string): string[] {
  const cap = key.charAt(0).toUpperCase() + key.slice(1);
  return cap.includes(' x ') ? [cap.replace(' x ', ' × '), cap.replace(' x ', ' ×'), cap] : [cap];
}

/**
 * Crédit à afficher (obligatoire en CC BY / BY-SA) : champ Auteur, sinon ligne d'attribution, sinon la personne
 * qui a versé la photo sur Commons (cas habituel d'une « œuvre personnelle » sans champ Auteur renseigné).
 */
export function creditFrom(meta: Record<string, { value: string } | undefined>, uploader: string | undefined): string {
  for (const k of ['Artist', 'Attribution']) {
    const v = cleanAuthor(meta[k]?.value);
    if (v !== 'Auteur inconnu') return v;
  }
  return uploader ? `${uploader} (Wikimedia Commons)` : 'Auteur inconnu';
}
