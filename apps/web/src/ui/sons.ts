import { FRUITS, NOURRITURES } from '@foliii/content';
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

/**
 * Les musiques de fond, choisies dans le menu, jouées en boucle, bas, en flux.
 * Choisies par Fabio (12 décembre 2026). L'ordre ici est celui des choix ; la première est
 * celle par défaut. Crédits dans tools/sons/SOURCES.md.
 */
export const MUSIQUES = {
  fatCat: { nom: 'Fat Cat', fichier: '/sons/musique-fat-cat.mp3', volume: 0.25 },
  funFair: { nom: 'Fun Fair', fichier: '/sons/musique-fun-fair.mp3', volume: 0.25 },
  playdate: { nom: 'Playdate', fichier: '/sons/musique-playdate.mp3', volume: 0.25 },
  rabbitRun: { nom: 'Rabbit Run', fichier: '/sons/musique-rabbit-run.mp3', volume: 0.25 },
} as const satisfies Readonly<Record<string, { nom: string; fichier: string; volume: number }>>;
export type Musique = keyof typeof MUSIQUES & string;
/** Les choix de musique, dans l'ordre. */
export const LISTE_MUSIQUES = Object.keys(MUSIQUES) as Musique[];
/** La musique jouée par défaut (la première de la liste, ou aucune). */
export const MUSIQUE_PAR_DEFAUT: Musique | null = LISTE_MUSIQUES[0] ?? null;
export const estMusique = (x: unknown): x is Musique =>
  typeof x === 'string' && Object.hasOwn(MUSIQUES, x);

/**
 * Le son d'une action réussie du joueur (aucun pour les autres). Une friandise rare ou une envie
 * satisfaite fait crier de joie (« couic couic ! »), un câlin fait ronronner.
 */
export function sonDeLAction(
  action: Action,
  resultat: Pick<Resultat, 'ok'> & Partial<Pick<Resultat, 'message' | 'neige' | 'monde'>>,
): Son | null {
  if (!resultat.ok) return null;
  // J7 : un Givre (ou Poupi) qui vient à la ferme, c'est la fête ; sinon le geste fait son bruit.
  if (resultat.neige?.adopte || resultat.monde?.adopte || resultat.monde?.pouvoir) return 'bravo';
  if (action.type === 'momentMonde') return 'crunch';
  if (action.type === 'champignonMonde') return 'couic';
  if (action.type === 'momentNeige') return 'crunch';
  if (action.type === 'gesteNeige') {
    if (resultat.neige?.resultat === 'champignon') return 'couic';
    if (action.geste === 'offrir') return resultat.neige?.resultat === 'adore' ? 'crunch' : null;
    return resultat.neige?.resultat === 'adore' ? 'couic' : null;
  }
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
  // Maison en modules : un module posé fait « pose », un module rangé rend ses pièces.
  if (action.type === 'poserModule') return 'pose';
  if (action.type === 'retirerModule') return 'piece';
  // Potager et verger : on pose une graine ou un arbre, on cueille d'un « hop », et un fruit
  // (friandise) fait couiner de joie comme le champignon.
  if (action.type === 'planter' || action.type === 'planterArbre') return 'pose';
  if (['recolter', 'cueillir', 'cueillirSerre'].includes(action.type)) return 'hop';
  if (action.type === 'donnerRecolte') {
    return FRUITS.some((f) => f.id === action.recolte) ? 'couic' : 'crunch';
  }
  if (action.type === 'acheter' || action.type === 'servirVillageois') return 'piece';
  // Appui long : un objet vendu rend des pièces ; rangé ou sorti de la réserve, il se pose.
  if (action.type === 'vendreObjet') return 'piece';
  if (action.type === 'rangerObjet' || action.type === 'sortirDeReserve') return 'pose';
  if (action.type === 'recompenseQuete' || action.type === 'recompenseQueteDuJour') return 'bravo';
  if (action.type === 'cadeauJour' || action.type === 'cadeauxLettres') return 'bravo';
  // Cache-cache : Chocolat trouvée crie de joie (avec ou sans pièces).
  if (action.type === 'cacheCache' && action.trouvee) return 'couic';
  return null;
}

/** Le son d'une série d'événements (le plus important seulement : un seul son à la fois). */
export function sonDesEvenements(evenements: readonly Evenement[]): Son | null {
  if (evenements.some((e) => e.type === 'naissance')) return 'cri';
  if (evenements.some((e) => e.type === 'cartePostale')) return 'courrier';
  // Maison en modules : les modules offerts d'un ancien joueur, c'est un cadeau.
  if (evenements.some((e) => e.type === 'maisonOfferte')) return 'bravo';
  return null;
}

type Howl = import('howler').Howl;

