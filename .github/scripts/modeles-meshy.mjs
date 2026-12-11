// Génère avec Meshy les modèles listés dans tools/meshy/modeles.json qui n'existent pas encore.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const { sortie, modeles } = JSON.parse(readFileSync('tools/meshy/modeles.json', 'utf8'));
let echecs = 0;
for (const m of modeles) {
  if (existsSync(`${sortie}/${m.slug}.glb`) && !process.env.TOUT_REFAIRE) {
    console.log(`déjà fait : ${m.slug}`);
    continue;
  }
  const args = ['tools/meshy/meshy-generate.mjs', '--output', sortie, '--slug', m.slug];
  if (m.image) args.push('--mode', 'image-to-3d', '--image', m.image);
  else args.push('--mode', 'text-to-3d', '--prompt', m.prompt);
  for (const [cle, val] of Object.entries(m.options ?? {})) {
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
