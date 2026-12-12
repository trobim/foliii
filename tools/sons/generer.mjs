// Fabrique les sons du jeu par synthèse (aucun enregistrement, aucun service extérieur), puis les
// encode en MP3 avec ffmpeg dans apps/web/public/sons/. Contenu 100 % original.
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
const env = (t, attaque, duree) =>
  t < 0 || t > duree ? 0 : Math.min(1, t / attaque) * Math.pow(1 - t / duree, 2);

/** « Crunch » : trois petits croquants (bruit filtré, aigu puis grave), comme une carotte. */
function crunch() {
  const s = vide(0.42);
  const coups = [0, 0.11, 0.24];
  for (const [i, debut] of coups.entries()) {
    let bas = 0;
    let haut = 0;
    const duree = 0.09 + 0.02 * i;
    for (let k = 0; k < s.length; k++) {
      const t = k / TAUX - debut;
      if (t < 0 || t > duree) continue;
      const b = hasard() * 2 - 1;
      // Passe-bande grossier : un passe-bas moins un passe-bas plus lent.
      bas += 0.55 * (b - bas);
      haut += 0.08 * (b - haut);
      const grain = hasard() < 0.18 ? 1.8 : 1; // petits éclats secs
      s[k] += (bas - haut) * grain * env(t, 0.002, duree) * (0.9 - 0.15 * i);
    }
  }
  return s;
}

/** « Glou glou » : trois bulles qui montent, comme l'eau du biberon. */
function glouglou() {
  const s = vide(0.55);
  const bulles = [
    [0, 380, 0.11],
    [0.15, 470, 0.1],
    [0.3, 420, 0.14],
  ];
  for (const [debut, f0, duree] of bulles) {
    let phase = 0;
    for (let k = 0; k < s.length; k++) {
      const t = k / TAUX - debut;
      if (t < 0 || t > duree) continue;
      const f = f0 * (1 + 1.6 * (t / duree) ** 1.5);
      phase += (2 * Math.PI * f) / TAUX;
      s[k] += Math.sin(phase) * env(t, 0.006, duree) * 0.8;
    }
  }
  return s;
}

/** Petit cri de naissance : deux « ouik » montants et doux, avec un léger vibrato. */
function cri() {
  const s = vide(0.7);
  const ouiks = [
    [0, 0.22, 1500, 2300],
    [0.3, 0.3, 1600, 2600],
  ];
  for (const [debut, duree, f0, f1] of ouiks) {
    let phase = 0;
    for (let k = 0; k < s.length; k++) {
      const t = k / TAUX - debut;
      if (t < 0 || t > duree) continue;
      const x = t / duree;
      const f =
        (f0 + (f1 - f0) * Math.sin((x * Math.PI) / 2)) *
        (1 + 0.02 * Math.sin(2 * Math.PI * 28 * t));
      phase += (2 * Math.PI * f) / TAUX;
      const v = Math.sin(phase) + 0.3 * Math.sin(2 * phase) + 0.1 * Math.sin(3 * phase);
      s[k] += v * env(t, 0.02, duree) * 0.45;
    }
  }
  return s;
}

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

function wav(echantillons) {
  const max = echantillons.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const gain = 0.85 / max;
  const donnees = Buffer.alloc(echantillons.length * 2);
  echantillons.forEach((v, i) => {
    // Fondu de 5 ms à la fin : jamais de clic.
    const fin = Math.min(1, (echantillons.length - i) / (0.005 * TAUX));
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

mkdirSync(sortie, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'sons-'));
try {
  for (const [nom, fabriquer] of Object.entries({ crunch, glouglou, cri, courrier })) {
    const fichierWav = join(tmp, `${nom}.wav`);
    writeFileSync(fichierWav, wav(Array.from(fabriquer())));
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      fichierWav,
      '-ac',
      '1',
      '-b:a',
      '64k',
      join(sortie, `${nom}.mp3`),
    ]);
    console.log(`${nom}.mp3`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
