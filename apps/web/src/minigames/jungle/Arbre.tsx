/** Le grand arbre : trois jardins à relier, la fleur géante s'ouvre, Chocolat a son pouvoir. */
import { useEffect, useRef, useState, type JSX } from 'react';
import { GRAND_ARBRE, TEXTES_JEUX_JUNGLE } from '@foliii/content';
import { DUREE_FETE, EcranJeu } from '../EcranJeu';
import type { PropsDefiHeros } from '../mondes';
import { ArbreScene } from './ArbreScene';
import {
  arbreRelie,
  avancerArbre,
  cheminEau,
  demarrerArbre,
  ouvertures,
  tournerCase,
  type EtatArbre,
} from './logique';
import '../course/course.css';
import './jungle.css';

const TA = TEXTES_JEUX_JUNGLE.arbre;

/** Ce que l'écran montre ; `cle` change avec lui. */
const vue = (e: EtatArbre) => {
  const mouillees = cheminEau(e).cases;
  const n = {
    tableau: e.tableau,
    colonnes: e.colonnes,
    /** Les morceaux : leur case, les côtés qu'ils relient, et l'eau. */
    morceaux: e.cases.flatMap((c, k) =>
      c ? [{ k, cotes: [...ouvertures(c)].sort(), eau: mouillees.includes(k) }] : [],
    ),
    relie: arbreRelie(e),
    bu: e.pause > 0,
    fin: e.fin,
  };
  return { ...n, cle: JSON.stringify(n) };
};

export function DefiGrandArbre({
  graine,
  onGagne,
  onFermer,
  mouvementReduit = false,
}: PropsDefiHeros): JSX.Element {
  const [enJeu, setEnJeu] = useState(false);
  const [depart] = useState(() => demarrerArbre(graine));
  const etat = useRef<EtatArbre>(depart);
  const visee = useRef<number | null>(null);
  const [v, setV] = useState(() => vue(depart));

  const poser = (e: EtatArbre) => {
    const avant = etat.current;
    etat.current = e;
    const n = vue(e);
    if (n.cle !== v.cle) setV(n);
    // Compté tout de suite : quitter pendant la fête ne fait rien perdre.
    if (e.fin && !avant.fin) onGagne();
  };
  const tourner = (k: number) => {
    if (enJeu) poser(tournerCase(etat.current, k));
  };

  const fini = useRef(onFermer);
  useEffect(() => {
    fini.current = onFermer;
  }, [onFermer]);
  useEffect(() => {
    if (!v.fin) return;
    const id = window.setTimeout(() => fini.current(), DUREE_FETE);
    return () => window.clearTimeout(id);
  }, [v.fin]);

  const consigne = !enJeu
    ? null
    : v.fin
      ? TA.gagne
      : v.bu
        ? TA.suivant
        : v.relie
          ? TA.coule
          : TA.consigne;
  return (
    <EcranJeu
      nom={TA.titre}
      classe="jungle"
      tableau="arbre"
      voile={`${v.tableau}`}
      consigne={consigne}
      aide={consigne === TA.consigne ? TA.aide : null}
      jauge={
        enJeu
          ? {
              nom: TA.tableau,
              valeur: v.tableau + (v.bu || v.fin ? 1 : 0),
              max: GRAND_ARBRE.tableaux.length,
              emoji: '🌸',
            }
          : null
      }
      clavier={
        enJeu && !v.relie
          ? v.morceaux.map(({ k, cotes, eau }) => ({
              cle: `${v.tableau}-${k}`,
              nom: TA.case
                .replace('{r}', `${Math.floor(k / v.colonnes) + 1}`)
                .replace('{c}', `${(k % v.colonnes) + 1}`)
                .replace('{a}', TA.cotes[cotes[0]!]!)
                .replace('{b}', TA.cotes[cotes[1]!]!)
                .concat(eau ? `, ${TA.mouillee}` : ''),
              viser: (oui: boolean) => {
                visee.current = oui ? k : null;
              },
              faire: () => tourner(k),
            }))
          : []
      }
      fete={v.fin ? '🌸' : null}
      onQuitter={onFermer}
      quitter={TEXTES_JEUX_JUNGLE.quitter}
      scene={
        <ArbreScene
          key={v.tableau}
          etat={etat}
          visee={visee}
          pas={(dt) => {
            if (!etat.current.fin) poser(avancerArbre(etat.current, dt));
          }}
          onTourner={tourner}
          mouvementReduit={mouvementReduit}
        />
      }
    >
      {!enJeu && (
        <div className="course-carte" role="dialog" aria-label={TA.titre}>
          <h2>{TA.titre}</h2>
          {TA.regles.map((r) => (
            <p key={r}>{r}</p>
          ))}
          <button
            type="button"
            className="course-bouton principal"
            onClick={() => setEnJeu(true)}
            autoFocus
          >
            {TA.jouer}
          </button>
        </div>
      )}
    </EcranJeu>
  );
}
