// Fabrique les petits sons synthétiques du jeu (courrier, soulever, poser, bravo) et les encode
// en MP3 avec ffmpeg dans apps/web/public/sons/. Les cris de cochons d'Inde, le grignotage, le
// balai, l'eau, les pièces et les ambiances sont de vrais enregistrements libres : voir SOURCES.md.
// Usage : node tools/sons/generer.mjs   (ffmpeg doit être installé)
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TAUX = 44100;
const sortie = fileURLToPath(new URL('../../apps/web/public/sons/', import.meta.url));

// Hasard reproductible : les mêmes sons à chaque génération.
let graine = 20261212;
const hasard = () => {
  graine = (graine * 1664525 + 1013904223) >>> 0;
  return graine / 2 ** 32;
};

const vide = (secondes) => new Float32Array(Math.round(secondes * TAUX));

/** Courrier : un petit carillon de deux notes (la carte postale arrive). */
function courrier() {
  const s = vide(0.9);
  const notes = [
    [0, 1318.5],
    [0.14, 1760],
  ];
  for (const [debut, f] of notes) {
    for (let k = 0; k < s.length; k++) {
      const t = k / TAUX - debut;
      if (t < 0) continue;
      const a = Math.exp(-t * 6) * Math.min(1, t / 0.004);
      s[k] += a * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * 2 * f * t)) * 0.45;
    }
  }
  return s;
}

function wav(echantillons, crete = 0.85, enBoucle = false) {
  // Tous les sons au même niveau moyen, bas (-28 dB), sans jamais dépasser la crête demandée :
  // aucun son ne doit surprendre plus fort que les autres.
  const max = echantillons.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const actifs = echantillons.filter((v) => Math.abs(v) > max * 0.05);
  const rms = Math.sqrt(actifs.reduce((m, v) => m + v * v, 0) / (actifs.length || 1)) || 1;
  const gain = Math.min(crete / max, 0.04 / rms);
  const donnees = Buffer.alloc(echantillons.length * 2);
  echantillons.forEach((v, i) => {
    // Fondu de 5 ms à la fin : jamais de clic.
    const fin = enBoucle ? 1 : Math.min(1, (echantillons.length - i) / (0.005 * TAUX));
    donnees.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * gain * fin)) * 32767), i * 2);
  });
  const tete = Buffer.alloc(44);
  tete.write('RIFF', 0);
  tete.writeUInt32LE(36 + donnees.length, 4);
  tete.write('WAVEfmt ', 8);
  tete.writeUInt32LE(16, 16);
  tete.writeUInt16LE(1, 20);
  tete.writeUInt16LE(1, 22);
  tete.writeUInt32LE(TAUX, 24);
  tete.writeUInt32LE(TAUX * 2, 28);
  tete.writeUInt16LE(2, 32);
  tete.writeUInt16LE(16, 34);
  tete.write('data', 36);
  tete.writeUInt32LE(donnees.length, 40);
  return Buffer.concat([tete, donnees]);
}

/* ---------------------------------------------------------------------------------------------
 * Petits bruits des gestes du joueur : courts, ronds, jamais aigus.
 * ------------------------------------------------------------------------------------------- */

/** Une petite note ronde (sinus + une harmonique), qui s'éteint toute seule. */
function note(s, debut, f, duree, force = 1, harmonique = 0.2) {
  for (let k = 0; k < s.length; k++) {
    const t = k / TAUX - debut;
    if (t < 0 || t > duree) continue;
    const a = Math.min(1, t / 0.005) * Math.exp((-t * 5) / duree);
    s[k] +=
      a * force * (Math.sin(2 * Math.PI * f * t) + harmonique * Math.sin(2 * Math.PI * 2 * f * t));
  }
}

/** Soulever un objet : un petit « bloup » qui monte. */
function hop() {
  const s = vide(0.2);
  let phase = 0;
  for (let k = 0; k < s.length; k++) {
    const t = k / TAUX;
    const x = t / 0.16;
    if (x > 1) break;
    phase += (2 * Math.PI * (320 + 380 * x * x)) / TAUX;
    s[k] = Math.sin(phase) * Math.sin(Math.PI * x) ** 2;
  }
  return s;
}

/** Poser un objet : un « toc » de bois, mat et doux. */
function pose() {
  const s = vide(0.22);
  note(s, 0, 420, 0.18, 1, 0.1);
  note(s, 0, 1150, 0.06, 0.25, 0);
  let bas = 0;
  for (let k = 0; k < 0.02 * TAUX; k++) {
    bas += 0.2 * (hasard() * 2 - 1 - bas);
    s[k] += bas * (1 - k / (0.02 * TAUX)) * 0.6;
  }
  return s;
}

/** Récompense de quête : trois notes de marimba qui montent (do, mi, sol). */
function bravo() {
  const s = vide(1.0);
  note(s, 0, 523.25, 0.45, 0.8, 0.35);
  note(s, 0.13, 659.25, 0.45, 0.85, 0.35);
  note(s, 0.26, 783.99, 0.7, 1, 0.35);
  return s;
}

/**
 * Les sons à fabriquer, dans cet ordre (le hasard reproductible en dépend : ne pas réordonner).
 * crete : niveau maximal ; passeBas : coupe les aigus (Hz) ; debit : MP3 (les ambiances sont
 * plus longues, donc plus légères).
 */
const SONS = {
  courrier: { fabriquer: courrier, crete: 0.85 },
  hop: { fabriquer: hop, crete: 0.4 },
  pose: { fabriquer: pose, crete: 0.45, passeBas: 4000 },
  bravo: { fabriquer: bravo, crete: 0.45 },
};

mkdirSync(sortie, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'sons-'));
try {
  for (const [nom, { fabriquer, crete, passeBas, debit, taux }] of Object.entries(SONS)) {
    const echantillons = fabriquer();
    const fichierWav = join(tmp, `${nom}.wav`);
    writeFileSync(fichierWav, wav(Array.from(echantillons), crete, echantillons.boucle));
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      fichierWav,
      ...(passeBas ? ['-af', `lowpass=f=${passeBas}`] : []),
      '-ac',
      '1',
      ...(taux ? ['-ar', String(taux)] : []),
      '-b:a',
      debit ?? '64k',
      join(sortie, `${nom}.mp3`),
    ]);
    console.log(`${nom}.mp3`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
