/**
 * L'album d'autocollants, commun à tous les jeux (choix de Fabio, 27 décembre 2026) : six
 * autocollants par jeu, le dernier doré, et une couronne pour qui en a un de chaque jeu.
 *
 * Un autocollant se gagne seulement avec ce que son jeu sauvegarde déjà : une mesure (un nombre qui
 * ne redescend jamais, lu dans la sauvegarde) atteint `but`. Rien de plus à garder dans le compte.
 * Un nouveau jeu = six lignes de plus, ses images dans `apps/web/public/autocollants/` et ses
 * mesures (`packages/protocol/src/mesures.ts`). Voir docs/decisions/0021-album-autocollants.md.
 */
import { t, traduire } from '@foliii/langues';
import type { JeuId } from './jeux';

export interface Autocollant {
  /** `<jeu>-<rang>` : aussi le nom de son image. Ne change jamais. */
  id: string;
  jeu: JeuId;
  /** Sous l'image, dans l'album. */
  titre: string;
  /** Dans la fenêtre « Nouvel autocollant ! ». */
  texte: string;
  mesure: string;
  but: number;
}

/** Les nombres d'une sauvegarde qui font gagner des autocollants. */
export type Mesures = Readonly<Record<string, number>>;

type Ligne = readonly [titre: string, texte: string, mesure: string, but: number];

/** `niveaux` : combien de niveaux sont gagnés. */
const niveau = (n: number): Ligne => [
  t('Niveau {n}', { n }),
  t('Tu as réussi le niveau {n}.', { n }),
  'niveaux',
  n,
];
/** À la ferme, `niveau` est celui du joueur. */
const niveauFerme = (n: number): Ligne => [
  t('Niveau {n}', { n }),
  t('Ta ferme est au niveau {n}.', { n }),
  'niveau',
  n,
];
/** `parfaits` : combien de niveaux gagnés avec le maximum d'étoiles. */
const parfaits = (n: number): Ligne => [
  t('{n} niveaux parfaits', { n }),
  t('Tu as réussi {n} niveaux à la perfection.', { n }),
  'parfaits',
  n,
];

const LIGNES: Readonly<Record<JeuId, readonly Ligne[]>> = {
  farm: [
    [t('Premier bébé'), t('Un bébé est arrivé dans ta ferme.'), 'bebes', 1],
    [
      t('{n} cochons d’Inde', { n: 10 }),
      t('Tu as accueilli {n} cochons d’Inde.', { n: 10 }),
      'cochons',
      10,
    ],
    niveauFerme(5),
    [t('Un Givre apprivoisé'), t('Un Givre sauvage te fait confiance.'), 'givres', 1],
    [t('{n} sortes', { n: 10 }), t('Ton carnet a {n} sortes.', { n: 10 }), 'sortes', 10],
    niveauFerme(20),
  ],
  metal: [
    [t('Premier boss'), t('Tu as battu ton premier boss.'), 'potager', 1],
    [t('Le volcan'), t('Tu as traversé le volcan.'), 'volcan', 1],
    [t('Sous la mer'), t('Tu as conquis le fond de la mer.'), 'palais', 1],
    [t('Les dinosaures'), t('Les dinosaures te respectent.'), 'cratere', 1],
    [t('Les pyramides'), t('Tu as percé le secret des pyramides.'), 'pyramide', 1],
    [
      t('{n} niveaux difficiles', { n: 5 }),
      t('Tu as fini {n} niveaux en difficile.', { n: 5 }),
      'difficiles',
      5,
    ],
  ],
  pop: [
    niveau(5),
    niveau(10),
    [t('Premier bouquet'), t('Ton loto a fait un bouquet entier.'), 'fleurs', 7],
    niveau(40),
    parfaits(10),
    niveau(100),
  ],
  guard: [niveau(5), niveau(10), niveau(20), niveau(40), parfaits(10), niveau(60)],
  tricycle: [
    [t('Première tournée'), t('Tu as fini ta première tournée.'), 'niveaux', 1],
    [t('Le port'), t('Tu es arrivé jusqu’au port.'), 'niveaux', 5],
    [t('La neige'), t('Tu as roulé dans la neige.'), 'niveaux', 11],
    [t('La nuit'), t('Tu as livré en pleine nuit.'), 'niveaux', 16],
    [t('La fête foraine'), t('Tu es arrivé jusqu’à la fête foraine.'), 'niveaux', 20],
    [
      t('{n} tournées parfaites', { n: 10 }),
      t('Tu as fait {n} tournées parfaites.', { n: 10 }),
      'parfaits',
      10,
    ],
  ],
  machine: [niveau(3), niveau(5), niveau(10), niveau(20), niveau(40), niveau(80)],
  steam: [
    [t('Premier niveau'), t('L’usine est sauvée !'), 'niveaux', 1],
    niveau(5),
    niveau(10),
    niveau(15),
    parfaits(10),
    niveau(50),
  ],
  cannon: [
    [t('Première victoire'), t('Les renards ont filé.'), 'niveaux', 1],
    niveau(10),
    [t('Sur la lune'), t('Tu as gagné jusqu’à la lune.'), 'niveaux', 15],
    [t('Deuxième canon'), t('Ton château a deux canons.'), 'canons', 1],
    parfaits(10),
    niveau(50),
  ],
};

export const AUTOCOLLANTS: readonly Autocollant[] = Object.entries(LIGNES).flatMap(
  ([jeu, lignes]) =>
    lignes.map(([titre, texte, mesure, but], i) => ({
      id: `${jeu}-${i + 1}`,
      jeu: jeu as JeuId,
      titre,
      texte,
      mesure,
      but,
    })),
);

export const autocollantsDe = (jeu: JeuId): readonly Autocollant[] =>
  AUTOCOLLANTS.filter((a) => a.jeu === jeu);

/** Ceux d'un jeu que ces mesures font gagner. */
export const autocollantsGagnes = (jeu: JeuId, mesures: Mesures): Autocollant[] =>
  autocollantsDe(jeu).filter((a) => (mesures[a.mesure] ?? 0) >= a.but);

/** La couronne dorée : au moins un autocollant de chaque jeu. */
export const COURONNE = 'couronne';
export const couronneGagnee = (gagnes: ReadonlySet<string>): boolean =>
  (Object.keys(LIGNES) as JeuId[]).every((jeu) =>
    autocollantsDe(jeu).some((a) => gagnes.has(a.id)),
  );

/** Servies par la page des jeux, pour tous les jeux. */
export const imageAutocollant = (id: string): string => `/autocollants/${id}.webp`;

export const TEXTES_AUTOCOLLANTS = traduire({
  titre: 'Autocollants',
  fermer: 'Fermer',
  retour: 'Retour',
  ok: 'OK',
  nouveau: 'Nouvel autocollant !',
  nouveaux: 'Nouveaux autocollants !',
  /** Sous plusieurs autocollants gagnés d'un coup. */
  album: 'Retrouve-les dans ton album, sur la page des jeux.',
  regle: 'Un de chaque jeu, et la couronne dorée est à toi !',
  couronne: 'Couronne dorée !',
  couronneTexte: 'Tu as un autocollant de chaque jeu.',
  /** Nom accessible de l'album, avec ceux qu'on n'a pas encore vus. */
  neufs: 'Autocollants, {n} à découvrir',
  /** Nom accessible d'un jeu dans l'album. */
  compte: '{jeu} : {n} sur {total}',
  /** Lu au lecteur d'écran sur une silhouette. */
  aGagner: '{titre} (à gagner)',
});
