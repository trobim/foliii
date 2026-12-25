import { TEXTES_PORTAIL } from '@foliii/content';
import { langue, LANGUES, NOMS_LANGUES, type Langue } from '@foliii/langues';
import { choisirLangue } from '@foliii/langues/page';
import type { EtatHorsLigne } from './useHorsLigne';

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

const DESSINS: Record<EtatHorsLigne, string> = {
  pret: 'M7.4 12.4l3.2 3.2 6-6.4',
  encours: 'M12 6.8v9.6M8 12.6l4 4 4-4',
  absent: 'M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2',
};

/** Note discrète en bas du menu : les jeux sont-ils gardés sur l'appareil ? */
export function NoteHorsLigne({ etat }: { etat: EtatHorsLigne }) {
  return (
    <p className={`portail-hors-ligne ${etat}`} role="status">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d={DESSINS[etat]} />
      </svg>
      {T.horsLigne[etat]}
    </p>
  );
}
