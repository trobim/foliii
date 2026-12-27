/**
 * Écrit apps/web/dist/hors-ligne.json, à la fin de `pnpm build` : pour chaque jeu (chaque page
 * index.html du site), les fichiers à garder sur l'appareil pour l'ouvrir sans Internet, avec leur
 * empreinte. Lu par apps/web/public/sw.js. Un nouveau jeu y entre tout seul.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../apps/web/dist/', import.meta.url));
const SORTIE = 'hors-ligne.json';
/** Pour le système (icône posée sur l'écran d'accueil), jamais demandés par une page ouverte. */
const INUTILES = /^\/(sw\.js|hors-ligne\.json|manifest\.webmanifest|icones\/.*-(96|192|512).*)$/;

/** Demande le serveur, et ses fichiers sont rangés avec ceux de la page des jeux : pas un jeu à garder. */
const EN_LIGNE = ['/parents/'];

const empreinte = (contenu) => createHash('sha256').update(contenu).digest('hex').slice(0, 16);
const lire = (adresse) => readFileSync(DIST + adresse.slice(1));

const tout = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => `/${`${f.parentPath}/${f.name}`.slice(DIST.length).replace(/^\/+/, '')}`)
  .filter((a) => !INUTILES.test(a))
  .sort();
const pages = tout
  .filter((a) => a.endsWith('/index.html'))
  .map((a) => a.slice(0, -'index.html'.length))
  .filter((p) => !EN_LIGNE.includes(p));
const fichiers = tout.filter((a) => !a.endsWith('/index.html'));

/** Le jeu dont c'est le dossier ; '/' pour ce qui est à la racine. */
const dossier = (a) => pages.find((p) => p !== '/' && a.startsWith(p)) ?? '/';
/** Les sons sont communs : un jeu les veut si son code en parle. */
const parleDesSons = (page) =>
  fichiers.some((a) => a.endsWith('.js') && dossier(a) === page && lire(a).includes('/sons/'));

function fichiersDe(page) {
  const sons = page === '/farm/' || (page !== '/' && parleDesSons(page));
  return fichiers.filter((a) => {
    if (a.startsWith('/sons/')) return sons;
    if (a.startsWith('/modeles/')) return page === '/farm/';
    // La page des jeux et la ferme sortent du même build : leur code est rangé ensemble.
    return dossier(a) === page || (page === '/farm/' && a.startsWith('/assets/'));
  });
}

const jeux = pages.map((page) => ({
  page,
  fichiers: Object.fromEntries(fichiersDe(page).map((a) => [a, empreinte(lire(a))])),
}));
for (const { page, fichiers } of jeux) {
  // Le navigateur (sw.js) refuse une page dont un fichier manque à la liste, et ne finit jamais.
  const html = lire(`${page}index.html`).toString();
  const cites = [...html.matchAll(/(?:src|href)="(\/[^"]*assets\/[^"]+)"/g)].map((m) => m[1]);
  const manque = cites.filter((a) => !(a in fichiers));
  if (manque.length > 0) throw new Error(`${page} : ${manque.join(' ')} hors de la liste`);
}
// La page elle-même compte dans la version : elle peut changer seule.
const version = empreinte(
  JSON.stringify([jeux, pages.map((p) => empreinte(lire(`${p}index.html`)))]),
);
writeFileSync(DIST + SORTIE, JSON.stringify({ version, jeux }));

const poids = new Set(jeux.flatMap((j) => Object.keys(j.fichiers)));
const mo = [...poids].reduce((n, a) => n + lire(a).length, 0) / 1e6;
console.log(`${SORTIE} : ${pages.join(' ')} · ${poids.size} fichiers, ${mo.toFixed(1)} Mo`);
