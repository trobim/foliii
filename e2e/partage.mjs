// Joue une part des parcours : `node e2e/partage.mjs 3/8` joue la 3e part sur 8.
// La CI lance les parts en même temps, chacune sur sa machine. Les parcours sont distribués un par
// un, comme des cartes : les fichiers lents (naissances, placement…) se répartissent sur toutes les
// parts, alors que `--shard` de Playwright donne des blocs qui se suivent, donc des parts inégales.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [part, total] = (process.argv[2] ?? '').split('/').map(Number);
if (!(Number.isInteger(part) && Number.isInteger(total) && part >= 1 && part <= total)) {
  console.error('Usage : node e2e/partage.mjs <part>/<total>, par exemple 3/8');
  process.exit(2);
}

const playwright = (args, options) =>
  spawnSync('pnpm', ['exec', 'playwright', 'test', ...args], { encoding: 'utf8', ...options });
/** Les lignes « [projet] › fichier:ligne:colonne › titre » de `playwright test --list`. */
const lister = (args) => {
  const { status, stdout, stderr } = playwright([...args, '--list', '--reporter=list']);
  if (status !== 0) {
    console.error(stdout, stderr);
    process.exit(status ?? 1);
  }
  return stdout.split('\n').filter((l) => l.startsWith('  ['));
};

const tous = lister([]);
const miens = tous.filter((_, i) => i % total === part - 1);
const liste = join(mkdtempSync(join(tmpdir(), 'parcours-')), 'liste.txt');
writeFileSync(liste, miens.join('\n'));

// Un titre que Playwright relirait mal sortirait de toutes les parts sans bruit : on compare.
const relus = lister(['--test-list', liste]);
if (relus.join('\n') !== miens.join('\n')) {
  console.error(`Part ${part}/${total} : ${miens.length} parcours choisis, ${relus.length} relus.`);
  console.error(miens.filter((l) => !relus.includes(l)).join('\n'));
  process.exit(1);
}

console.log(`Part ${part}/${total} : ${miens.length} parcours sur ${tous.length}.`);
process.exit(
  playwright(['--test-list', liste, ...process.argv.slice(3)], { stdio: 'inherit' }).status ?? 1,
);
