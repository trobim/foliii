// Vérifie que chaque fichier suivi appartient à un territoire (voir CLAUDE.md).
// Vérifie aussi que docs/carte-du-code.md ne cite pas de fichier disparu.
// Avec AGENT=nom et BASE=ref, vérifie aussi que la branche ne touche que ce territoire.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const carte = JSON.parse(readFileSync(new URL('./territoires.json', import.meta.url), 'utf8'));
const proprio = (f) =>
  Object.entries(carte).find(([, dossiers]) =>
    dossiers.some((d) => (d.endsWith('/') ? f.startsWith(d) : f === d)),
  )?.[0];

const fichiers = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
const orphelins = fichiers.filter((f) => !proprio(f));
let ok = true;
if (orphelins.length) {
  console.error('Fichiers sans territoire :\n  ' + orphelins.join('\n  '));
  ok = false;
}

// La carte du code ne doit citer que des fichiers qui existent encore, chacun dans la couche de
// sa colonne (`neige.ts` existe dans plusieurs couches).
const COUCHES = ['packages/content/src/', 'packages/game-core/src/', 'apps/web/src/scene/'];
const existe = (nom, colonne) => {
  if (nom.includes('/') || colonne < 1 || colonne > 4)
    return fichiers.some((f) => `/${f}`.endsWith(`/${nom}`));
  return fichiers.includes((COUCHES[colonne - 1] ?? 'apps/web/src/ui/') + nom);
};
const disparus = readFileSync(new URL('../docs/carte-du-code.md', import.meta.url), 'utf8')
  .split('\n')
  .flatMap((ligne) => {
    const cases = ligne.startsWith('|') ? ligne.split('|').slice(1, -1) : [ligne];
    return cases.flatMap((texte, i) =>
      [...texte.matchAll(/`([\w./-]+\.tsx?)`/g)]
        .map((m) => m[1])
        .filter((nom) => !existe(nom, cases.length === 5 ? i : -1)),
    );
  });
if (disparus.length) {
  console.error('docs/carte-du-code.md cite des fichiers disparus :\n  ' + disparus.join('\n  '));
  ok = false;
}

const { AGENT, BASE } = process.env;
if (AGENT && BASE) {
  const changes = execSync(`git diff --name-only ${BASE}...HEAD`, { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const hors = changes.filter((f) => ![AGENT, 'commun'].includes(proprio(f)));
  if (hors.length) {
    console.error(`L'agent ${AGENT} touche hors de son territoire :\n  ` + hors.join('\n  '));
    ok = false;
  }
}
if (!ok) process.exit(1);
console.log(`Territoires OK (${fichiers.length} fichiers).`);
