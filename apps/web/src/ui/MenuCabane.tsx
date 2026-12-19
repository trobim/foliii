import type { Ref } from 'react';
import { ACHATS, TEXTES_MARCHE, type Achat, type EtageMaison } from '@foliii/content';
import { etatAchat, prochaineCabane, type EtatAchat, type Ferme } from '@foliii/game-core';
import { BoutonRond } from './BoutonAction';
import {
  libelleAuDessus,
  placerEnEvitant,
  pointSurCercle,
  rectsMenu,
  type Boite,
  type Point,
  type Rect,
} from './geometrie';
import { ICONES_MAISON, ICONES_MARCHE, Illustration } from './Illustrations';
import { ETAGES, nomEtage, TM } from './maisonUi';
import { DESSIN_ACHAT } from './MarcheCartes';
import { HAUT_RESERVE, obstaclesDuMenu } from './MenuCochon';
import { MESURES_NID } from './MenuNid';
import { remplir, TI } from './textes';

/** Les boutons du menu de la cabane (maison en modules : Construire, Ranger ce module). */
export type ActionCabane = 'nettoyer' | 'construire' | 'agrandir' | 'ranger';

/** La prochaine évolution de la cabane (`prochaineCabane` de game-core) et son état d'achat. */
export interface EvolutionCabane {
  achat: Achat;
  /** `etatAchat(ferme, achat.id)` de game-core. */
  etat: EtatAchat;
}

/** La prochaine évolution de la ferme (`prochaineCabane`, game-core) ; null une fois au manoir. */
export function evolutionCabane(ferme: Ferme): EvolutionCabane | null {
  const id = prochaineCabane(ferme);
  const achat = id ? ACHATS.find((a) => a.id === id) : undefined;
  return achat ? { achat, etat: etatAchat(ferme, achat.id) } : null;
}

/**
 * Les boutons montrés : Nettoyer et Construire toujours, Agrandir (le terrain) tant qu'il reste
 * une évolution (verrouillé, il reste là avec son cadenas ; au plus grand terrain, il disparaît),
 * Ranger quand on a touché un module (et pas la cabane de base).
 */
export function actionsCabane(
  agrandir: EvolutionCabane | null,
  moduleTouche = false,
): ActionCabane[] {
  const actions: ActionCabane[] = ['nettoyer', 'construire'];
  if (agrandir !== null && agrandir.etat.etat !== 'achete') actions.push('agrandir');
  if (moduleTouche) actions.push('ranger');
  return actions;
}

/**
 * Angles des boutons (degrés, 0 = en haut) : deux en haut (libellés au-dessus), les autres en bas
 * (libellés dessous), jamais deux libellés l'un sur l'autre.
 */
export function anglesCabane(n: number): number[] {
  if (n <= 1) return [0];
  if (n === 2) return [0, 180];
  if (n === 3) return [315, 45, 180];
  return [315, 45, 135, 225].slice(0, n);
}

/** Mesures de la rangée des étages, sous l'anneau (px CSS). */
export const MESURES_ETAGES = { bouton: 56, ecart: 8, marge: 10 } as const;

/** Distance du centre au bas des boutons (libellés compris) : la rangée des étages vient dessous. */
export function basDesBoutons(angles: readonly number[]): number {
  return Math.max(
    MESURES_NID.rayon,
    ...rectsMenu(angles, MESURES_NID).map((r) => Math.max(r.disque.bas, r.libelle.bas)),
  );
}

/** Rectangle de la rangée des étages autour du centre de l'anneau. */
function rectEtages(angles: readonly number[], n: number): Rect {
  const { bouton, ecart, marge } = MESURES_ETAGES;
  const largeur = n * bouton + (n - 1) * ecart;
  const haut = basDesBoutons(angles) + marge;
  return { gauche: -largeur / 2, droite: largeur / 2, haut, bas: haut + bouton };
}

