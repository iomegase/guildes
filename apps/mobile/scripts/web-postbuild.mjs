/**
 * Après `expo export -p web` : prépare dist/ pour GitHub Pages et l'installation sur l'écran d'accueil (iPhone).
 *  - 404.html = index.html : un lien direct (/guildes/plante/pommier) charge l'app, qui affiche la bonne page ;
 *  - .nojekyll : sinon GitHub Pages ignore le dossier « _expo » ;
 *  - manifeste + balises Apple : « Sur l'écran d'accueil » ouvre l'app en plein écran, avec son icône ;
 *  - service worker (sw.js, voir service-worker.mjs) : l'app s'ouvre et fonctionne sans réseau.
 * Usage : node scripts/web-postbuild.mjs [dist] (base lue dans app.json → experiments.baseUrl).
 */
import { createHash } from 'node:crypto';
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { registerSnippet, serviceWorkerSource } from './service-worker.mjs';

const dist = resolve(process.argv[2] ?? 'dist');
const app = JSON.parse(readFileSync('app.json', 'utf8')).expo;
const base = (app.experiments?.baseUrl ?? '').replace(/\/$/, '');
const THEME = '#2F6B3A'; // C.primary (src/components/theme.ts)

copyFileSync('assets/icon.png', resolve(dist, 'icon.png'));
writeFileSync(
  resolve(dist, 'manifest.webmanifest'),
  JSON.stringify(
    {
      name: 'Guildes — guildes permacoles',
      short_name: 'Guildes',
      lang: 'fr',
      start_url: `${base}/`,
      scope: `${base}/`,
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: THEME,
      icons: [{ src: `${base}/icon.png`, sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
    },
    null,
    2,
  ),
);

const head = [
  `<link rel="manifest" href="${base}/manifest.webmanifest"/>`,
  `<link rel="apple-touch-icon" href="${base}/icon.png"/>`,
  `<meta name="theme-color" content="${THEME}"/>`,
  '<meta name="apple-mobile-web-app-capable" content="yes"/>',
  '<meta name="mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-title" content="Guildes"/>',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default"/>',
].join('');

const indexPath = resolve(dist, 'index.html');
let html = readFileSync(indexPath, 'utf8');
if (!html.includes('manifest.webmanifest')) {
  html = html
    .replace('<html lang="en">', '<html lang="fr">')
    .replace('httpEquiv=', 'http-equiv=')
    .replace('shrink-to-fit=no"', 'shrink-to-fit=no, viewport-fit=cover"')
    .replace('</head>', `${head}${registerSnippet(base)}</head>`);
  writeFileSync(indexPath, html);
}

// Hors-ligne : tout le code (_expo/) et les fichiers de la racine sont mis en cache à l'installation ;
// polices et icônes (assets/) le sont à leur premier usage. La version change avec le contenu.
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(resolve(dir, e.name)) : [resolve(dir, e.name)]));
const files = walk(dist)
  .map((f) => relative(dist, f).split('\\').join('/'))
  .filter((f) => (f.startsWith('_expo/') || !f.includes('/')) && !f.endsWith('.map') && !['404.html', '.nojekyll', 'metadata.json', 'sw.js'].includes(f))
  .sort();
const version = createHash('sha256')
  .update(files.join('\n') + readFileSync(indexPath, 'utf8'))
  .digest('hex')
  .slice(0, 12);
writeFileSync(resolve(dist, 'sw.js'), serviceWorkerSource({ base, version, files }));
console.log(`service worker ${version} : ${files.length} fichiers mis en cache à l'installation`);
copyFileSync(indexPath, resolve(dist, '404.html'));
writeFileSync(resolve(dist, '.nojekyll'), '');
console.log(`dist prêt pour GitHub Pages (base ${base || '/'})`);
