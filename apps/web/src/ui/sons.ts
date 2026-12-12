import { NOURRITURES } from '@foliii/content';
import type { Evenement, Resultat } from '@foliii/game-core';
import type { Action } from '@foliii/game-core';

/**
 * J2+ : les premiers sons du jeu, joués avec Howler.js (fichiers MP3 de `public/sons/`, fabriqués
 * par `tools/sons/generer.mjs`). Howler est chargé à la demande, au premier son : il ne pèse rien
 * au démarrage et n'est jamais chargé si le joueur a coupé les sons. Aucune erreur de son
 * (navigateur muet, fichier absent) ne gêne le jeu.
 */
export type Son = 'crunch' | 'glouglou' | 'cri' | 'courrier' | 'couic' | 'ronron';

export const SONS: Readonly<Record<Son, { fichier: string; volume: number }>> = {
  /** Un cochon d'Inde mange. */
  crunch: { fichier: '/sons/crunch.mp3', volume: 0.35 },
  /** Un cochon d'Inde boit. */
  glouglou: { fichier: '/sons/glouglou.mp3', volume: 0.35 },
  /** « Couic couic ! » : le cri de joie d'un cochon d'Inde (friandise, envie satisfaite). */
  couic: { fichier: '/sons/couic.mp3', volume: 0.3 },
  /** Le ronron grave d'un cochon d'Inde content (câlin). */
  ronron: { fichier: '/sons/ronron.mp3', volume: 0.35 },
  /** Un bébé naît au nid : trois tout petits couics. */
  cri: { fichier: '/sons/cri.mp3', volume: 0.3 },
  /** Une carte postale arrive du Pérou. */
  courrier: { fichier: '/sons/courrier.mp3', volume: 0.4 },
};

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
  if (!oui) for (const h of prets.values()) h.stop();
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
