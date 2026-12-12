import type { Ref } from 'react';
import { TEXTES_MARCHE } from '@foliii/content';
import type { EtatAchat } from '@foliii/game-core';
import { BoutonRond } from './BoutonAction';
import { libelleAuDessus, pointSurCercle } from './geometrie';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { anglesNid, MESURES_NID } from './MenuNid';
import { TI } from './textes';

/** Les boutons du menu de la cabane. */
export type ActionCabane = 'nettoyer' | 'agrandir';

/**
 * Les boutons montrés : Nettoyer toujours, Agrandir tant que la cabane n'est pas agrandie
 * (`etatAchat(ferme, 'cabane')` de game-core ; verrouillé, il reste là avec son cadenas).
 */
export function actionsCabane(agrandir: EtatAchat): ActionCabane[] {
  return agrandir.etat === 'achete' ? ['nettoyer'] : ['nettoyer', 'agrandir'];
}

interface Props {
  ref: Ref<HTMLDivElement>;
  actions: readonly ActionCabane[];
  /** État de l'achat « cabane » (cadenas sur le bouton s'il faut un niveau de plus). */
  agrandir: EtatAchat;
  /** Piquou conseille de nettoyer : étoile sur le balai. */
  nettoyerConseille: boolean;
  onAction: (action: ActionCabane) => void;
}

/**
 * Menu en cercle autour de la cabane touchée (même anneau que le nid, posé par `placerMenuNid`) :
 * Nettoyer et Agrandir. Agrandir ouvre la carte d'achat (prix, niveau, pièces qui manquent).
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
            {...place}
          />
        ) : (
          <BoutonRond
            key={action}
            classe="agrandir-cabane"
            emoji={ICONES_MARCHE.cabane}
            texte={TEXTES_MARCHE.libelles.agrandir}
            onClick={() => onAction(action)}
            {...place}
          >
            {agrandir.etat === 'niveau' && (
              <span className="rond-cadenas" aria-hidden="true">
                <Illustration emoji={ICONES_MARCHE.cadenas} />
              </span>
            )}
          </BoutonRond>
        );
      })}
    </div>
  );
}