/**
 * Pose le menu de la cabane (dans le DOM) autour du point touché, sans sortir de l'écran ni couvrir
 * un contrôle fixe, rangée des étages comprise. Sans point (clavier) : au milieu de l'écran.
 */
export function placerMenuCabane(el: HTMLElement | null, point: Point | null) {
  const parent = el?.offsetParent as HTMLElement | null | undefined;
  if (!el || !parent) return;
  const ecran = { largeur: parent.clientWidth, hauteur: parent.clientHeight };
  const boutons = [...el.querySelectorAll<HTMLElement>(':scope > .bouton-rond')];
  const angles = anglesCabane(boutons.length);
  const largeurs = boutons.map((b) =>
    Math.max(MESURES_NID.bouton, b.querySelector<HTMLElement>('.rond-texte')?.offsetWidth ?? 0),
  );
  const etages = el.querySelectorAll(':scope > .etages-cabane > button').length;
  const pieces: Rect[] = rectsMenu(angles, MESURES_NID, largeurs).map(({ disque, libelle }) => ({
    gauche: Math.min(disque.gauche, libelle.gauche),
    droite: Math.max(disque.droite, libelle.droite),
    haut: Math.min(disque.haut, libelle.haut),
    bas: Math.max(disque.bas, libelle.bas),
  }));
  if (etages > 0) pieces.push(rectEtages(angles, etages));
  const r = MESURES_NID.rayon;
  const boite: Boite = {
    gauche: Math.max(r, ...pieces.map((p) => -p.gauche)),
    droite: Math.max(r, ...pieces.map((p) => p.droite)),
    haut: Math.max(r, ...pieces.map((p) => -p.haut)),
    bas: Math.max(r, ...pieces.map((p) => p.bas)),
  };
  const voulu = point ?? { x: ecran.largeur / 2, y: ecran.hauteur / 2 };
  const c = placerEnEvitant(
    { x: voulu.x, y: voulu.y - HAUT_RESERVE },
    boite,
    pieces,
    { largeur: ecran.largeur, hauteur: ecran.hauteur - HAUT_RESERVE },
    obstaclesDuMenu(parent).map((o) => ({
      ...o,
      haut: o.haut - HAUT_RESERVE,
      bas: o.bas - HAUT_RESERVE,
    })),
    MARGE_ECRAN,
  );
  el.style.left = `${Math.round(c.x - r)}px`;
  el.style.top = `${Math.round(c.y + HAUT_RESERVE - r)}px`;
}

const MARGE_ECRAN = 8;

/** Ce que lisent les lecteurs d'écran après « Agrandir » : « Cabane à étage, 300 pièces ». */
export function descriptionEvolution(achat: Achat): string {
  return [achat.nom, remplir(TEXTES_MARCHE.libelles.prix, { n: achat.prix })].join(', ');
}

/** Nom complet du bouton du clavier : « Agrandir, Cabane à étage, 300 pièces ». */
export function nomAgrandir(achat: Achat): string {
  return [TEXTES_MARCHE.libelles.agrandir, descriptionEvolution(achat)].join(', ');
}

/** Vrai si un cadenas barre l'évolution (niveau trop bas, ou étape d'avant pas encore faite). */
export function evolutionVerrouillee(etat: EtatAchat): boolean {
  return etat.etat === 'niveau' || etat.etat === 'requiert';
}

interface Props {
  ref: Ref<HTMLDivElement>;
  actions: readonly ActionCabane[];
  /** Prochaine évolution (dessin, prix, cadenas s'il faut un niveau de plus) ; null au max. */
  agrandir: EvolutionCabane | null;
  /** Piquou conseille de nettoyer : étoile sur le balai. */
  nettoyerConseille: boolean;
  onAction: (action: ActionCabane) => void;
  /** Le module touché (« Chambre, étage 2 ») : nom accessible de « Ranger ». */
  nomRanger?: string | undefined;
  /** Nombre d'étages de la maison : à partir de 2, une rangée de boutons d'étage. */
  etages?: number | undefined;
  /** L'étage regardé (vue découverte), ou `null` : toute la maison. */
  etageVu?: EtageMaison | null | undefined;
  /** Toucher un étage : sa vue découverte ; retoucher l'étage regardé : tout voir. */
  onEtage?: ((etage: EtageMaison) => void) | undefined;
}