/** Volumes de départ des curseurs de Réglages (choisis par Fabio, 12 décembre 2026). */
export const EFFETS_PAR_DEFAUT = 0.3;
export const VOLUME_MUSIQUE_PAR_DEFAUT = 0.1;

/** Volume des effets choisi par le joueur (0 à 1, 0 = coupés). */
let effets = EFFETS_PAR_DEFAUT;
let chargement: Promise<typeof import('howler')> | null = null;
const prets = new Map<Son, Howl>();

/** Ramène un volume de réglage entre 0 et 1. */
export const bornerVolume = (v: unknown, defaut = 1): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : defaut;

/** Le volume des effets choisi dans Réglages (0 à 1). À 0, les sons en cours s'arrêtent. */
export function reglerEffets(v: number) {
  effets = bornerVolume(v);
  if (effets === 0) for (const h of prets.values()) h.stop();
}

function howler() {
  chargement ??= import('howler');
  return chargement;
}

/** Joue un son, s'ils sont activés. Ne lève jamais d'erreur. */
export function jouer(son: Son | null) {
  if (!son || effets === 0 || typeof window === 'undefined') return;
  howler()
    .then(({ Howl }) => {
      if (effets === 0) return;
      let h = prets.get(son);
      if (!h) {
        const { fichier, volume } = SONS[son];
        h = new Howl({ src: [fichier], volume, preload: true });
        prets.set(son, h);
      }
      h.volume(SONS[son].volume * effets);
      h.play();
    })
    .catch(() => {
      // Pas de son, tant pis : le jeu continue.
    });
}

/**
 * Charge les petits sons pendant l'écran d'accueil (ils comptent dans la barre de chargement) :
 * le premier « crunch » part sans attendre. `onProgres(charges, total)` est appelé à chaque son
 * prêt (ou en échec : un son absent ne bloque pas l'entrée). Sons coupés (`volume` 0, le réglage
 * du joueur) : rien n'est chargé.
 */
export function prechargerSons(
  volume: number,
  onProgres: (charges: number, total: number) => void,
): void {
  const liste = Object.keys(SONS) as Son[];
  if (volume <= 0 || typeof window === 'undefined') {
    onProgres(0, 0);
    return;
  }
  let charges = 0;
  const fini = () => onProgres(++charges, liste.length);
  onProgres(0, liste.length);
  howler()
    .then(({ Howl }) => {
      for (const son of liste) {
        const existant = prets.get(son);
        // Déjà chargé, ou déjà en échec (il ne dira plus rien) : compté comme fini.
        if (existant && existant.state() !== 'loading') {
          fini();
          continue;
        }
        const h =
          existant ??
          new Howl({ src: [SONS[son].fichier], volume: SONS[son].volume, preload: true });
        prets.set(son, h);
        h.once('load', fini);
        h.once('loaderror', fini);
      }
    })
    .catch(() => {
      // Howler introuvable : on entre quand même, sans sons.
      charges = liste.length - 1;
      fini();
    });
}

let musiqueVoulue: Musique | null = null;
/** Volume de la musique choisi dans Réglages (0 à 1). */
let volumeMusique = VOLUME_MUSIQUE_PAR_DEFAUT;
const morceaux = new Map<Musique, Howl>();

/** Règle le volume de la musique (0 à 1) ; s'applique tout de suite au morceau en cours. */
export function reglerMusique(v: number) {
  volumeMusique = bornerVolume(v);
  for (const [id, h] of morceaux) h.volume(MUSIQUES[id].volume * volumeMusique);
}

/** Met la musique en pause quand la page est cachée, la reprend au retour. */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    for (const [id, h] of morceaux) {
      if (document.hidden || id !== musiqueVoulue) h.pause();
      else if (!h.playing()) h.play();
    }
  });
}

/**
 * Lance une musique en boucle (ou l'arrête avec null). Une seule à la fois. Si le navigateur
 * refuse le son avant le premier toucher, elle démarre dès que le joueur touche l'écran.
 */
export function jouerMusique(id: Musique | null) {
  musiqueVoulue = id;
  for (const [autre, h] of morceaux) if (autre !== id) h.pause();
  if (!id || !estMusique(id) || typeof window === 'undefined') return;
  howler()
    .then(({ Howl }) => {
      if (musiqueVoulue !== id) return;
      let h = morceaux.get(id);
      if (!h) {
        const { fichier, volume } = MUSIQUES[id];
        const nouveau = new Howl({
          src: [fichier],
          volume: volume * volumeMusique,
          loop: true,
          html5: true,
        });
        nouveau.on('playerror', () => {
          nouveau.once('unlock', () => {
            if (musiqueVoulue === id && !document.hidden) nouveau.play();
          });
        });
        morceaux.set(id, nouveau);
        h = nouveau;
      }
      if (!h.playing() && !document.hidden) h.play();
    })
    .catch(() => {
      // Pas de musique, tant pis : le jeu continue.
    });
}
