import { A_AJOUTER_AU_CONTENU as AJ } from './textes';

/** Pilule du temps qui reste : elle se vide doucement, jamais de rouge ni de compte à rebours. */
export function JaugeTemps({ temps, duree }: { temps: number; duree: number }) {
  const reste = Math.max(0, Math.min(1, 1 - temps / duree));
  return (
    <div
      className="md-temps"
      role="progressbar"
      aria-label={AJ.temps}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(reste * 100)}
    >
      <span className="md-temps-sablier" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path
            d="M6 3h12M6 21h12M7 3c0 5 10 6 10 9s-10 4-10 9M17 3c0 5-10 6-10 9s10 4 10 9"
            fill="none"
            stroke="#6b4a2f"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M9 19h6l-3-4z" fill="#f2c75c" />
        </svg>
      </span>
      <span className="md-temps-piste">
        <span className="md-temps-rempli" style={{ transform: `scaleX(${reste})` }} />
      </span>
    </div>
  );
}