/**
 * Menu en cercle autour de la maison touchée (même anneau que le nid) : Nettoyer, Construire,
 * Agrandir (le terrain) et, si on a touché un module, Ranger. Agrandir montre le dessin de la
 * prochaine évolution, son prix dans une pastille et un cadenas s'il est verrouillé. Sous
 * l'anneau, si la maison a plusieurs étages, un bouton par étage (vue découverte).
 */
export function MenuCabane({
  ref,
  actions,
  agrandir,
  nettoyerConseille,
  onAction,
  nomRanger,
  etages = 1,
  etageVu = null,
  onEtage,
}: Props) {
  const r = MESURES_NID.rayon;
  const angles = anglesCabane(actions.length);
  const hautEtages = basDesBoutons(angles) + MESURES_ETAGES.marge;
  return (
    <div
      ref={ref}
      className="menu-nid menu-cabane"
      style={{ width: `${2 * r}px`, height: `${2 * r}px` }}
      role="group"
      aria-label={TI.cabane}
    >
      {actions.map((action, i) => {
        const angle = angles[i] ?? 0;
        const p = pointSurCercle(angle, r);
        const place = { x: p.x + r, y: p.y + r, dessus: libelleAuDessus(angle) };
        switch (action) {
          case 'nettoyer':
            return (
              <BoutonRond
                key={action}
                classe="nettoyer-cabane"
                emoji={TI.emojis.nettoyer}
                texte={TI.nettoyer}
                conseille={nettoyerConseille}
                onClick={() => onAction(action)}
                tuto="nettoyer"
                {...place}
              />
            );
          case 'construire':
            return (
              <BoutonRond
                key={action}
                classe="construire-maison"
                emoji={TI.emojis.construire}
                texte={TI.construire}
                onClick={() => onAction(action)}
                {...place}
              />
            );
          case 'ranger':
            return (
              <BoutonRond
                key={action}
                classe="ranger-module"
                emoji={ICONES_MAISON.ranger}
                texte={TM.menu.ranger}
                nomAccessible={nomRanger ? `${TM.menu.ranger}, ${nomRanger}` : undefined}
                onClick={() => onAction(action)}
                {...place}
              />
            );
          case 'agrandir':
            return agrandir ? (
              <BoutonRond
                key={action}
                classe={`agrandir-cabane etat-${agrandir.etat.etat}`}
                emoji={DESSIN_ACHAT[agrandir.achat.id]}
                texte={TEXTES_MARCHE.libelles.agrandir}
                onClick={() => onAction(action)}
                {...place}
                apres={
                  <>
                    <span className="masque">{descriptionEvolution(agrandir.achat)}</span>
                    <span className="rond-prix" aria-hidden="true" data-testid="prix-agrandir">
                      <Illustration emoji={ICONES_MARCHE.piece} />
                      {agrandir.achat.prix}
                    </span>
                  </>
                }
              >
                {evolutionVerrouillee(agrandir.etat) && (
                  <span className="rond-cadenas" aria-hidden="true">
                    <Illustration emoji={ICONES_MARCHE.cadenas} />
                  </span>
                )}
              </BoutonRond>
            ) : null;
        }
      })}
      {etages > 1 && onEtage && (
        <div
          className="etages-cabane"
          role="group"
          aria-label={TM.menu.toutVoir}
          style={{ top: `${r + hautEtages}px` }}
        >
          {ETAGES.filter((e) => e <= etages).map((e) => (
            <button
              key={e}
              type="button"
              className={`bouton bouton-etage${etageVu === e ? ' actif' : ''}`}
              aria-pressed={etageVu === e}
              aria-label={nomEtage(e)}
              data-etage={e}
              onClick={() => onEtage(e)}
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
