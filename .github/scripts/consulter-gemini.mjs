// Pose une question (texte + images) à un modèle Gemini et écrit sa réponse en Markdown.
// Lit docs/propositions/consultation/question.json, écrit docs/propositions/consultation/reponse.md.
import { readFileSync, writeFileSync } from 'node:fs';

const cle = process.env.GEMINI_API_KEY;
if (!cle) {
  console.error('GEMINI_API_KEY absent.');
  process.exit(1);
}
const MODELES = ['gemini-3.1-pro-preview', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const dossier = 'docs/propositions/consultation';
const { images, question } = JSON.parse(readFileSync(`${dossier}/question.json`, 'utf8'));
const parts = [{ text: question }];
for (const chemin of images) {
  const mime = chemin.endsWith('.png') ? 'image/png' : 'image/jpeg';
  parts.push({ inline_data: { mime_type: mime, data: readFileSync(chemin).toString('base64') } });
}
for (const modele of MODELES) {
  const rep = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': cle },
      body: JSON.stringify({ contents: [{ parts }] }),
    },
  );
  const json = await rep.json();
  if (!rep.ok) {
    console.warn(`échec ${modele} ${rep.status} ${JSON.stringify(json).slice(0, 800)}`);
    continue;
  }
  const texte = (json.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? '')
    .join('');
  if (!texte) {
    console.warn(`${modele} : réponse vide`);
    continue;
  }
  writeFileSync(`${dossier}/reponse.md`, `<!-- modèle : ${modele} -->\n\n${texte}\n`);
  console.log(`ok (${modele}), ${texte.length} caractères`);
  process.exit(0);
}
process.exit(1);
