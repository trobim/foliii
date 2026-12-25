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

// La carte du code ne doit citer que des fichiers qui existent encore.
const noms = [
  ...readFileSync(new URL('../docs/carte-du-code.md', import.meta.url), 'utf8').matchAll(
    /`([\w./-]+\.tsx?)`/g,
  ),
].map((m) => m[1]);
const disparus = [...new Set(noms)].filter((n) => !fichiers.some((f) => `/${f}`.endsWith(`/${n}`)));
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
