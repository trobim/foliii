/** La grimpe de Mimou : on la bat en haut du volcan, elle fait confiance à Popcorn. */
import { useEffect, useRef, useState, type JSX } from 'react';
import { GRIMPE, TEXTES_JEUX_VOLCAN } from '@foliii/content';
import { DUREE_FETE, EcranJeu } from '../EcranJeu';
import type { PropsDefiHeros } from '../mondes';
import { GrimpeScene } from './GrimpeScene';
import { avancerGrimpe, demarrerGrimpe, grimperVers, prises, type EtatGrimpe } from './logique';
import '../course/course.css';
import './volcan.css';

const TG = TEXTES_JEUX_VOLCAN.grimpe;

/** Ce que l'écran montre ; `cle` change avec lui. */
const vue = (e: EtatGrimpe) => {
  const n = {
    compte: Math.ceil(e.depart),
    cibles: prises(e).map((c) => c.col),
    etage: e.etage,
    devant: e.etage >= e.mimou,
    debut: e.t < 1.4,
    fin: e.fin,
  };
  return { ...n, cle: Object.values(n).join() };
};

export function GrimpeMimou({
  graine,
  onGagne,
  onFermer,
  mouvementReduit = false,
}: PropsDefiHeros): JSX.Element {
  const [manche, setManche] = useState(0);
  const [enJeu, setEnJeu] = useState(false);
  const [depart] = useState(() => demarrerGrimpe(graine));
  const etat = useRef<EtatGrimpe>(depart);
  const [v, setV] = useState(() => vue(depart));
  const mimou = useRef<HTMLSpanElement>(null);

  /** Lance la manche `m` (0 : la première) : une nouvelle cheminée, et Mimou un peu plus lent. */
  const lancer = (m: number) => {
    etat.current = demarrerGrimpe((graine + m * 7919) | 0, m);
    setManche(m);
    setV(vue(etat.current));
    setEnJeu(true);
  };
  const pas = (dt: number) => {
    // `fin` : une image peut encore passer avant que React redessine, la victoire ne compte qu'une fois.
    if (!enJeu || etat.current.fin) return;
    const e = avancerGrimpe(etat.current, dt);
    etat.current = e;
    mimou.current?.style.setProperty('--p', `${Math.min(1, e.mimou / GRIMPE.etages)}`);
    const n = vue(e);
    // Redessiné seulement quand ce que l'écran montre a changé.
    if (n.cle !== v.cle) setV(n);
    if (e.fin) {
      setEnJeu(false);
      // Compté tout de suite : quitter pendant la fête ne fait rien perdre.
      if (e.fin === 'gagne') onGagne();
    }
  };
  const grimper = (col: number) => {
    if (enJeu) etat.current = grimperVers(etat.current, col);
  };

  const gagne = v.fin === 'gagne';
  const fini = useRef(onFermer);
  useEffect(() => {
    fini.current = onFermer;
  }, [onFermer]);
  useEffect(() => {
    if (!gagne) return;
    const id = window.setTimeout(() => fini.current(), DUREE_FETE);
    return () => window.clearTimeout(id);
  }, [gagne]);

  const consigne = !enJeu
    ? gagne
      ? TG.gagne
      : null
    : v.compte > 0
      ? `${v.compte}`
      : v.debut
        ? TG.partez
        : v.devant
          ? TG.devant
          : TG.derriere;
  const rate = v.fin === 'perdu' || v.fin === 'mousse' ? v.fin : null;
  return (
    <EcranJeu
      nom={TG.titre}
      classe="volcan"
      tableau="grimpe"
      voile={`${manche}`}
      consigne={consigne}
      clavier={
        enJeu
          ? v.cibles.map((c) => ({ cle: `${c}`, nom: TG.noms[c]!, faire: () => grimper(c) }))
          : []
      }
      fete={gagne ? '🔥' : null}
      onQuitter={onFermer}
      quitter={TEXTES_JEUX_VOLCAN.quitter}
      scene={
        <GrimpeScene
          key={manche}
          etat={etat}
          pas={pas}
          onGrimper={grimper}
          mouvementReduit={mouvementReduit}
        />
      }
    >
      {enJeu && (
        <div className="volcan-montee" aria-hidden="true">
          <span
            className="volcan-pion joueur"
            style={{ bottom: `${(v.etage / GRIMPE.etages) * 100}%` }}
          >
            <b>{TG.toi}</b>
          </span>
          <span ref={mimou} className="volcan-pion mimou">
            <b>{TG.lui}</b>
          </span>
        </div>
      )}
      {!enJeu && !v.fin && (
        <div className="course-carte" role="dialog" aria-label={TG.titre}>
          <h2>{TG.titre}</h2>
          {TG.regles.map((r) => (
            <p key={r}>{r}</p>
          ))}
          <button
            type="button"
            className="course-bouton principal"
            onClick={() => lancer(0)}
            autoFocus
          >
            {TG.grimper}
          </button>
        </div>
      )}
      {rate && (
        <div className="course-carte fin" role="dialog" aria-live="polite">
          <h2>{TG[rate]}</h2>
          <p>{TG.encore}</p>
          <div className="course-boutons">
            <button
              type="button"
              className="course-bouton principal"
              onClick={() => lancer(manche + 1)}
              autoFocus
            >
              {TG.rejouer}
            </button>
            <button type="button" className="course-bouton" onClick={onFermer}>
              {TG.sortir}
            </button>
          </div>
        </div>
      )}
    </EcranJeu>
  );
}
