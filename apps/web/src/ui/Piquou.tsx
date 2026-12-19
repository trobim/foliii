import { useMemo } from 'react';
import { refAvecSortie } from './sortieDouce';
import { TEXTES, TEXTES_MARCHE, TEXTES_TUTO } from '@foliii/content';
import type { QueteDuJourId } from '@foliii/content';
import type { NiveauJoueur, QueteDuJourEnCours, QueteEnCours } from '@foliii/game-core';
import { IconeFermer, IconePiquou } from './Icones';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { ProgressionPiquou } from './QuetesPiquou';
import { TI } from './textes';

const ID_AIDE = 'aide-piquou';

interface Props {
  aideOuverte: boolean;
  /**
   * Toucher Piquou (carte fermée) : l'écran donne la récompense d'une quête finie, ou ouvre la
   * carte.
   */
  onAide: () => void;
  onFermerAide: () => void;
  /** `niveauDe(ferme.xp)` : niveau et barre d'XP en haut de la carte. */
  niveau: NiveauJoueur;
  /** `queteEnCours(ferme)`. */
  quete: QueteEnCours | null;
  /** `quetesDuJourEnCours(ferme)`. */
  quetesDuJour?: readonly QueteDuJourEnCours[];
  /**
   * Petit badge sur Piquou : une récompense de quête attend (`queteATerminer` ou
   * `queteDuJourATerminer`).
   */
  badge: boolean;
  onRecompense: () => void;
  onRecompenseDuJour?: (quete: QueteDuJourId) => void;
  /** Le conseil du moment, en tête de la carte (Piquou ne le dit plus de lui-même). */
  conseil: string;
  /** Tutoriel : « Guide » ouvre le guide de Piquou. */
  onGuide?: () => void;
}

interface PropsBulle {
  /** Dernier message de Piquou (conseil, salutation, « Bientôt ! »). */
  texte: string;
  /** La bulle est montrée (elle se replie seule après quelques secondes). */
  visible: boolean;
  onFermer: () => void;
}

/**
 * Bulle des messages de Piquou, posée dans la pile des messages en haut de l'écran (sous Piquou).
 * Elle reste dans la page repliée (lue par les lecteurs d'écran, cachée à l'œil).
 */
export function BullePiquou({ texte, visible, onFermer }: PropsBulle) {
  return (
    <div
      className={visible ? 'bulle' : 'bulle masque'}
      data-evite-menu={visible ? '' : undefined}
      role="status"
      aria-label={TI.cactus}
      onClick={onFermer}
    >
      <p className="bulle-texte">
        <strong className="bulle-nom">{TEXTES.nomCactus}</strong>
        <span>{texte}</span>
      </p>
    </div>
  );
}

/**
 * Piquou en bas à gauche. Le toucher ouvre sa carte en plein écran : son conseil du moment, niveau, barre d'XP, quête en cours, puis
 * l'aide (les gestes du jeu). Un badge montre qu'une quête est finie : le toucher donne alors la
 * récompense (géré par l'écran).
 */
export function Piquou({
  aideOuverte,
  onAide,
  onFermerAide,
  niveau,
  quete,
  quetesDuJour = [],
  badge,
  onRecompense,
  onRecompenseDuJour = () => {},
  conseil,
  onGuide,
}: Props) {
  const refAide = useMemo(() => refAvecSortie(), []);
  return (
    <>
      <button
        type="button"
        className="bouton rond piquou"
        data-evite-menu=""
        aria-label={TI.aide}
        aria-expanded={aideOuverte}
        aria-controls={aideOuverte ? ID_AIDE : undefined}
        onClick={aideOuverte ? onFermerAide : onAide}
      >
        <IconePiquou classe="piquou-avatar" />
        <span className="piquou-aide" aria-hidden="true">
          ?
        </span>
        {badge && (
          <span className="piquou-badge" data-testid="badge-quete">
            <Illustration emoji={ICONES_MARCHE.etoile} />
            <span className="masque">{TEXTES_MARCHE.libelles.queteFinie}</span>
          </span>
        )}
      </button>
      {aideOuverte && (
        <div
          ref={refAide}
          id={ID_AIDE}
          className="bulle aide carte-piquou"
          data-evite-menu=""
          role="region"
          aria-label={TEXTES_MARCHE.libelles.carteCactus}
        >
          <button
            type="button"
            className="bouton rond fermer"
            aria-label={TI.fermerAide}
            onClick={onFermerAide}
          >
            <IconeFermer />
          </button>
          <div className="piquou-entete">
            <IconePiquou classe="piquou-avatar" />
            <p className="bulle-texte">
              <strong className="bulle-nom">{TEXTES.nomCactus}</strong>
              <span>{conseil}</span>
            </p>
          </div>
          {onGuide && (
            <button type="button" className="bouton bouton-guide" onClick={onGuide}>
              <Illustration emoji={TI.emojis.carnet} classe="bouton-guide-icone" />
              {TEXTES_TUTO.guide.bouton}
            </button>
          )}
          {/* Le défilement vit à l'intérieur de la carte : sa barre reste dans le coin arrondi. */}
          <div className="carte-piquou-defile">
            <ProgressionPiquou
              niveau={niveau}
              quete={quete}
              onRecompense={onRecompense}
              quetesDuJour={quetesDuJour}
              onRecompenseDuJour={onRecompenseDuJour}
            />
            <section className="aide-section" role="region" aria-label={TI.aideTitre}>
              <p className="aide-titre">{TI.aideTitre}</p>
              <ul className="aide-gestes">
                {TEXTES.aide.gestes.map((g) => (
                  <li key={g.texte}>
                    <span className="aide-emoji" aria-hidden="true">
                      <Illustration emoji={g.emoji} />
                    </span>
                    {g.texte}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
