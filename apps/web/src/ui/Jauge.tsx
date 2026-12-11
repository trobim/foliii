import { SOINS } from '@foliii/content';
import { Illustration } from './Illustrations';
import { TI } from './textes';

interface Props {
  /** Nom accessible, ex. « Satiété de Mimou ». */
  nom: string;
  /** Titre visible, ex. « Ventre ». */
  titre: string;
  emoji: string;
  valeur: number;
  /** Classe de couleur de la barre (voir style.css). */
  couleur: 'satiete' | 'eau' | 'bonheur' | 'cabane';
}

/** Sous le seuil « content », la barre devient orange avec un « ! » doux (jamais de rouge). */
export const SEUIL_BAS = SOINS.humeur.content;

export function borner(valeur: number): number {
  return Math.round(Math.min(100, Math.max(0, valeur)));
}

export function Jauge({ nom, titre, emoji, valeur, couleur }: Props) {
  const v = borner(valeur);
  const basse = v < SEUIL_BAS;
  return (
    <div
      className={basse ? 'jauge basse' : 'jauge'}
      role="meter"
      aria-label={nom}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
    >
      <Illustration emoji={emoji} classe="jauge-emoji" />
      <span className="jauge-corps">
        <span className="jauge-titre" aria-hidden="true">
          {titre}
          {basse && <span className="jauge-signe">{TI.emojis.bas}</span>}
        </span>
        <span className="jauge-barre">
          <span
            className={`jauge-rempli jauge-${basse ? 'basse' : couleur}${v === 0 ? ' vide' : ''}`}
            style={{ width: `${v}%` }}
          />
        </span>
      </span>
    </div>
  );
}

/** Teinte de la santé, comme la barre au-dessus de la tête dans la scène (jamais de rouge). */
export function teinteSante(valeur: number): 'bien' | 'moyen' | 'bas' {
  if (valeur >= SOINS.humeur.content) return 'bien';
  if (valeur >= SOINS.humeur.bof) return 'moyen';
  return 'bas';
}

/** Mini barre sans texte visible (jetons) : le nom accessible dit tout. */
export function MiniJauge({ nom, valeur }: { nom: string; valeur: number }) {
  const v = borner(valeur);
  return (
    <div
      className="mini-jauge"
      role="meter"
      aria-label={nom}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
    >
      <span
        className={`mini-rempli sante-${teinteSante(v)}${v === 0 ? ' vide' : ''}`}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}
