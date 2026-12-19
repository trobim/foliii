import type { Ref } from 'react';
import { ACHATS, TEXTES_MARCHE, type Achat } from '@foliii/content';
import { etatAchat, prochaineCabane, type EtatAchat, type Ferme } from '@foliii/game-core';
import { BoutonRond } from './BoutonAction';
import { libelleAuDessus, pointSurCercle } from './geometrie';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { DESSIN_ACHAT } from './MarcheCartes';
import { anglesNid, MESURES_NID } from './MenuNid';
import { remplir, TI } from './textes';

/** Les boutons du menu de la cabane. */
export type ActionCabane = 'nettoyer' | 'agrandir';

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
 * Les boutons montrés : Nettoyer toujours, Agrandir tant qu'il reste une évolution (cabane
 * agrandie, à étage, manoir : une à la fois). Verrouillé, il reste là avec son cadenas ; une fois
 * le manoir construit, il disparaît.
 */
export function actionsCabane(agrandir: EvolutionCabane | null): ActionCabane[] {
  return agrandir === null || agrandir.etat.etat === 'achete'
    ? ['nettoyer']
    : ['nettoyer', 'agrandir'];
}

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
}

/**
 * Menu en cercle autour de la cabane touchée (même anneau que le nid, posé par `placerMenuNid`) :
 * Nettoyer et Agrandir. Agrandir montre le dessin de la prochaine évolution, son prix dans une
 * pastille et un cadenas s'il est verrouillé ; son nom complet est lu par les lecteurs d'écran et
 * écrit sur la carte d'achat qu'il ouvre (prix, niveau, pièces qui manquent).
 */
export function MenuCabane({ ref, actions, agrandir, nettoyerConseille, onAction }: Props) {
  const r = MESURES_NID.rayon;
  const angles = anglesNid(actions.length);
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
        return action === 'nettoyer' ? (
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
        ) : agrandir ? (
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
      })}
    </div>
  );
}
