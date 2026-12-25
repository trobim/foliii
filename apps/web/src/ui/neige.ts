/**
 * J7 : l'interface du Mont Givre, en logique pure (testée sans écran). Aucune règle de jeu ici :
 * game-core décide (`etatNeige`, `messageGivre`, `agir`), ces fonctions choisissent seulement quoi
 * montrer et quand. Tous les chiffres viennent de NEIGE, tous les textes de TEXTES_NEIGE.
 */
import {
  NEIGE,
  NOURRITURES,
  TEXTES_HYBRIDES,
  TEXTES_NEIGE,
  type GesteId,
  type Nourriture,
  type OrigineId,
  type TypeCochon,
} from '@foliii/content';
import {
  CIBLE_POUPI,
  neigeOuverte,
  type Evenement,
  type Ferme,
  type Message,
  type VueGivre,
  type VuePoupi,
} from '@foliii/game-core';
import { anglesSurArc } from './geometrie';
import { remplir } from './textes';

/**
 * Où est le joueur : sur sa ferme, ou en visite au Mont Givre. Donnée d'interface seulement (pas
 * dans la sauvegarde) : au rechargement, on revient toujours à la ferme.
 */
export type Lieu = 'ferme' | 'montGivre';

/** Les 3 gestes du menu en cercle, dans l'ordre du rendu NEIGE-C (gauche, bas, droite). */
export const GESTES_MENU: readonly GesteId[] = ['parler', 'offrir', 'attendre'];

/**
 * Angles des boutons autour d'un Givre (degrés, 0 = en haut) : les 3 gestes sur l'arc du bas
 * (Parler à gauche, Offrir dessous, Attendre à droite, rendu NEIGE-C) ; les 4 nourritures
 * d'Offrir de la gauche à la droite en passant par le bas, les deux du bord un peu remontées pour
 * que les libellés ne touchent pas les disques voisins. La jauge de flocons reste libre au-dessus
 * de sa tête.
 */
export function anglesGivre(n: number): number[] {
  if (n <= 1) return [180];
  if (n === 3) return [244, 180, 116];
  if (n === 4) return [290, 215, 145, 70];
  return anglesSurArc(n, 290, 70);
}

/**
 * Ce qu'on peut offrir (sous-menu d'Offrir) : NEIGE.nourrituresOffertes, le champignon exotique
 * seulement s'il en reste un en stock.
 */
export function nourrituresAOffrir(ferme: Pick<Ferme, 'champignons'>): Nourriture[] {
  return NEIGE.nourrituresOffertes
    .map((id) => NOURRITURES.find((n) => n.id === id))
    .filter((n): n is Nourriture => n !== undefined && (!n.rare || ferme.champignons > 0));
}

/** Durée d'un geste (NEIGE.tempo) : pendant ce temps, les boutons attendent. */
export const dureeGeste = (geste: GesteId): number =>
  geste === 'attendre' ? NEIGE.tempo.attendreMs : NEIGE.tempo.gesteMs;

/**
 * Ce que fait un toucher sur un Givre (ou sur Poupi) :
 * - `menu` : sa jauge n'est pas pleine, le menu Parler / Offrir / Attendre s'ouvre ;
 * - `adopter` : jauge pleine et il peut venir : il vient (`adopterNeige`) ;
 * - `attente` : jauge pleine mais il attend (ferme pleine, plus d'adoption pour l'instant) ;
 * - `rien` : il n'est plus là (adopté entre-temps, grotte fermée).
 */
export type ToucherNeige = 'menu' | 'adopter' | 'attente' | 'rien';

export function toucherGivre(givre: VueGivre | undefined): ToucherNeige {
  if (!givre) return 'rien';
  if (!givre.pleine) return 'menu';
  return givre.attente === 'pret' ? 'adopter' : 'attente';
}

export function toucherPoupi(poupi: VuePoupi): ToucherNeige {
  if (poupi.etat !== 'grotteOuverte') return 'rien';
  if (poupi.confiance < poupi.flocons) return 'menu';
  return poupi.attente === 'pret' ? 'adopter' : 'attente';
}

/** Nom accessible du menu en cercle (TEXTES_NEIGE.libelles.menuGivre / menuPoupi). */
export const nomMenuNeige = (cible: string) =>
  cible === CIBLE_POUPI ? TEXTES_NEIGE.libelles.menuPoupi : TEXTES_NEIGE.libelles.menuGivre;

