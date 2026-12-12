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

/**
 * « Crunch » : un cochon d'Inde qui grignote. Une dizaine de petits coups de dents rapides
 * (environ 8 par seconde), étouffés et réguliers, avec de minuscules miettes qui craquent.
 */
function crunch() {
  const s = vide(1.1);
  let bas = 0;
  let bas2 = 0;
  let haut = 0;
  let t0 = 0.02;
  const coups = [];
  while (t0 < 1.0) {
    coups.push([t0, 0.55 + 0.45 * hasard()]);
    t0 += 0.11 + 0.03 * hasard();
  }
  for (const [debut, force] of coups) {
    const duree = 0.05 + 0.02 * hasard();
    for (let k = 0; k < s.length; k++) {
      const t = k / TAUX - debut;
      if (t < 0 || t > duree) continue;
      const b = hasard() * 2 - 1;
      // Bruit adouci (deux passe-bas) moins le grave : un petit « tchk » mat, pas un claquement.
      bas += 0.25 * (b - bas);
      bas2 += 0.25 * (bas - bas2);
      haut += 0.02 * (bas2 - haut);
      const miette = hasard() < 0.03 ? 1.5 : 1;
      const a = Math.min(1, t / 0.006) * Math.exp(-t / (duree * 0.35));
      s[k] += (bas2 - haut) * a * force * miette;
    }
  }
  // Fondu d'entrée et de sortie de toute la mâchée.
  for (let k = 0; k < s.length; k++) {
    const x = k / s.length;
    s[k] *= Math.min(1, x / 0.08) * Math.min(1, (1 - x) / 0.25);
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

/**
 * Un « couic » de cochon d'Inde (le « wheek ») : un sifflement nasillard qui monte d'un coup
 * (« ouiiiK »), riche en harmoniques, un peu soufflé et jamais parfaitement stable.
 * Sons d'après la description des cris de cochons d'Inde (sifflement montant, 1 à 3 kHz,
 * nombreuses harmoniques, répétés en série quand ils réclament à manger).
 */
function couicUn(s, debut, duree, f0, f1, force) {
  let phase = 0;
  let derive = 0;
  let souffle = 0;
  const harmoniques = 9;
  for (let k = 0; k < s.length; k++) {
    const t = k / TAUX - debut;
    if (t < 0 || t > duree) continue;
    const x = t / duree;
    // Hauteur : démarre bas, monte vite (« oui »), file vers l'aigu (« iiiK »), petit décroché final.
    const monte = 1 - Math.pow(1 - Math.min(1, x / 0.75), 2.2);
    const chute = x > 0.88 ? 1 - 0.12 * ((x - 0.88) / 0.12) : 1;
    derive += 0.04 * ((hasard() * 2 - 1) * 0.02 - derive); // petite voix tremblée
    const f =
      (f0 + (f1 - f0) * monte) * chute * (1 + derive + 0.012 * Math.sin(2 * Math.PI * 31 * t));
    phase += (2 * Math.PI * f) / TAUX;
    // Timbre : harmoniques décroissantes, avec un creux sur la 2e (son nasillard, pas une flûte).
    let v = 0;
    for (let h = 1; h <= harmoniques; h++) {
      if (f * h > 5000) break; // pas d'aigus qui piquent l'oreille
      const a = (h === 2 ? 0.5 : 1) / Math.pow(h, 1.6);
      v += a * Math.sin(h * phase + h * h * 0.7);
    }
    // Un peu de souffle, surtout au début du cri.
    souffle += 0.35 * (hasard() * 2 - 1 - souffle);
    v += souffle * (0.15 - 0.1 * x);
    // Attaque douce, tenue, fin en fondu (un cri doux, jamais sec).
    const a = Math.min(1, t / 0.04) ** 2 * (x > 0.75 ? Math.max(0, (1 - x) / 0.25) ** 1.5 : 1);
    s[k] += v * a * force;
  }
}

/** Couic couic couic ! La série de cris joyeux d'un cochon d'Inde qui reçoit une friandise. */
function couic() {
  const s = vide(0.95);
  const cris = [
    [0.0, 0.2, 700, 1350, 0.7],
    [0.3, 0.22, 730, 1420, 0.85],
    [0.62, 0.28, 760, 1500, 1],
  ];
  for (const [debut, duree, f0, f1, force] of cris) couicUn(s, debut, duree, f0, f1, force);
  return s;
}

/** Petit cri de naissance : trois minuscules couics, plus aigus et plus courts (un bébé). */
function cri() {
  const s = vide(0.62);
  const cris = [
    [0.0, 0.12, 1100, 1800, 0.8],
    [0.18, 0.13, 1150, 1900, 0.9],
    [0.38, 0.16, 1200, 2000, 1],
  ];
  for (const [debut, duree, f0, f1, force] of cris) couicUn(s, debut, duree, f0, f1, force);
  return s;
}

/**
 * Ronron d'un cochon d'Inde content (câlin) : un grondement grave et doux, fait de petites
 * vibrations rapides (« rrrr-rrrr »), en deux souffles.
 */
function ronron() {
  const s = vide(1.0);
  const souffles = [
    [0.0, 0.42],
    [0.5, 0.46],
  ];
  let bas = 0;
  let bas2 = 0;
  for (const [debut, duree] of souffles) {
    let phase = 0;
    for (let k = 0; k < s.length; k++) {
      const t = k / TAUX - debut;
      if (t < 0 || t > duree) continue;
      const x = t / duree;
      // Vibrations : environ 24 petites impulsions par seconde.
      const rythme = 24 + 3 * Math.sin(2 * Math.PI * 1.3 * t);
      phase += rythme / TAUX;
      const p = phase % 1;
      const impulsion = Math.min(1, p / 0.12) ** 2 * Math.exp(-Math.max(0, p - 0.12) * 6);
      // Voix grave (bourdon vers 190 Hz) + bruit étouffé.
      const voix =
        Math.sin(2 * Math.PI * 190 * t) +
        0.5 * Math.sin(2 * Math.PI * 380 * t + 0.4) +
        0.2 * Math.sin(2 * Math.PI * 570 * t);
      const b = hasard() * 2 - 1;
      bas += 0.08 * (b - bas);
      bas2 += 0.08 * (bas - bas2);
      const enveloppe = Math.sin(Math.PI * Math.min(1, x)) ** 0.6;
      s[k] += (0.55 * voix + 2.2 * bas2) * impulsion * enveloppe;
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

/** Nettoyer : deux coups de balai doux (« fffh… fffh »). */
function balai() {
  const s = vide(0.75);
  for (const [debut, duree, force] of [
    [0, 0.28, 0.8],
    [0.36, 0.32, 1],
  ]) {
    let bas = 0;
    let haut = 0;
    for (let k = 0; k < s.length; k++) {
      const t = k / TAUX - debut;
      if (t < 0 || t > duree) continue;
      const x = t / duree;
      const b = hasard() * 2 - 1;
      // Le filtre s'ouvre pendant le coup : le balai glisse.
      const ouverture = 0.08 + 0.25 * x;
      bas += ouverture * (b - bas);
      haut += 0.03 * (bas - haut);
      s[k] += (bas - haut) * Math.sin(Math.PI * x) ** 1.5 * force;
    }
  }
  return s;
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

/** Pièces (acheter, confier un cochon d'Inde) : deux petites clochettes feutrées. */
function piece() {
  const s = vide(0.6);
  note(s, 0, 1046.5, 0.35, 0.8, 0.15);
  note(s, 0.09, 1568, 0.45, 0.7, 0.1);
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

/* ---------------------------------------------------------------------------------------------
 * Ambiances : des boucles légères qui tournent sans couture (la fin se fond dans le début).
 * ------------------------------------------------------------------------------------------- */

const BOUCLE = 16; // secondes
const FONDU = 2; // secondes de fondu enchaîné entre la fin et le début

/** Fabrique une boucle : rend BOUCLE + FONDU secondes, puis replie la fin sur le début. */
function boucle(fabriquer) {
  const long = fabriquer(BOUCLE + FONDU);
  const n = Math.round(BOUCLE * TAUX);
  const f = Math.round(FONDU * TAUX);
  const s = long.slice(0, n);
  for (let k = 0; k < f; k++) {
    const x = k / f;
    s[k] = s[k] * Math.sin((Math.PI / 2) * x) + long[n + k] * Math.cos((Math.PI / 2) * x);
  }
  s.boucle = true;
  return s;
}

/** Vent doux : bruit très filtré dont la force ondule lentement. */
function vent(secondes, force = 1) {
  const s = vide(secondes);
  let a = 0;
  let b = 0;
  let c = 0;
  for (let k = 0; k < s.length; k++) {
    const t = k / TAUX;
    // Souffle entre 100 et 900 Hz environ : audible aussi sur un haut-parleur de téléphone.
    a += 0.1 * (hasard() * 2 - 1 - a);
    b += 0.1 * (a - b);
    c += 0.015 * (b - c);
    const houle =
      0.55 + 0.3 * Math.sin(2 * Math.PI * 0.11 * t) + 0.15 * Math.sin(2 * Math.PI * 0.047 * t + 1);
    s[k] = (b - c) * houle * force;
  }
  return s;
}

/** Un oiseau au loin : deux ou trois petites notes qui glissent vers l'aigu. */
function oiseau(s, debut, force) {
  const base = 2600 + 900 * hasard();
  const notes = 2 + Math.floor(hasard() * 2);
  for (let n = 0; n < notes; n++) {
    let phase = 0;
    const d0 = debut + n * 0.14;
    const duree = 0.08;
    for (let k = Math.round(d0 * TAUX); k < s.length; k++) {
      const t = k / TAUX - d0;
      if (t > duree) break;
      const x = t / duree;
      phase += (2 * Math.PI * base * (1 + 0.25 * x)) / TAUX;
      s[k] += Math.sin(phase) * Math.sin(Math.PI * x) ** 2 * force;
    }
  }
}

/** Ambiance « Prairie » : vent léger et quelques oiseaux au loin. */
function ambiancePrairie() {
  return boucle((secondes) => {
    const s = vent(secondes);
    for (const debut of [1.3, 4.8, 7.1, 10.9, 13.6]) oiseau(s, debut, 0.04);
    return s;
  });
}

/** Ambiance « Brise » : seulement le vent, très calme. */
function ambianceBrise() {
  return boucle((secondes) => vent(secondes, 1.2));
}

/** Ambiance « Boîte à musique » : des notes lentes et rondes (gamme pentatonique). */
function ambianceBoite() {
  return boucle((secondes) => {
    const s = vide(secondes);
    const gamme = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    // Une petite mélodie fixe de 16 notes, une par seconde, puis le fondu enchaîné.
    const melodie = [0, 2, 4, 3, 2, 1, 0, 2, 3, 4, 5, 4, 2, 3, 1, 0];
    for (let n = 0; n < melodie.length; n++) note(s, n, gamme[melodie[n]], 1.6, 0.5, 0.05);
    for (let n = 0; n < secondes; n += 4) note(s, n + 0.5, 261.63, 2.5, 0.25, 0);
    return s;
  });
}

/**
 * Les sons à fabriquer, dans cet ordre (le hasard reproductible en dépend : ne pas réordonner).
 * crete : niveau maximal ; passeBas : coupe les aigus (Hz) ; debit : MP3 (les ambiances sont
 * plus longues, donc plus légères).
 */
const SONS = {
  crunch: { fabriquer: crunch, crete: 0.6, passeBas: 4500 },
  glouglou: { fabriquer: glouglou, crete: 0.4, passeBas: 4500 },
  cri: { fabriquer: cri, crete: 0.4, passeBas: 4500 },
  courrier: { fabriquer: courrier, crete: 0.85 },
  couic: { fabriquer: couic, crete: 0.4, passeBas: 4500 },
  ronron: { fabriquer: ronron, crete: 0.4, passeBas: 4500 },
  balai: { fabriquer: balai, crete: 0.4, passeBas: 5000 },
  hop: { fabriquer: hop, crete: 0.4 },
  pose: { fabriquer: pose, crete: 0.45, passeBas: 4000 },
  piece: { fabriquer: piece, crete: 0.4 },
  bravo: { fabriquer: bravo, crete: 0.45 },
  'ambiance-prairie': { fabriquer: ambiancePrairie, crete: 0.5, debit: '24k', taux: 22050 },
  'ambiance-brise': { fabriquer: ambianceBrise, crete: 0.5, debit: '24k', taux: 22050 },
  'ambiance-boite': { fabriquer: ambianceBoite, crete: 0.5, debit: '24k', taux: 22050 },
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
