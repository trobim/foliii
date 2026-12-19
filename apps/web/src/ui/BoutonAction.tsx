import type { ReactNode } from 'react';
import { Illustration } from './Illustrations';
import { TI } from './textes';

/** Petite étoile qui signale l'action conseillée (en plus du contour et de l'animation). */
export function Etoile() {
  return (
    <span className="etoile" aria-hidden="true">
      <Illustration emoji={TI.emojis.conseil} />
    </span>
  );
}

interface BoutonRondProps {
  classe: string;
  emoji: string;
  texte: string;
  conseille?: boolean;
  onClick: () => void;
  nomAccessible?: string | undefined;
  decritPar?: string | undefined;
  /** Position dans un cercle ou un éventail (px depuis le centre, ou longueur CSS). */
  x: number | string;
  y: number | string;
  /** Libellé au-dessus du disque (sinon dessous). */
  dessus?: boolean;
  /** Icône seule : pas de libellé écrit, `texte` devient le nom accessible. */
  sansTexte?: boolean;
  children?: ReactNode;
  /** Après le libellé (lu après lui) : texte pour les lecteurs d'écran, pastille posée sur le disque. */
  apres?: ReactNode;
  /** Il attend (geste en cours) : grisé et `aria-disabled`, mais il garde le focus. */
  desactive?: boolean;
  /** Repère du tutoriel (`data-tuto`) : le doigt de Piquou peut montrer ce bouton. */
  tuto?: string | undefined;
}

/** Bouton rond avec un libellé dessous, posé autour d'un centre (menu en cercle, éventail). */
export function BoutonRond({
  classe,
  emoji,
  texte,
  conseille = false,
  onClick,
  nomAccessible,
  decritPar,
  x,
  y,
  dessus = false,
  sansTexte = false,
  children,
  apres,
  desactive = false,
  tuto,
}: BoutonRondProps) {
  return (
    <button
      type="button"
      className={`bouton bouton-rond ${classe}${dessus ? ' libelle-dessus' : ''}${sansTexte ? ' sans-texte' : ''}${conseille ? ' conseille' : ''}`}
      style={{
        left: typeof x === 'number' ? `${x}px` : x,
        top: typeof y === 'number' ? `${y}px` : y,
      }}
      aria-label={nomAccessible ?? (sansTexte ? texte : undefined)}
      aria-describedby={decritPar}
      aria-disabled={desactive || undefined}
      data-tuto={tuto}
      onClick={onClick}
    >
      <span className="rond-disque">
        {conseille && <Etoile />}
        <Illustration emoji={emoji} classe="rond-emoji" />
        {children}
      </span>
      {!sansTexte && <span className="rond-texte">{texte}</span>}
      {apres}
    </button>
  );
}
