/** La grande comète : Popcorn la rejoint d'anneau en anneau, et sait voler pour toujours. */
import { useEffect, useRef, useState, type JSX } from 'react';
import { TEXTES_JEUX_ESPACE, VOL } from '@foliii/content';
import { DUREE_FETE, EcranJeu } from '../EcranJeu';
import type { PropsDefiHeros } from '../mondes';
import { avancerVol, demarrerVol, guider, type EtatVol } from './logique';
import { VolScene } from './VolScene';
import '../course/course.css';
import './espace.css';

const TV = TEXTES_JEUX_ESPACE.vol;
/** La jauge : une étoile pour deux anneaux d'avance repris. */
const ETOILES = VOL.retard / 2;

/** Ce que l'écran montre ; `cle` change avec lui. */
const vue = (e: EtatVol) => {
  const n = {
    pris: e.fin === 'gagne' ? ETOILES : Math.floor((VOL.retard - e.retard) / 2),
    dernier: e.dernier,
    presque: e.retard <= VOL.retard / 4,
    fin: e.fin,
  };
  return { ...n, cle: Object.values(n).join() };
};

export function VolPopcorn({
  graine,
  onGagne,
  onFermer,
  mouvementReduit = false,
}: PropsDefiHeros): JSX.Element {
  const [manche, setManche] = useState(0);
  const [enJeu, setEnJeu] = useState(false);
  const [depart] = useState(() => demarrerVol(graine));
  const etat = useRef<EtatVol>(depart);
  const [v, setV] = useState(() => vue(depart));

  /** Lance la manche `m` (0 : la première) : un nouveau chemin d'anneaux à chaque fois. */
  const lancer = (m: number) => {
    etat.current = demarrerVol((graine + m * 7919) | 0);
    setManche(m);
    setV(vue(etat.current));
    setEnJeu(true);
  };
  const pas = (dt: number) => {
    // `fin` : une image peut encore passer avant que React redessine, la victoire ne compte qu'une fois.
    if (!enJeu || etat.current.fin) return;
    const e = avancerVol(etat.current, dt);
    etat.current = e;
    const n = vue(e);
    if (n.cle !== v.cle) setV(n);
    if (e.fin) {
      setEnJeu(false);
      // Compté tout de suite : quitter pendant la fête ne fait rien perdre.
      if (e.fin === 'gagne') onGagne();
    }
  };
  const aller = ([dx, dy]: Direction) => {
    const { but } = etat.current;
    etat.current = guider(etat.current, but.x + dx * VOL.pas, but.y + dy * VOL.pas);
  };

  // Au clavier : les flèches (tenues, elles se répètent), en plus des boutons.
  const bouger = useRef(aller);
  useEffect(() => {
    bouger.current = aller;
  });
  useEffect(() => {
    if (!enJeu) return;
    const touche = (ev: KeyboardEvent) => {
      const d = FLECHES[ev.key];
      if (!d) return;
      ev.preventDefault();
      bouger.current(d);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [enJeu]);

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

  const consigne = gagne
    ? TV.gagne
    : !enJeu
      ? null
      : v.dernier === 'cogne' || v.dernier === 'rate'
        ? TV[v.dernier]
        : v.presque
          ? TV.presque
          : v.dernier === 'anneau'
            ? TV.anneau
            : TV.consigne;
  return (
    <EcranJeu
      nom={TV.titre}
      classe="espace"
      tableau="vol"
      voile={`${manche}`}
      consigne={consigne}
      jauge={
        enJeu || gagne ? { nom: TV.distance, valeur: v.pris, max: ETOILES, emoji: '⭐' } : null
      }
      clavier={
        enJeu
          ? DIRECTIONS.map(({ nom, d }) => ({ cle: nom, nom: TV[nom], faire: () => aller(d) }))
          : []
      }
      fete={gagne ? '⭐' : null}
      onQuitter={onFermer}
      quitter={TEXTES_JEUX_ESPACE.quitter}
      scene={
        <VolScene
          key={manche}
          etat={etat}
          pas={pas}
          enJeu={enJeu}
          onGuider={(x, y) => {
            etat.current = guider(etat.current, x, y);
          }}
          mouvementReduit={mouvementReduit}
        />
      }
    >
      {!enJeu && !v.fin && (
        <div className="course-carte" role="dialog" aria-label={TV.titre}>
          <h2>{TV.titre}</h2>
          {TV.regles.map((r) => (
            <p key={r}>{r}</p>
          ))}
          <button
            type="button"
            className="course-bouton principal"
            onClick={() => lancer(0)}
            autoFocus
          >
            {TV.jouer}
          </button>
        </div>
      )}
      {v.fin === 'perdu' && (
        <div className="course-carte fin" role="dialog" aria-live="polite">
          <h2>{TV.perdu}</h2>
          <p>{TV.repasse}</p>
          <div className="course-boutons">
            <button
              type="button"
              className="course-bouton principal"
              onClick={() => lancer(manche + 1)}
              autoFocus
            >
              {TV.encore}
            </button>
            <button type="button" className="course-bouton" onClick={onFermer}>
              {TV.sortir}
            </button>
          </div>
        </div>
      )}
    </EcranJeu>
  );
}

type Direction = readonly [dx: number, dy: number];
const DIRECTIONS = [
  { nom: 'gauche', d: [-1, 0] },
  { nom: 'haut', d: [0, 1] },
  { nom: 'bas', d: [0, -1] },
  { nom: 'droite', d: [1, 0] },
] as const;
const FLECHES: Readonly<Record<string, Direction>> = {
  ArrowLeft: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowRight: [1, 0],
};
