/**
 * Génère le service worker de la version web (hors-ligne).
 *  - Coquille de l'app (HTML, JS, polices, icônes) : mise en cache complète à l'installation.
 *    Les fichiers de _expo/ et assets/ ont un nom versionné : servis depuis le cache directement.
 *  - Pages (navigation) : réseau d'abord (3 s max), sinon index.html en cache. L'app s'ouvre sans réseau,
 *    et prend la nouvelle version dès qu'elle est en ligne.
 *  - Photos (Wikimedia, Permapeople) et tuiles de carte IGN : gardées au fil de la consultation, en nombre limité.
 *  - Autres appels (géocodage, sol, climat hors France) : toujours le réseau ; l'app affiche déjà un message en cas d'échec.
 * Un nouveau déploiement change VERSION : l'ancien cache de la coquille est supprimé à l'activation.
 */

/** @param {{ base: string, version: string, files: string[] }} o */
export function serviceWorkerSource({ base, version, files }) {
  const config = {
    base,
    shell: `guildes-shell-${version}`,
    precache: files.map((f) => `${base}/${f}`),
    runtime: [
      { name: 'guildes-photos', max: 800, hosts: ['thumb.wikimedia.org', 'upload.wikimedia.org', 'cdn.permapeople.org'] },
      { name: 'guildes-tiles', max: 1500, hosts: ['data.geopf.fr', 'wxs.ign.fr'], pathIncludes: ['wmts', 'tms'] },
    ],
  };
  return `// Généré par scripts/web-postbuild.mjs (service-worker.mjs) — ne pas éditer.
const C = ${JSON.stringify(config)};
const IMMUTABLE = [C.base + '/_expo/', C.base + '/assets/'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(C.shell).then((c) => c.addAll(C.precache)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  const keep = new Set([C.shell, ...C.runtime.map((r) => r.name)]);
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('guildes-') && !keep.has(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate' && url.origin === self.location.origin && url.pathname.startsWith(C.base + '/')) {
    e.respondWith(navigation(req));
    return;
  }
  if (url.origin === self.location.origin && IMMUTABLE.some((p) => url.pathname.startsWith(p))) {
    e.respondWith(cacheFirst(req, C.shell));
    return;
  }
  if (url.origin === self.location.origin && C.precache.includes(url.pathname)) {
    e.respondWith(cacheFirst(req, C.shell));
    return;
  }
  const rt = C.runtime.find((r) => r.hosts.includes(url.hostname) && (!r.pathIncludes || r.pathIncludes.some((p) => url.href.toLowerCase().includes(p))));
  if (rt) e.respondWith(cacheFirst(req, rt.name, rt.max));
});

/** Réseau d'abord (3 s), sinon la page d'accueil en cache : l'app route elle-même vers la bonne page. */
async function navigation(req) {
  const cache = await caches.open(C.shell);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, ko) => setTimeout(() => ko(new Error('lent')), 3000))]);
    // GitHub Pages sert les liens directs via 404.html (statut 404) : c'est bien l'app.
    if (res.ok || res.status === 404) return res.status === 404 ? new Response(await res.text(), { status: 200, headers: res.headers }) : res;
    throw new Error('HTTP ' + res.status);
  } catch {
    return (await cache.match(C.base + '/index.html')) ?? Response.error();
  }
}

async function cacheFirst(req, name, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  // Les images d'autres sites arrivent « opaques » (statut 0) : utilisables par <img>, on les garde aussi.
  if (res.ok || res.type === 'opaque') {
    await cache.put(req, res.clone());
    if (max) trim(cache, max);
  }
  return res;
}

/** Garde au plus \`max\` entrées : les plus anciennes partent d'abord. */
async function trim(cache, max) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(k);
}
`;
}

/** Script d'enregistrement injecté dans index.html. */
export function registerSnippet(base) {
  return `<script>if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('${base}/sw.js',{scope:'${base}/'})})}</script>`;
}
