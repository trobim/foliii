interface Props {
  /** Nom accessible, ex. « Satiété de Mimou ». */
  nom: string;
  titre: string;
  emoji: string;
  valeur: number;
  /** Classe de couleur de la barre (voir style.css). */
  couleur: 'satiete' | 'eau' | 'bonheur' | 'cabane';
}

/** En dessous, la barre devient orange (jamais de rouge alarmant). */
const SEUIL_BAS = 40;

export function Jauge({ nom, titre, emoji, valeur, couleur }: Props) {
  const v = Math.round(Math.min(100, Math.max(0, valeur)));
  return (
    <div
      className="jauge"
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
        <span className="jauge-titre">{titre}</span>
        <span className="jauge-barre">
          <span
            className={`jauge-rempli jauge-${v < SEUIL_BAS ? 'basse' : couleur}`}
            style={{ width: `${v}%` }}
          />
        </span>
      </span>
    </div>
  );
}
