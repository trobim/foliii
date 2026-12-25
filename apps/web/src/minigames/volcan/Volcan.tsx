/**
 * L'aventure du Mont Braise : on a touché une Braise, elle a filé de l'autre côté de la rivière
 * de lave. Popcorn traverse sur les pierres, puis souffle sur les braises pour gagner sa
 * confiance. Règles dans logique.ts ; la confiance est comptée par game-core (`onMoment`).
 */
import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import { MONDES, SOUFFLE, TEXTES_JEUX_VOLCAN as TV, TEXTES_VOLCAN } from '@foliii/content';
import { Illustration } from '../../ui/Illustrations';
import { DUREE_FETE, EcranJeu, useCarton } from '../EcranJeu';
import type { PropsAventureMonde } from '../mondes';
import {
  avancerPierres,
  avancerSouffle,
  dansLeVert,
  demarrerPierres,
  demarrerSouffle,
  sautsPossibles,
  sauterVers,
  soufflePerdu,
  type EtatPierres,
  type EtatSouffle,
} from './logique';
import { PierresScene } from './PierresScene';
import { SouffleScene } from './SouffleScene';
import './volcan.css';

/** Ce que l'écran montre de la traversée : redessiné seulement quand ça change. */
const vuePierres = (e: EtatPierres) => ({
  cibles: sautsPossibles(e).map((c) => c.col),
  derniere: e.rang === e.rangees.length - 1,
  plongeuses: (e.rangees[e.rang + 1] ?? []).some((p) => p?.genre === 'plongeuse'),
  plouf: e.plouf > 0,
});
const vueSouffle = (e: EtatSouffle) => ({
  vert: e.vert,
  reussites: e.reussites,
  erreurs: e.erreurs,
  dernier: e.dernier,
  dedans: e.lance && dansLeVert(e),
});

