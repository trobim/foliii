import type { Ref } from 'react';
import {
  ARBRES,
  CULTURES,
  FRUITS,
  LEGUMES,
  POTS,
  TEXTES_CULTURES,
  TEXTES_MARCHE,
  VERGER,
} from '@foliii/content';
import {
  actionArbre,
  actionParcelle,
  actionPot,
  dureeCulture,
  dureePousse,
  type Action,
  type Ferme,
} from '@foliii/game-core';
import { placerEnEvitant, type Boite, type Point } from './geometrie';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { HAUT_RESERVE, obstaclesDuMenu } from './MenuCochon';
import { remplir } from './textes';

/*
 * Petits pots, potager et verger : ce que fait le toucher d'un pot, d'une parcelle ou d'un arbre,
 * et la petite bulle de choix (graine ou arbre, avec son prix) qui s'ouvre sur une place vide. Les
 * règles restent dans game-core (`actionPot`, `actionParcelle`, `actionArbre`, et le refus quand
 * il manque des pièces) ; les textes dans @foliii/content (TEXTES_CULTURES).
 */

const TC = TEXTES_CULTURES;
/** « 2 pièces » pour les lecteurs d'écran (la pièce dessinée ne se lit pas). */
const TEXTES_MARCHE_PRIX = TEXTES_MARCHE.libelles.prix;
const MINUTE = 60_000;
const HEURE = 60 * MINUTE;

/**
 * Un petit pot (`n` : son rang dans POTS), une parcelle du potager ou un emplacement d'arbre du
 * verger.
 */
export type GenreCulture = 'pot' | 'parcelle' | 'arbre';

/**
 * Le geste d'un toucher : ouvrir le choix (place vide), sinon l'action à tenter. Récolter ou
 * cueillir trop tôt n'est pas une erreur : game-core répond par le temps qui reste (« Ça pousse
 * encore ! Prêt dans 12 min. »), sans rien changer ni rien envoyer au serveur.
 */
export function gesteCulture(
  ferme: Ferme,
  genre: GenreCulture,
  n: number,
  t: number,
): 'choisir' | Action {
  if (genre === 'pot') {
    const pot = POTS[n]!;
    return actionPot(ferme, pot, t) === 'planter' ? 'choisir' : { type: 'recolterPot', pot };
  }
  if (genre === 'parcelle') {
    return actionParcelle(ferme, n, t) === 'planter'
      ? 'choisir'
      : { type: 'recolter', parcelle: n };
  }
  return actionArbre(ferme, n, t) === 'planter' ? 'choisir' : { type: 'cueillir', emplacement: n };
}

/** Un choix de la bulle : une graine ou un arbre, avec son icône, son prix et son temps de pousse. */
export interface ChoixCulture {
  id: string;
  nom: string;
  /** Pièces payées en plantant (graine ou jeune arbre). */
  prix: number;
  /** Légumes rendus par la récolte (3 dans un pot, 4 dans une parcelle) ; `null` pour un arbre. */
  donne: number | null;
  /** Icône (dessin) : le légume, ou le fruit de l'arbre (on reconnaît le pommier à sa pomme). */
  emoji: string;
  /** « 30 min », « 24 h » : jusqu'à la récolte, ou jusqu'aux premiers fruits. */
  duree: string;
  /** L'action à faire sur la place `n`. */
  action: (n: number) => Action;
}

/** Les choix d'un pot ou d'une parcelle vide (LEGUMES) ou d'un emplacement d'arbre vide (ARBRES). */
export function choixCulture(genre: GenreCulture, ferme: Ferme): ChoixCulture[] {
  if (genre !== 'arbre') {
    return LEGUMES.map((l) => ({
      id: l.id,
      nom: l.nom,
      prix: l.prixGraine,
      donne: genre === 'pot' ? CULTURES.recolteParPot : CULTURES.recolteParParcelle,
      emoji: l.emoji,
      duree: dureeCulture(dureePousse(ferme, l.id)),
      action: (n): Action =>
        genre === 'pot'
          ? { type: 'planterPot', pot: POTS[n]!, legume: l.id }
          : { type: 'planter', parcelle: n, legume: l.id },
    }));
  }
  return ARBRES.map((a) => ({
    id: a.id,
    nom: a.nom,
    prix: a.prix,
    donne: null,
    emoji: FRUITS.find((f) => f.id === a.fruit)?.emoji ?? a.emoji,
    duree: dureeCulture(VERGER.croissanceHeures * HEURE),
    action: (n) => ({ type: 'planterArbre', emplacement: n, arbre: a.id }),
  }));
}

/** Nom accessible de la place touchée (« Petit pot 1 », « Parcelle 2 du potager », « Arbre 1 du verger »). */
export const nomCulture = (genre: GenreCulture, n: number) =>
  remplir(TC.libelles[genre], { n: n + 1 });

