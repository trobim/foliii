import { TEXTES_PORTAIL } from '@foliii/content';
import { langue, LANGUES, NOMS_LANGUES, type Langue } from '@foliii/langues';
import { choisirLangue } from '@foliii/langues/page';

const T = TEXTES_PORTAIL;

/** La langue de tous les jeux, en liste déroulante (demande de Fabio, 25 décembre 2026). */
export function ChoixLangue({ inactif }: { inactif: boolean }) {
  return (
    <div className="portail-langue">
      <svg className="portail-globe" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3.5 9h17M3.5 15h17" />
      </svg>
      <select
        aria-label={T.langue}
        value={langue()}
        disabled={inactif}
        onChange={(e) => choisirLangue(e.target.value as Langue)}
      >
        {LANGUES.map((l) => (
          <option key={l} value={l} lang={l}>
            {NOMS_LANGUES[l]}
          </option>
        ))}
      </select>
      <svg className="portail-chevron" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9.5l6 6 6-6" />
      </svg>
    </div>
  );
}

/** Les jeux sont-ils gardés sur l'appareil ? Une petite flèche, verte quand tout est prêt. */
export function PretHorsLigne({ pret }: { pret: boolean }) {
  const texte = pret ? T.horsLignePret : T.horsLigneBientot;
  return (
    <span
      className={`portail-hors-ligne${pret ? ' pret' : ''}`}
      role="img"
      aria-label={texte}
      title={texte}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6.5v10M7.8 12.6l4.2 4.2 4.2-4.2" />
      </svg>
    </span>
  );
}
