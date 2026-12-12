import { NOURRITURES } from '@foliii/content';
import type { Evenement, Resultat } from '@foliii/game-core';
import type { Action } from '@foliii/game-core';

/**
 * Les sons du jeu, joués avec Howler.js (fichiers MP3 de `public/sons/` : vrais enregistrements
 * libres, voir `tools/sons/SOURCES.md`, et quelques petits sons de `tools/sons/generer.mjs`). Howler est chargé à la demande, au premier son : il ne pèse rien
 * au démarrage et n'est jamais chargé si le joueur a coupé les sons. Aucune erreur de son
 * (navigateur muet, fichier absent) ne gêne le jeu.
 */
export type Son =
  | 'crunch'
  | 'glouglou'
  | 'cri'
  | 'courrier'
  | 'couic'
  | 'ronron'
  | 'balai'
  | 'hop'
  | 'pose'
  | 'piece'
  | 'bravo';

export const SONS: Readonly<Record<Son, { fichier: string; volume: number }>> = {
  /** Un cochon d'Inde mange. */
  crunch: { fichier: '/sons/crunch.mp3', volume: 0.5 },
  /** Un cochon d'Inde boit. */
  glouglou: { fichier: '/sons/glouglou.mp3', volume: 0.5 },
  /** « Couic couic ! » : le cri de joie d'un cochon d'Inde (friandise, envie satisfaite). */
  couic: { fichier: '/sons/couic.mp3', volume: 0.5 },
  /** Le ronron grave d'un cochon d'Inde content (câlin). */
  ronron: { fichier: '/sons/ronron.mp3', volume: 0.5 },
  /** Un bébé naît au nid : trois tout petits couics. */
  cri: { fichier: '/sons/cri.mp3', volume: 0.5 },
  /** Une carte postale arrive du Pérou. */
  courrier: { fichier: '/sons/courrier.mp3', volume: 0.5 },
  /** On nettoie la cabane (ou on prépare / défait le nid). */
  balai: { fichier: '/sons/balai.mp3', volume: 0.5 },
  /** On soulève un objet pour le déplacer. */
  hop: { fichier: '/sons/hop.mp3', volume: 0.5 },
  /** On pose ou on tourne un objet. */
  pose: { fichier: '/sons/pose.mp3', volume: 0.5 },
  /** Des pièces : un achat, un cochon d'Inde confié à un villageois. */
  piece: { fichier: '/sons/piece.mp3', volume: 0.5 },
  /** La récompense d'une quête. */
  bravo: { fichier: '/sons/bravo.mp3', volume: 0.5 },
};

/** Les ambiances au choix (vrais oiseaux des prés, très bas), en boucle douce derrière le jeu. */
export type Ambiance = 'alouette' | 'pipit' | 'sturnelle';
export const AMBIANCES: Readonly<Record<Ambiance, { fichier: string; volume: number }>> = {
  alouette: { fichier: '/sons/ambiance-alouette.mp3', volume: 0.35 },
  pipit: { fichier: '/sons/ambiance-pipit.mp3', volume: 0.35 },
  sturnelle: { fichier: '/sons/ambiance-sturnelle.mp3', volume: 0.35 },
};
/** L'ambiance jouée dans le jeu quand les sons sont activés. */
export const AMBIANCE_DU_JEU: Ambiance = 'pipit';

/**
 * Le son d'une action réussie du joueur (aucun pour les autres). Une friandise rare ou une envie
 * satisfaite fait crier de joie (« couic couic ! »), un câlin fait ronronner.
 */
export function sonDeLAction(
  action: Action,
  resultat: Pick<Resultat, 'ok'> & Partial<Pick<Resultat, 'message'>>,
): Son | null {
  if (!resultat.ok) return null;
  const m = resultat.message;
  if (m?.groupe === 'marche' && m.cle === 'envies.satisfaite') return 'couic';
  if (action.type === 'nourrir') {
    return NOURRITURES.find((n) => n.id === action.nourriture)?.rare ? 'couic' : 'crunch';
  }
  if (action.type === 'eau') return 'glouglou';
  if (action.type === 'calin') return 'ronron';
  if (action.type === 'nettoyer' || action.type === 'preparerNid' || action.type === 'defaireNid') {
    return 'balai';
  }
  if (action.type === 'deplacerObjet') return 'pose';
  if (action.type === 'acheter' || action.type === 'servirVillageois') return 'piece';
  if (action.type === 'recompenseQuete') return 'bravo';
  return null;
}

/** Le son d'une série d'événements (le plus important seulement : un seul son à la fois). */
export function sonDesEvenements(evenements: readonly Evenement[]): Son | null {
  if (evenements.some((e) => e.type === 'naissance')) return 'cri';
  if (evenements.some((e) => e.type === 'cartePostale')) return 'courrier';
  return null;
}

type Howl = import('howler').Howl;

let actifs = true;
let chargement: Promise<typeof import('howler')> | null = null;
const prets = new Map<Son, Howl>();

/** Le réglage « Sons » du joueur. Couper arrête aussi les sons en cours. */
export function activerSons(oui: boolean) {
  actifs = oui;
  if (!oui) {
    for (const h of prets.values()) h.stop();
    jouerAmbiance(null);
  }
}

export const sonsActifs = () => actifs;

function howler() {
  chargement ??= import('howler');
  return chargement;
}

/** Joue un son, s'ils sont activés. Ne lève jamais d'erreur. */
export function jouer(son: Son | null) {
  if (!son || !actifs || typeof window === 'undefined') return;
  howler()
    .then(({ Howl }) => {
      if (!actifs) return;
      let h = prets.get(son);
      if (!h) {
        const { fichier, volume } = SONS[son];
        h = new Howl({ src: [fichier], volume, preload: true });
        prets.set(son, h);
      }
      h.play();
    })
    .catch(() => {
      // Pas de son, tant pis : le jeu continue.
    });
}

let ambianceVoulue: Ambiance | null = null;
const boucles = new Map<Ambiance, Howl>();

/** Arrête l'ambiance quand la page est cachée, la reprend au retour. */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    for (const [id, h] of boucles) {
      if (document.hidden || id !== ambianceVoulue) h.pause();
      else if (!h.playing()) h.play();
    }
  });
}

/** Lance une ambiance en boucle (ou l'arrête avec null). Une seule à la fois. Jamais d'erreur. */
export function jouerAmbiance(id: Ambiance | null) {
  ambianceVoulue = id && actifs ? id : null;
  for (const [autre, h] of boucles) if (autre !== ambianceVoulue) h.pause();
  const voulue = ambianceVoulue;
  if (!voulue || typeof window === 'undefined') return;
  howler()
    .then(({ Howl }) => {
      if (ambianceVoulue !== voulue) return;
      let h = boucles.get(voulue);
      if (!h) {
        const { fichier, volume } = AMBIANCES[voulue];
        h = new Howl({ src: [fichier], volume, loop: true, preload: true });
        boucles.set(voulue, h);
      }
      if (!h.playing() && !document.hidden) h.play();
    })
    .catch(() => {
      // Pas d'ambiance, tant pis : le jeu continue.
    });
}
