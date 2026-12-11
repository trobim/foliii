import { SOINS } from '@foliii/content';
import { LIBELLES } from './libelles';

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

export function Jauge({ nom, titre, emoji, valeur, couleur }: Props) {
  const v = Math.round(Math.min(100, Math.max(0, valeur)));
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
      <span className="jauge-emoji" aria-hidden="true">
        {emoji}
      </span>
      <span className="jauge-corps">
        <span className="jauge-titre" aria-hidden="true">
          {titre}
          {basse && <span className="jauge-signe">{LIBELLES.emojis.bas}</span>}
        </span>
        <span className="jauge-barre">
          <span
            className={`jauge-rempli jauge-${basse ? 'basse' : couleur}`}
            style={{ width: `${v}%` }}
          />
        </span>
      </span>
    </div>
  );
}