/** Écart entre la bulle et le point touché (la pointe et un peu d'air). */
const ECART = 28;
const MARGE_ECRAN = 8;

/**
 * Centre de la bulle de choix (taille `l` × `h`) : juste au-dessus du point touché, recalée dans
 * l'écran (sous la ligne du haut) et loin des contrôles fixes. Rend aussi où pointe la queue
 * (décalage horizontal depuis le centre, borné à la bulle).
 */
export function centreChoix(
  voulu: Point,
  taille: { l: number; h: number },
  ecran: { largeur: number; hauteur: number },
  obstacles: readonly { gauche: number; droite: number; haut: number; bas: number }[],
): Point & { pointe: number } {
  const boite: Boite = {
    gauche: taille.l / 2,
    droite: taille.l / 2,
    haut: taille.h / 2,
    bas: taille.h / 2,
  };
  const c = placerEnEvitant(
    { x: voulu.x, y: voulu.y - ECART - taille.h / 2 - HAUT_RESERVE },
    boite,
    [],
    { largeur: ecran.largeur, hauteur: ecran.hauteur - HAUT_RESERVE },
    obstacles.map((o) => ({ ...o, haut: o.haut - HAUT_RESERVE, bas: o.bas - HAUT_RESERVE })),
    MARGE_ECRAN,
  );
  const bord = taille.l / 2 - 28;
  const pointe = Math.max(-bord, Math.min(bord, voulu.x - c.x));
  return { x: c.x, y: c.y + HAUT_RESERVE, pointe };
}

/**
 * Pose la bulle (dans le DOM) au-dessus du point touché. Sans point (ouverte au clavier) : au
 * milieu de l'écran.
 */
export function placerChoix(el: HTMLElement | null, point: Point | null) {
  const parent = el?.offsetParent as HTMLElement | null | undefined;
  if (!el || !parent) return;
  const ecran = { largeur: parent.clientWidth, hauteur: parent.clientHeight };
  const voulu = point ?? { x: ecran.largeur / 2, y: ecran.hauteur / 2 + 80 };
  const c = centreChoix(
    voulu,
    { l: el.offsetWidth, h: el.offsetHeight },
    ecran,
    obstaclesDuMenu(parent),
  );
  el.style.left = `${Math.round(c.x)}px`;
  el.style.top = `${Math.round(c.y)}px`;
  el.style.setProperty('--pointe', `${Math.round(c.pointe)}px`);
}

interface Props {
  ref: Ref<HTMLDivElement>;
  genre: GenreCulture;
  /** La place touchée (rang du pot dans POTS, 0 à 5 pour une parcelle, 0 à 2 pour un arbre). */
  n: number;
  /** Ses pièces grisent une graine trop chère (game-core refuse et dit combien il manque), son abreuvoir raccourcit la pousse. */
  ferme: Ferme;
  onChoisir: (action: Action) => void;
}

/**
 * Bulle de choix posée sur le pot, la parcelle ou l'emplacement d'arbre vide touché : « Quelle
 * graine ? » et trois boutons jouet en rangée (icône, nom, prix avec une pièce, « donne 3 »,
 * temps de pousse). Un toucher plante et paie ; trop chère, la graine est grisée et son toucher
 * laisse game-core dire combien il manque (rien n'est payé).
 */
export function MenuCulture({ ref, genre, n, ferme, onChoisir }: Props) {
  const titre = genre === 'arbre' ? TC.libelles.choisirArbre : TC.libelles.choisirGraine;
  return (
    <div
      ref={ref}
      className="menu-culture"
      role="group"
      aria-label={nomCulture(genre, n)}
      data-culture={genre}
    >
      <p className="culture-titre">{titre}</p>
      <div className="culture-choix">
        {choixCulture(genre, ferme).map((c) => {
          const tropChere = ferme.pieces < c.prix;
          return (
            <button
              key={c.id}
              type="button"
              className={tropChere ? 'bouton choix-culture trop-chere' : 'bouton choix-culture'}
              data-choix={c.id}
              aria-disabled={tropChere || undefined}
              onClick={() => onChoisir(c.action(n))}
            >
              <span className="rond-disque">
                <Illustration emoji={c.emoji} classe="rond-emoji" />
              </span>
              <span className="choix-nom">{c.nom}</span>{' '}
              <span className="choix-prix">
                <Illustration emoji={ICONES_MARCHE.piece} classe="choix-piece" />
                <span className="masque">{remplir(TEXTES_MARCHE_PRIX, { n: c.prix })}</span>
                <span aria-hidden="true">{remplir(TC.libelles.prix, { n: c.prix })}</span>
              </span>{' '}
              {c.donne !== null && (
                <>
                  <span className="choix-donne">
                    {remplir(TC.libelles.donne, { n: c.donne })}
                  </span>{' '}
                </>
              )}
              <span className="choix-duree">{c.duree}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
