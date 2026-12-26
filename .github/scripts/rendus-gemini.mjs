// Génère les rendus de propositions avec l'API Gemini (images).
// Lit docs/propositions/prompts.json, écrit docs/propositions/rendus/<id>.png.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const cle = process.env.GEMINI_API_KEY;
if (!cle) {
  console.error('GEMINI_API_KEY absent : ajoute le secret dans les réglages du repo.');
  process.exit(1);
}
const MODELES = ['gemini-3.1-flash-image-preview', 'gemini-2.5-flash-image'];
const dossier = 'docs/propositions';
const { contexte, rendus } = JSON.parse(readFileSync(`${dossier}/prompts.json`, 'utf8'));
mkdirSync(`${dossier}/rendus`, { recursive: true });

async function generer(modele, rendu) {
  const parts = [{ text: `${contexte}\n\n${rendu.texte}` }];
  for (const ref of rendu.references ?? []) {
    const data = readFileSync(ref.startsWith('rendus/') ? `${dossier}/${ref}` : `${dossier}/references/${ref}`).toString('base64');
    parts.push({ inline_data: { mime_type: 'image/png', data } });
  }
  const rep = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': cle },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          imageConfig: { aspectRatio: rendu.ratio ?? '1:1', imageSize: '2K' },
        },
      }),
    },
  );
  const json = await rep.json();
  if (!rep.ok) throw new Error(`${modele} ${rep.status} ${JSON.stringify(json).slice(0, 1200)}`);
  const image = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  const donnees = image?.inlineData?.data ?? image?.inline_data?.data;
  if (!donnees) throw new Error(`${modele} : pas d'image (${JSON.stringify(json).slice(0, 1200)})`);
  return Buffer.from(donnees, 'base64');
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0;
async function un(rendu) {
  const sortie = `${dossier}/rendus/${rendu.id}.png`;
  if (existsSync(sortie) && !process.env.TOUT_REFAIRE) {
    console.log(`déjà fait : ${rendu.id}`);
    return;
  }
  let fait = false;
  for (const modele of MODELES) {
    try {
      writeFileSync(sortie, await generer(modele, rendu));
      console.log(`ok : ${rendu.id} (${modele})`);
      fait = true;
      await pause(1000); // reste sous la limite de requêtes par minute
      break;
    } catch (e) {
      console.warn(`échec : ${rendu.id} : ${e.message}`);
    }
  }
  if (!fait) echecs++;
}
const file = [...rendus];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let r = file.shift(); r; r = file.shift()) await un(r);
  }),
);
if (echecs) process.exit(1);
