import { useCallback, useEffect, useReducer, useRef, useState, type Ref } from 'react';
import { Biberon, DemoBiberon } from './Biberon';
import { DessinRetour } from './Dessins';
import { DEBUT_MINI_DEFI, derouler, graineDeLEssai, type MiniDefiId } from './logique';
import { TM, TME as AJ } from './textes';
import { DemoTri, TriLegumes } from './TriLegumes';
import './minidefis.css';

/** Contrat commun des mini-défis : une graine, un résultat. Rien d'autre ne sort. */
export interface PropsMiniDefi {
  graine: number;
  /**
   * Appelé une seule fois. `true` uniquement après une partie réussie ; `false` uniquement si
   * l'enfant touche « Passer ». Une partie ratée n'appelle rien : l'enfant rejoue sur place.
   * La récompense est calculée par game-core.
   */
  onFini: (reussi: boolean) => void;
  mouvementReduit?: boolean;
}

/** Temps pendant lequel le message de réussite reste affiché avant de rendre la main (ms). */
export const DUREE_MESSAGE_FIN = 1500;

/** Panneau de fin : réussite (toucher pour continuer) ou raté (gros « Rejouer »). */
export function PanneauFin({
  id,
  reussi,
  onContinuer,
  onRejouer,
  refBouton,
}: {
  id: MiniDefiId;
  reussi: boolean;
  onContinuer: () => void;
  /** detail = 0 : activé au clavier. */
  onRejouer: (detail: number) => void;
  refBouton?: Ref<HTMLButtonElement>;
}) {
  const textes = TM[id];
  if (reussi) {
    return (
      <button
        ref={refBouton}
        type="button"
        className="md-fin reussi"
        onClick={onContinuer}
        aria-live="polite"
      >
        <span className="md-fin-icone" aria-hidden="true">
          <DessinRetour bon />
        </span>
        <span className="md-fin-texte">{textes.reussi}</span>
        <span className="md-fin-continuer">{AJ.continuer}</span>
      </button>
    );
  }
  return (
    <div className="md-fin rate">
      <span className="md-fin-icone" aria-hidden="true">
        <DessinRetour bon={false} />
      </span>
      <p className="md-fin-texte" aria-live="polite">
        {textes.rate}
      </p>
      <button
        ref={refBouton}
        type="button"
        className="bouton md-rejouer"
        onClick={(ev) => onRejouer(ev.detail)}
      >
        {TM.rejouer}
      </button>
    </div>
  );
}

/**
 * Surcouche plein écran d'un mini-défi : démonstration animée + consigne + « C'est parti »,
 * puis la partie. Réussie : un message puis on rend la main. Ratée : rien ne se passe, un gros
 * « Rejouer » relance tout de suite une nouvelle partie (sans revoir la démo).
 * Un petit « Passer » est toujours là : un enfant n'est jamais bloqué.
 */
export function MiniDefi({
  id,
  graine,
  onFini,
  mouvementReduit = false,
}: PropsMiniDefi & { id: MiniDefiId }) {
  const [{ phase, essai }, agir] = useReducer(derouler, DEBUT_MINI_DEFI);
  const textes = TM[id];
  const grainePartie = graineDeLEssai(graine, essai);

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

  const resultat = useCallback((r: boolean) => agir({ type: 'resultat', reussi: r }), []);

  useEffect(() => {
    if (phase !== 'reussi') return;
    const t = window.setTimeout(() => terminer(true), DUREE_MESSAGE_FIN);
    return () => window.clearTimeout(t);
  }, [phase, terminer]);

  // Le focus suit la partie au clavier ; au doigt, pas d'anneau de focus qui surgit.
  const voile = useRef<HTMLDivElement>(null);
  const fin = useRef<HTMLButtonElement>(null);
  const [parClavier, setParClavier] = useState(false);
  const finie = phase === 'reussi' || phase === 'rate';
  useEffect(() => {
    if (phase === 'demo') voile.current?.focus();
    if (finie && parClavier) fin.current?.focus();
  }, [phase, finie, parClavier]);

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
      data-essai={essai}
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
                agir({ type: 'commencer' });
              }}
            >
              {TM.commencer}
            </button>
          </>
        )}

        {/* key = essai : « Rejouer » remonte une partie neuve avec sa propre graine. */}
        {phase !== 'demo' &&
          (id === 'biberon' ? (
            <Biberon
              key={essai}
              graine={grainePartie}
              actif={phase === 'jeu'}
              focusAuto={parClavier}
              onResultat={resultat}
            />
          ) : (
            <TriLegumes
              key={essai}
              graine={grainePartie}
              actif={phase === 'jeu'}
              onResultat={resultat}
            />
          ))}

        {finie && (
          <PanneauFin
            id={id}
            reussi={phase === 'reussi'}
            refBouton={fin}
            onContinuer={() => terminer(true)}
            onRejouer={(detail) => {
              setParClavier(detail === 0);
              agir({ type: 'rejouer' });
            }}
          />
        )}
      </div>

      {phase !== 'reussi' && (
        <button type="button" className="bouton md-passer" onClick={() => terminer(false)}>
          {AJ.passer}
        </button>
      )}
    </div>
  );
}
