import { useCallback, useEffect, useRef, useState } from 'react';
import { Biberon, DemoBiberon } from './Biberon';
import { DessinRetour } from './Dessins';
import type { MiniDefiId } from './logique';
import { TM, TME as AJ } from './textes';
import { DemoTri, TriLegumes } from './TriLegumes';
import './minidefis.css';

/** Contrat commun des mini-défis : une graine, un résultat. Rien d'autre ne sort. */
export interface PropsMiniDefi {
  graine: number;
  /** Appelé une seule fois : vrai si réussi. La récompense est calculée par game-core. */
  onFini: (reussi: boolean) => void;
  mouvementReduit?: boolean;
}

/** Temps pendant lequel le message de fin reste affiché avant de rendre la main (ms). */
export const DUREE_MESSAGE_FIN = 1500;

type Phase = 'demo' | 'jeu' | 'fin';

/**
 * Surcouche plein écran d'un mini-défi : démonstration animée + consigne + « C'est parti »,
 * puis la partie, puis un message gentil (réussi ou raté) avant de rendre la main.
 * Un petit « Passer » est toujours là : un enfant n'est jamais bloqué.
 */
export function MiniDefi({
  id,
  graine,
  onFini,
  mouvementReduit = false,
}: PropsMiniDefi & { id: MiniDefiId }) {
  const [phase, setPhase] = useState<Phase>('demo');
  const [reussi, setReussi] = useState(false);
  const textes = TM[id];

  const rappel = useRef(onFini);
  useEffect(() => {
    rappel.current = onFini;
  });
  const deja = useRef(false);
  const terminer = useCallback((r: boolean) => {
    if (deja.current) return;
    deja.current = true;
    rappel.current(r);
  }, []);

  const resultat = useCallback((r: boolean) => {
    setReussi(r);
    setPhase('fin');
  }, []);

  useEffect(() => {
    if (phase !== 'fin') return;
    const t = window.setTimeout(() => terminer(reussi), DUREE_MESSAGE_FIN);
    return () => window.clearTimeout(t);
  }, [phase, reussi, terminer]);

  // Le focus suit la partie au clavier ; au doigt, pas d'anneau de focus qui surgit.
  const voile = useRef<HTMLDivElement>(null);
  const fin = useRef<HTMLButtonElement>(null);
  const [parClavier, setParClavier] = useState(false);
  useEffect(() => {
    if (phase === 'demo') voile.current?.focus();
    if (phase === 'fin' && parClavier) fin.current?.focus();
  }, [phase, parClavier]);

  return (
    <div
      ref={voile}
      tabIndex={-1}
      className={`md-voile${mouvementReduit ? ' mouvement-reduit md-calme' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={textes.titre}
      data-minidefi={id}
      data-phase={phase}
    >
      <div className="md-carte">
        <h2 className="md-titre">{textes.titre}</h2>

        {phase === 'demo' && (
          <>
            <div className="md-scene-demo" role="img" aria-label={AJ.demo}>
              {id === 'biberon' ? <DemoBiberon /> : <DemoTri />}
            </div>
            <p className="md-consigne">{textes.consigne}</p>
            <button
              type="button"
              className="bouton md-commencer"
              onClick={(ev) => {
                // detail = 0 : activé au clavier (Entrée ou Espace), pas au doigt.
                setParClavier(ev.detail === 0);
                setPhase('jeu');
              }}
            >
              {TM.commencer}
            </button>
          </>
        )}

        {phase !== 'demo' &&
          (id === 'biberon' ? (
            <Biberon
              graine={graine}
              actif={phase === 'jeu'}
              focusAuto={parClavier}
              onResultat={resultat}
            />
          ) : (
            <TriLegumes graine={graine} actif={phase === 'jeu'} onResultat={resultat} />
          ))}

        {phase === 'fin' && (
          <button
            ref={fin}
            type="button"
            className={`md-fin ${reussi ? 'reussi' : 'rate'}`}
            onClick={() => terminer(reussi)}
            aria-live="polite"
          >
            <span className="md-fin-icone" aria-hidden="true">
              <DessinRetour bon={reussi} />
            </span>
            <span className="md-fin-texte">{reussi ? textes.reussi : textes.rate}</span>
            <span className="md-fin-continuer">{AJ.continuer}</span>
          </button>
        )}
      </div>

      {phase !== 'fin' && (
        <button type="button" className="bouton md-passer" onClick={() => terminer(false)}>
          {AJ.passer}
        </button>
      )}
    </div>
  );
}