export function AventureVolcan({
  graine,
  sauvage,
  niveau,
  champignons,
  onMoment,
  onChampignon,
  onGagne,
  onFermer,
  mouvementReduit = false,
}: PropsAventureMonde): JSX.Element {
  const max = MONDES.volcan.confiance;
  const tirage = useRef(0);
  const suivante = useCallback(() => (graine + ++tirage.current * 7919) | 0, [graine]);
  const [tableau, setTableau] = useState<'pierres' | 'souffle'>('pierres');
  const [numero, setNumero] = useState(0);
  const [confiance, setConfiance] = useState(sauvage.confiance);
  const [gagne, setGagne] = useState(false);
  const { carton, montrer, passer } = useCarton();

  const [depart] = useState(() => ({
    pierres: demarrerPierres(graine, niveau),
    souffle: demarrerSouffle(graine, niveau),
  }));
  const pierres = useRef<EtatPierres>(depart.pierres);
  const [vueP, setVueP] = useState(() => vuePierres(depart.pierres));
  const souffle = useRef<EtatSouffle>(depart.souffle);
  const [vueS, setVueS] = useState(() => vueSouffle(depart.souffle));
  /** Le bouton est tenu. */
  const tenu = useRef(false);
  /** Le doigt posé sur « Souffler » (les autres doigts ne l'arrêtent pas). */
  const doigt = useRef<number | null>(null);
  const flamme = useRef<HTMLDivElement>(null);

  const fini = useRef(onGagne);
  useEffect(() => {
    fini.current = onGagne;
  }, [onGagne]);
  useEffect(() => {
    if (!gagne) return;
    const id = window.setTimeout(() => fini.current(), DUREE_FETE);
    return () => window.clearTimeout(id);
  }, [gagne]);

  // Le doigt levé n'importe où (ou la fenêtre quittée) arrête de souffler.
  useEffect(() => {
    const lacher = (ev: Event) => {
      if (ev instanceof PointerEvent && ev.pointerId !== doigt.current) return;
      tenu.current = false;
    };
    const noms = ['pointerup', 'pointercancel', 'blur'] as const;
    noms.forEach((n) => window.addEventListener(n, lacher));
    return () => noms.forEach((n) => window.removeEventListener(n, lacher));
  }, []);

  const versSouffle = () => {
    souffle.current = demarrerSouffle(suivante(), niveau);
    setVueS(vueSouffle(souffle.current));
    tenu.current = false;
    setTableau('souffle');
  };
  const versPierres = () => {
    pierres.current = demarrerPierres(suivante(), niveau, true);
    setVueP(vuePierres(pierres.current));
    setNumero((n) => n + 1);
    setTableau('pierres');
  };

  const compter = (nouvelle: number | null) => {
    if (nouvelle === null) return;
    setConfiance(nouvelle);
    if (nouvelle >= max) setGagne(true);
  };

  const pasPierres = (dt: number) => {
    const avant = pierres.current;
    if (avant.fin) return;
    const e = avancerPierres(avant, dt);
    pierres.current = e;
    if (e.fin) versSouffle();
    else if (e.rang !== avant.rang || !e.vers !== !avant.vers || e.plouf > 0 !== avant.plouf > 0)
      setVueP(vuePierres(e));
  };
  const sauter = (col: number) => {
    const e = sauterVers(pierres.current, col);
    if (e === pierres.current) return;
    pierres.current = e;
    setVueP(vuePierres(e));
  };

  const pasSouffle = (dt: number) => {
    if (carton || gagne) return;
    const avant = souffle.current;
    const e = avancerSouffle(avant, dt, tenu.current);
    souffle.current = e;
    flamme.current?.style.setProperty('--h', `${e.h}`);
    flamme.current?.style.setProperty('--tenu', `${Math.min(1, e.tenu / e.tenir)}`);
    if (e.reussites > avant.reussites) compter(onMoment());
    if (e.erreurs > avant.erreurs && soufflePerdu(e)) {
      montrer({ texte: TV.souffle.fuite, suite: versPierres });
    }
    if (
      e.reussites !== avant.reussites ||
      e.erreurs !== avant.erreurs ||
      e.dernier !== avant.dernier ||
      (e.lance && dansLeVert(e)) !== (avant.lance && dansLeVert(avant))
    )
      setVueS(vueSouffle(e));
  };
  const donnerChampignon = () => {
    if (!carton && !gagne && champignons > 0) compter(onChampignon());
  };

  let consigne: string;
  let aide: string | null = null;
  if (tableau === 'pierres') {
    if (vueP.plouf) consigne = TV.pierres.plouf;
    else if (vueP.derniere) consigne = TV.pierres.presque;
    else {
      consigne = TV.pierres.consigne;
      aide = vueP.plongeuses ? TV.pierres.aidePlongeuse : TV.pierres.aide;
    }
  } else if (gagne) consigne = TV.souffle.gagne;
  else if (vueS.dernier) consigne = TV.souffle[vueS.dernier];
  else if (vueS.dedans) consigne = TV.souffle.tiens;
  else {
    consigne = TV.souffle.consigne;
    aide = TV.souffle.aide;
  }
  const essais = Math.max(0, SOUFFLE.erreurs - vueS.erreurs);
  const surPierres = tableau === 'pierres';

  return (
    <EcranJeu
      nom={TV.nom}
      classe="volcan"
      tableau={tableau}
      voile={`${tableau}-${numero}`}
      consigne={consigne}
      aide={aide}
      jauge={
        surPierres
          ? null
          : { nom: TEXTES_VOLCAN.libelles.confiance, valeur: confiance, max, emoji: '🔥' }
      }
      clavier={
        surPierres
          ? vueP.derniere
            ? vueP.cibles.map((c) => ({
                cle: 'rive',
                nom: TV.pierres.rive,
                faire: () => sauter(c),
              }))
            : vueP.cibles.map((c) => ({
                cle: `${c}`,
                nom: TV.pierres.noms[c]!,
                faire: () => sauter(c),
              }))
          : []
      }
      carton={carton}
      onCarton={passer}
      fete={gagne ? '🔥' : null}
      onQuitter={onFermer}
      quitter={TV.quitter}
      scene={
        surPierres ? (
          <PierresScene
            key={numero}
            etat={pierres}
            pas={pasPierres}
            sauvage={sauvage.id}
            onSauter={sauter}
            mouvementReduit={mouvementReduit}
          />
        ) : (
          <SouffleScene
            etat={souffle}
            pas={pasSouffle}
            souffle={tenu}
            sauvage={sauvage.id}
            gagne={gagne}
            mouvementReduit={mouvementReduit}
          />
        )
      }
    >
      {!surPierres && !gagne && (
        <>
          <div
            ref={flamme}
            className={`volcan-thermo${vueS.dedans ? ' dedans' : ''}`}
            role="img"
            aria-label={TV.souffle.jauge}
          >
            <span className="volcan-tube">
              <span
                className="volcan-vert"
                style={{
                  bottom: `${(vueS.vert.milieu - vueS.vert.hauteur / 2) * 100}%`,
                  height: `${vueS.vert.hauteur * 100}%`,
                }}
              >
                <span />
              </span>
              <span className="volcan-flamme">
                <Illustration emoji="🔥" />
              </span>
            </span>
          </div>
          <div className="aventure-bas">
            <div
              className="aventure-essais"
              role="img"
              aria-label={TV.souffle.essais.replace('{n}', `${essais}`)}
            >
              {Array.from({ length: SOUFFLE.erreurs }, (_, i) => (
                <span key={i} className={i < essais ? undefined : 'perdu'} />
              ))}
            </div>
            <div className="aventure-boutons">
              {champignons > 0 && (
                <button type="button" className="aventure-rond petit" onClick={donnerChampignon}>
                  <span className="aventure-disque">
                    <Illustration emoji="🍄" />
                  </span>
                  {TV.souffle.champignon}
                </button>
              )}
              <button
                type="button"
                className="aventure-rond"
                onPointerDown={(ev) => {
                  doigt.current = ev.pointerId;
                  tenu.current = true;
                }}
                onContextMenu={(ev) => ev.preventDefault()}
                onKeyDown={(ev) => {
                  if (ev.key !== ' ' && ev.key !== 'Enter') return;
                  ev.preventDefault();
                  tenu.current = true;
                }}
                onClick={(ev) => {
                  // Lecteur d'écran : un appui commence le souffle, le suivant l'arrête.
                  if (ev.detail === 0) tenu.current = !tenu.current;
                }}
                onKeyUp={() => {
                  tenu.current = false;
                }}
                autoFocus
              >
                <span className="aventure-disque">
                  <Illustration emoji="💨" />
                </span>
                {TV.souffle.souffler}
              </button>
              {champignons > 0 && <span className="aventure-rond petit" aria-hidden="true" />}
            </div>
          </div>
        </>
      )}
    </EcranJeu>
  );
}