/** Nom accessible de la jauge de flocons (role="meter"). */
export const nomJaugeNeige = (cible: string) =>
  cible === CIBLE_POUPI
    ? TEXTES_NEIGE.libelles.confiancePoupi
    : TEXTES_NEIGE.libelles.confianceGivre;

/** « Givre aujourd'hui : {n} » (adoptions possibles maintenant). */
export const texteAdoptions = (stock: number) =>
  remplir(TEXTES_NEIGE.libelles.adoptionsRestantes, { n: stock });

/** Page nouvelle d'un type du Mont Givre : l'écran de la Neige l'annonce lui-même (voir ci-dessous). */
export function estPageNeige(e: Evenement): boolean {
  return (
    e.type === 'nouvellePage' && (e.typeId === NEIGE.typeSauvage || e.typeId === NEIGE.poupi.type)
  );
}

/**
 * Ce que Piquou dit après l'adoption, à la place de la « nouvelle page » : pour le premier Givre,
 * sa ligne à lui (« Ton premier Givre ! »), plus vivante ; pour Poupi, rien (sa carte plein écran
 * dit tout). Les autres événements gardent leur annonce (`null`).
 */
export function annonceNeige(e: Evenement): string | null {
  if (e.type === 'nouvellePage' && e.typeId === NEIGE.typeSauvage) {
    return TEXTES_NEIGE.piquou.premierGivre;
  }
  return null;
}

/**
 * Au retour à la ferme, Piquou fête les nouveaux venus (une seule phrase) : Poupi d'abord, sinon
 * le dernier Givre adopté pendant la visite. `null` : personne de nouveau, Piquou se tait.
 */
export function annonceRetour(adoptes: readonly { id: string; nom: string }[]): string | null {
  if (adoptes.some((c) => c.id === CIBLE_POUPI)) return TEXTES_NEIGE.piquou.poupiFerme;
  const dernier = adoptes.at(-1);
  return dernier ? remplir(TEXTES_NEIGE.adoption.bienvenue, { nom: dernier.nom }) : null;
}

/**
 * Un message de la Neige en deux temps : la réaction au geste (ligne de réaction) et, s'il y en
 * a une, la suite (adoption, attente, grotte qui s'ouvre), annoncée par Piquou.
 */
export function decouperMessage(m: Message): { tete: Message; suite: Message | null } {
  if (!m.suite) return { tete: m, suite: null };
  const tete = { ...m };
  delete tete.suite;
  return { tete, suite: m.suite };
}

/** Clé (sur l'appareil) : Piquou a déjà souhaité la bienvenue au Mont Givre. */
export const CLE_ARRIVEE_NEIGE = 'foliii.neige.arrivee.v1';

/* ---------- Le carnet ---------- */

/** Le monde de la Neige a sa porte (les autres mondes viendront plus tard). */
const aUnePorte = (origine: OrigineId) => origine === NEIGE.monde;

/**
 * La page peut s'obtenir maintenant : les types de la ferme selon `obtenable`, ceux du monde
 * Neige (et ses hybrides) dès que la porte de glace est ouverte, quel que soit le drapeau
 * `obtenable` du contenu.
 */
export function obtenableMaintenant(type: TypeCochon, ferme: Ferme): boolean {
  if (type.source !== 'naissance' && aUnePorte(type.origine)) return neigeOuverte(ferme);
  return type.obtenable;
}

/** Le cadenas d'une page des mondes : « Monde Neige, niveau 10 », ou « Monde Volcan, bientôt ». */
export function cadenasMonde(origine: OrigineId, bientot: (o: OrigineId) => string): string {
  if (aUnePorte(origine)) {
    return remplir(TEXTES_NEIGE.carnet.cadenasNiveau, { n: NEIGE.niveauDeblocage });
  }
  return bientot(origine);
}

/** L'indice d'une page cachée du Mont Givre (porte ouverte), ou `null` pour les autres. */
export function indiceNeige(type: TypeCochon): string | null {
  if (type.id === NEIGE.typeSauvage) return TEXTES_NEIGE.carnet.indiceGivre;
  if (type.id === NEIGE.poupi.type) return TEXTES_NEIGE.carnet.indicePoupi;
  if (type.source === 'hybride') return TEXTES_HYBRIDES.indice;
  return null;
}
