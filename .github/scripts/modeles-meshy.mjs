// Génère avec Meshy les modèles listés dans tools/meshy/modeles.json qui n'existent pas encore.
// Entrées vérifiées strictement : le job détient la clé Meshy et un droit d'écriture sur le repo.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const SORTIE = 'apps/web/public/modeles';
const SLUG = /^[a-z0-9-]{1,60}$/;
const IMAGE = /^tools\/meshy\/images\/[a-z0-9-]{1,60}\.(png|jpg|jpeg|webp)$/;
const OPTIONS = new Set([
  'polycount',
  'texture-size',
  'topology',
  'pbr',
  'ai-model',
  'texture-prompt',
]);

const { modeles } = JSON.parse(readFileSync('tools/meshy/modeles.json', 'utf8'));
let echecs = 0;
for (const m of modeles) {
  if (!SLUG.test(m.slug ?? '')) throw new Error(`slug refusé : ${m.slug}`);
  if (m.image && !IMAGE.test(m.image)) throw new Error(`image refusée : ${m.image}`);
  if (!m.image && typeof m.prompt !== 'string') throw new Error(`prompt manquant : ${m.slug}`);
  if (existsSync(`${SORTIE}/${m.slug}.glb`) && !process.env.TOUT_REFAIRE) {
    console.log(`déjà fait : ${m.slug}`);
    continue;
  }
  const args = ['tools/meshy/meshy-generate.mjs', '--output', SORTIE, '--slug', m.slug];
  if (m.image) args.push('--mode', 'image-to-3d', '--image', m.image);
  else args.push('--mode', 'text-to-3d', '--prompt', m.prompt);
  for (const [cle, val] of Object.entries(m.options ?? {})) {
    if (!OPTIONS.has(cle)) throw new Error(`option refusée : ${cle}`);
    args.push(`--${cle}`);
    if (val !== true) args.push(String(val));
  }
  try {
    execFileSync('node', args, { stdio: 'inherit', timeout: 20 * 60_000 });
  } catch {
    console.warn(`échec : ${m.slug}`);
    echecs++;
  }
}
if (echecs) process.exit(1);
