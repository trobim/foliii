import type { Ref } from 'react';
import { ARBRES, FRUITS, LEGUMES, TEXTES_CULTURES, VERGER } from '@foliii/content';
import {
  actionArbre,
  actionParcelle,
  dureeCulture,
  type Action,
  type Ferme,
} from '@foliii/game-core';
import { placerEnEvitant, type Boite, type Point } from './geometrie';
import { Illustration } from './Illustrations';
import { HAUT_RESERVE, obstaclesDuMenu } from './MenuCochon';
import { remplir } from './textes';

/*
 * Potager et verger : ce que fait le toucher d'une parcelle ou d'un arbre, et la petite bulle de
 * choix (graine ou arbre) qui s'ouvre sur une place vide. Les règles restent dans game-core
 * (`actionParcelle`, `actionArbre`) ; les textes dans @foliii/content (TEXTES_CULTURES).
 */

const TC = TEXTES_CULTURES;
const MINUTE = 60_000;
const HEURE = 60 * MINUTE;

/** Une parcelle du potager ou un emplacement d'arbre du verger. */
export type GenreCulture = 'parcelle' | 'arbre';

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
  if (genre === 'parcelle') {
    return actionParcelle(ferme, n, t) === 'planter'
      ? 'choisir'
      : { type: 'recolter', parcelle: n };
  }
  return actionArbre(ferme, n, t) === 'planter' ? 'choisir' : { type: 'cueillir', emplacement: n };
}

/** Un choix de la bulle : une graine ou un arbre, avec son icône et son temps de pousse. */
export interface ChoixCulture {
  id: string;
  nom: string;
  /** Icône (dessin) : le légume, ou le fruit de l'arbre (on reconnaît le pommier à sa pomme). */
  emoji: string;
  /** « 30 min », « 24 h » : jusqu'à la récolte, ou jusqu'aux premiers fruits. */
  duree: string;
  /** L'action à faire sur la place `n`. */
  action: (n: number) => Action;
}

/** Les choix d'une parcelle vide (LEGUMES) ou d'un emplacement d'arbre vide (ARBRES). */
export function choixCulture(genre: GenreCulture): ChoixCulture[] {
  if (genre === 'parcelle') {
    return LEGUMES.map((l) => ({
      id: l.id,
      nom: l.nom,
      emoji: l.emoji,
      duree: dureeCulture(l.pousseMinutes * MINUTE),
      action: (n) => ({ type: 'planter', parcelle: n, legume: l.id }),
    }));
  }
  return ARBRES.map((a) => ({
    id: a.id,
    nom: a.nom,
    emoji: FRUITS.find((f) => f.id === a.fruit)?.emoji ?? a.emoji,
    duree: dureeCulture(VERGER.croissanceHeures * HEURE),
    action: (n) => ({ type: 'planterArbre', emplacement: n, arbre: a.id }),
  }));
}

/** Nom accessible de la place touchée (« Parcelle 2 du potager », « Arbre 1 du verger »). */
export const nomCulture = (genre: GenreCulture, n: number) =>
  remplir(genre === 'parcelle' ? TC.libelles.parcelle : TC.libelles.arbre, { n: n + 1 });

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
  /** La place touchée (0 à 5 pour une parcelle, 0 à 2 pour un arbre). */
  n: number;
  onChoisir: (action: Action) => void;
}

/**
 * Bulle de choix posée sur la parcelle ou l'emplacement d'arbre vide touché : « Quelle graine ? »
 * et trois boutons jouet en rangée (icône, nom, temps de pousse). Un toucher plante.
 */
export function MenuCulture({ ref, genre, n, onChoisir }: Props) {
  const titre = genre === 'parcelle' ? TC.libelles.choisirGraine : TC.libelles.choisirArbre;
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
        {choixCulture(genre).map((c) => (
          <button
            key={c.id}
            type="button"
            className="bouton choix-culture"
            data-choix={c.id}
            onClick={() => onChoisir(c.action(n))}
          >
            <span className="rond-disque">
              <Illustration emoji={c.emoji} classe="rond-emoji" />
            </span>
            <span className="choix-nom">{c.nom}</span>{' '}
            <span className="choix-duree">{c.duree}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
