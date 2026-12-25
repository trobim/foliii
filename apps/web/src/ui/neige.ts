/**
 * J7 : l'interface du Mont Givre, en logique pure (testée sans écran). Aucune règle de jeu ici :
 * game-core décide (`etatNeige`, `messageGivre`, `agir`), ces fonctions choisissent seulement quoi
 * montrer et quand. Tous les chiffres viennent de NEIGE, tous les textes de TEXTES_NEIGE.
 */
import {
  NEIGE,
  TEXTES_HYBRIDES,
  TEXTES_NEIGE,
  estMondeAventure,
  type MondeAventureId,
  type OrigineId,
  type TypeCochon,
} from '@foliii/content';
import {
  CIBLE_POUPI,
  mondeOuvert,
  neigeOuverte,
  type Evenement,
  type Ferme,
  type Message,
  type VueGivre,
  type VuePoupi,
} from '@foliii/game-core';
import { cadenasAventure, indiceAventure } from './mondes';
import { remplir } from './textes';

/**
 * Où est le joueur : sur sa ferme, ou en visite au Mont Givre. Donnée d'interface seulement (pas
 * dans la sauvegarde) : au rechargement, on revient toujours à la ferme.
 */
export type Lieu = 'ferme' | 'montGivre' | MondeAventureId;

/**
 * Ce que fait un toucher sur un Givre (ou sur Poupi) :
 * - `aventure` : sa jauge n'est pas pleine ; le Givre file en forêt et on le suit, Poupi lance sa
 *   glissade ;
 * - `adopter` : jauge pleine et il peut venir : il vient (`adopterNeige`) ;
 * - `attente` : jauge pleine mais il attend (ferme pleine, plus d'adoption pour l'instant) ;
 * - `rien` : il n'est plus là (adopté entre-temps, grotte fermée).
 */
export type ToucherNeige = 'aventure' | 'adopter' | 'attente' | 'rien';

export function toucherGivre(givre: VueGivre | undefined): ToucherNeige {
  if (!givre) return 'rien';
  if (!givre.pleine) return 'aventure';
  return givre.attente === 'pret' ? 'adopter' : 'attente';
}

export function toucherPoupi(poupi: VuePoupi): ToucherNeige {
  if (poupi.etat !== 'grotteOuverte') return 'rien';
  if (poupi.confiance < poupi.flocons) return 'aventure';
  return poupi.attente === 'pret' ? 'adopter' : 'attente';
}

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

/** Le monde de la Neige a sa porte ; les suivants (Volcan…) : voir mondes.ts. */
const aUnePorte = (origine: OrigineId) => origine === NEIGE.monde;

/**
 * La page peut s'obtenir maintenant : les types de la ferme selon `obtenable`, ceux du monde
 * Neige (et ses hybrides) dès que la porte de glace est ouverte, ceux des autres mondes dès que
 * leur portail s'ouvre, quel que soit le drapeau
 * `obtenable` du contenu.
 */
export function obtenableMaintenant(type: TypeCochon, ferme: Ferme): boolean {
  if (type.source !== 'naissance' && aUnePorte(type.origine)) return neigeOuverte(ferme);
  // Un hybride ou un sauvage (Popcorn et Chocolat, eux, sont là depuis le début).
  if ((type.mondes || type.source === 'monde') && estMondeAventure(type.origine))
    return mondeOuvert(ferme, type.origine);
  return type.obtenable;
}

/** Le cadenas d'une page des mondes : « Monde Neige, niveau 10 », ou « Monde Volcan, bientôt ». */
export function cadenasMonde(origine: OrigineId, bientot: (o: OrigineId) => string): string {
  if (aUnePorte(origine)) {
    return remplir(TEXTES_NEIGE.carnet.cadenasNiveau, { n: NEIGE.niveauDeblocage });
  }
  return cadenasAventure(origine) ?? bientot(origine);
}

/** L'indice d'une page cachée des mondes ouverts, ou `null` pour les autres. */
export function indiceNeige(type: TypeCochon): string | null {
  if (type.id === NEIGE.typeSauvage) return TEXTES_NEIGE.carnet.indiceGivre;
  if (type.id === NEIGE.poupi.type) return TEXTES_NEIGE.carnet.indicePoupi;
  if (type.mondes) {
    const [a, b] = type.mondes.map((m) => TEXTES_HYBRIDES.monde[m]);
    if (a && b) return remplir(TEXTES_HYBRIDES.indiceMelange, { monde: a, autre: b });
    if (a) return remplir(TEXTES_HYBRIDES.indice, { monde: a });
  }
  return indiceAventure(type);
}
