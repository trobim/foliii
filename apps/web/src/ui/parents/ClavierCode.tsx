import { useCallback, useEffect, useRef, useState } from 'react';
import { PARENTS, TEXTES_PARENTS } from '@foliii/content';
import { Dialogue } from '../Dialogues';
import { IconeCommune } from '../Icones';
import { TI } from '../textes';

const T = TEXTES_PARENTS;
const { chiffres } = PARENTS.code;

interface Props {
  consigne: string;
  aide: string;
  /** Appelé au dernier chiffre. Rend le mot à montrer si ça n'a pas marché ; le code s'efface. */
  onCode: (code: string) => Promise<string | null>;
  onRetour: () => void;
  onFermer: () => void;
}

/** Les quatre chiffres du code des parents : ils partent tout seuls, sans bouton « OK ». */
export function ClavierCode({ consigne, aide, onCode, onRetour, onFermer }: Props) {
  const [code, setCode] = useState('');
  const [souci, setSouci] = useState('');
  const [envoi, setEnvoi] = useState(false);
  /** Deux touches dans le même instant : la deuxième voit déjà la première. */
  const tape = useRef('');

  const taper = useCallback(
    async (chiffre: string | null) => {
      if (tape.current.length === chiffres) return;
      tape.current = chiffre === null ? tape.current.slice(0, -1) : tape.current + chiffre;
      setCode(tape.current);
      setSouci('');
      if (tape.current.length < chiffres) return;
      setEnvoi(true);
      // Une panne de l'appareil (stockage refusé) ne fige pas le clavier.
      const mot = await onCode(tape.current).catch(() => T.pasEnregistre);
      if (mot === null) return;
      tape.current = '';
      setCode('');
      setEnvoi(false);
      setSouci(mot);
    },
    [onCode],
  );
  // Le code est parti : on attend la réponse, sinon le parent ne verrait jamais son lien.
  const retour = useCallback(() => {
    if (tape.current.length < chiffres) onRetour();
  }, [onRetour]);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') retour();
      else if (/^\d$/.test(e.key)) void taper(e.key);
      else if (e.key === 'Backspace') void taper(null);
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [taper, retour]);

  const bouton = (c: string) => (
    <button key={c} type="button" className="bouton" onClick={() => void taper(c)}>
      {c}
    </button>
  );
  return (
    <Dialogue
      titre={T.code}
      classe="fenetre-code"
      fermer={TI.fermer}
      retour={T.retour}
      onAnnuler={retour}
      onFermer={() => {
        if (!envoi) onFermer();
      }}
    >
      <p className="dialogue-texte code-consigne">{consigne}</p>
      <p
        className="code-points"
        role="img"
        aria-label={`${code.length}/${chiffres}`}
        aria-busy={envoi}
      >
        {Array.from({ length: chiffres }, (_, i) => (
          <i key={i} className={i < code.length ? 'plein' : ''} />
        ))}
      </p>
      <p className="code-souci" role="alert">
        {souci}
      </p>
      <div className="code-touches">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(bouton)}
        <span />
        {bouton('0')}
        <button
          type="button"
          className="bouton code-effacer"
          aria-label={T.effacer}
          onClick={() => void taper(null)}
        >
          <IconeCommune nom="effacer" />
        </button>
      </div>
      <p className="code-aide">{aide}</p>
    </Dialogue>
  );
}
