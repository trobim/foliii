import type { Evenement, Resultat } from '@foliii/game-core';
import type { Action } from '@foliii/game-core';

/**
 * J2+ : les premiers sons du jeu, joués avec Howler.js (fichiers MP3 de `public/sons/`, fabriqués
 * par `tools/sons/generer.mjs`). Howler est chargé à la demande, au premier son : il ne pèse rien
 * au démarrage et n'est jamais chargé si le joueur a coupé les sons. Aucune erreur de son
 * (navigateur muet, fichier absent) ne gêne le jeu.
 */
export type Son = 'crunch' | 'glouglou' | 'cri' | 'courrier';

export const SONS: Readonly<Record<Son, { fichier: string; volume: number }>> = {
  /** Un cochon d'Inde mange. */
  crunch: { fichier: '/sons/crunch.mp3', volume: 0.6 },
  /** Un cochon d'Inde boit. */
  glouglou: { fichier: '/sons/glouglou.mp3', volume: 0.55 },
  /** Un bébé naît au nid. */
  cri: { fichier: '/sons/cri.mp3', volume: 0.45 },
  /** Une carte postale arrive du Pérou. */
  courrier: { fichier: '/sons/courrier.mp3', volume: 0.4 },
};

/** Le son d'une action réussie du joueur (aucun pour les autres). */
export function sonDeLAction(action: Action, resultat: Pick<Resultat, 'ok'>): Son | null {
  if (!resultat.ok) return null;
  if (action.type === 'nourrir') return 'crunch';
  if (action.type === 'eau') return 'glouglou';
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
