/**
 * L'aventure du Mont Givre : on a touché un Givre, il a filé dans la forêt. Popcorn suit ses
 * traces, s'approche de sapin en sapin, puis lui offre à manger au bon moment. Écran plein, sa
 * propre scène 3D (AventureScene.tsx), règles dans `logique.ts`, chiffres et textes dans
 * AVENTURE_NEIGE et TEXTES_AVENTURE (@foliii/content).
 *
 * La confiance est comptée par game-core : ce module appelle `onFlocon` à chaque réussite. Rater
 * ne coûte que du temps : le Givre file, il refait une seule piste, ses flocons restent.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  AVENTURE_NEIGE,
  TEXTES_AVENTURE as TA,
  TEXTES_NEIGE,
  type GenrePiste,
  type HumeurGivreId,
} from '@foliii/content';
import { Illustration } from '../../ui/Illustrations';
import { AventureScene, type Marche, type Tableau } from './AventureScene';
import {
  GIVRE,
  avancerApproche,
  avancerMoment,
  ciblesPossibles,
  courirVers,
  demarrerApproche,
  demarrerMoment,
  momentPerdu,
  nombreEmbranchements,
  offrir,
  tirerPistes,
  voieLibre,
  type EtatApproche,
  type EtatMoment,
} from './logique';
import { COUPURE } from './traces';
import './aventure.css';

export interface PropsAventure {
  graine: number;
  /** Le Givre touché : son id (sa robe), son caractère, sa jauge. */
  givre: { id: string; humeur: HumeurGivreId; confiance: number; flocons: number };
  /** `niveauAventure(givreAdoptes)` : chaque Givre adopté rend le suivant plus difficile. */
  niveau: number;
  /** Champignons exotiques en stock (l'aide qui vaut plusieurs flocons). */
  champignons: number;
  /** Un flocon gagné : rend la nouvelle confiance, selon game-core (`null` : refusé). */
  onFlocon: () => number | null;
  /** Un champignon exotique offert : rend la nouvelle confiance. */
  onChampignon: () => number | null;
  /** Jauge pleine, la petite fête est finie. */
  onGagne: () => void;
  onFermer: () => void;
  mouvementReduit?: boolean | undefined;
}

/** Le carton au milieu de l'écran : une surprise (fausse piste, repéré…) avant de repartir. */
interface Carton {
  texte: string;
  suite: () => void;
}

/** Durée de la petite fête quand la jauge est pleine (ms). */
const DUREE_FETE = 1700;

export function Aventure({
  graine,
  givre,
  niveau,
  champignons,
  onFlocon,
  onChampignon,
  onGagne,
  onFermer,
  mouvementReduit = false,
}: PropsAventure): JSX.Element {
  /** Chaque tirage (piste, clairière, cercle) a sa graine. */
  const tirage = useRef(0);
  const suivante = useCallback(() => (graine + ++tirage.current * 7919) | 0, [graine]);

  const [tableau, setTableau] = useState<Tableau>('pistes');
  const [croisement, setCroisement] = useState<{
    graine: number;
    pistes: GenrePiste[];
    /** Embranchements restants, celui-ci compris, et si ce n'est plus le premier. */
    reste: number;
    suite: boolean;
  }>(() => ({
    graine,
    pistes: tirerPistes(graine, niveau),
    reste: nombreEmbranchements(niveau),
    suite: false,
  }));
  const [choisie, setChoisie] = useState<number | null>(null);
  const [carton, setCarton] = useState<Carton | null>(null);
  const [confiance, setConfiance] = useState(givre.confiance);
  const [gagne, setGagne] = useState(false);
  const [numero, setNumero] = useState(0);
  const marche = useRef<Marche | null>(null);
  const approche = useRef<EtatApproche>(demarrerApproche(graine, niveau, givre.humeur));
  /** Ce que l'écran montre du bon moment (la boule, elle, bouge dans la scène). */
  const [vueMoment, setVueMoment] = useState<EtatMoment>(() =>
    demarrerMoment(graine, niveau, givre.humeur),
  );
  const moment = useRef<EtatMoment>(vueMoment);
  /** Où est Popcorn dans l'approche (boutons du clavier et consigne). */
  const [cibles, setCibles] = useState<number[]>([]);

  const nouvellesPistes = useCallback(
    (reste: number, suite: boolean) => {
      const g = suivante();
      marche.current = null;
      setChoisie(null);
      setCroisement({ graine: g, pistes: tirerPistes(g, niveau), reste, suite });
      setTableau('pistes');
    },
    [niveau, suivante],
  );

  const versApproche = useCallback(() => {
    approche.current = demarrerApproche(suivante(), niveau, givre.humeur);
    marche.current = null;
    setCibles(ciblesPossibles(approche.current));
    setNumero((n) => n + 1);
    setTableau('approche');
  }, [givre.humeur, niveau, suivante]);

  const versMoment = useCallback(() => {
    moment.current = demarrerMoment(suivante(), niveau, givre.humeur);
    setVueMoment(moment.current);
    setTableau('moment');
  }, [givre.humeur, niveau, suivante]);

  /** Le Givre a filé : une seule piste à retrouver. */
  const refaire = useCallback(
    () => nouvellesPistes(nombreEmbranchements(niveau, true), false),
    [niveau, nouvellesPistes],
  );

  const choisir = (k: number) => {
    if (tableau !== 'pistes' || choisie !== null || carton) return;
    setChoisie(k);
    marche.current = { piste: k, t: 0 };
  };

  /** Popcorn est au bout de la piste choisie. */
  const boutDePiste = (k: number) => {
    const genre = croisement.pistes[k]!;
    if (genre === 'fraiche') {
      if (croisement.reste > 1) nouvellesPistes(croisement.reste - 1, true);
      else versApproche();
      return;
    }
    setCarton({
      texte: TA.pistes.fausses[genre],
      suite: () => nouvellesPistes(croisement.reste, croisement.suite),
    });
  };

  const courir = (cible: number) => {
    if (tableau !== 'approche' || carton) return;
    approche.current = courirVers(approche.current, cible);
    if (approche.current.vers !== null) setCibles([]);
  };

  /** Une image de jeu : la marche, l'approche ou la boule avancent. */
  const pas = (dt: number) => {
    if (carton || gagne) return;
    if (tableau === 'pistes') {
      const m = marche.current;
      if (!m) return;
      const but = croisement.pistes[m.piste] === 'coupee' ? COUPURE - 0.08 : 0.92;
      m.t = Math.min(but, m.t + Math.min(dt, 0.1) / AVENTURE_NEIGE.pistes.marche);
      if (m.t >= but) {
        const k = m.piste;
        // La marche est finie : `boutDePiste` n'est appelé qu'une fois.
        if (!finMarche.current) {
          finMarche.current = true;
          boutDePiste(k);
        }
      } else finMarche.current = false;
      return;
    }
    if (tableau === 'approche') {
      const avant = approche.current;
      const e = avancerApproche(avant, dt);
      approche.current = e;
      if (e.fin && !avant.fin) {
        if (e.fin === 'arrive') versMoment();
        else setCarton({ texte: TA.approche.repere, suite: refaire });
      } else if (avant.vers !== null && e.vers === null) setCibles(ciblesPossibles(e));
      // Le bouton sans danger à cet instant, pour le parcours de bout en bout (e2e).
      if (clavier.current)
        clavier.current.dataset.libre = `${ciblesPossibles(e).indexOf(voieLibre(e) ?? NaN)}`;
      return;
    }
    moment.current = avancerMoment(moment.current, dt);
  };
  const finMarche = useRef(false);

  const finFete = useRef(onGagne);
  useEffect(() => {
    finFete.current = onGagne;
  }, [onGagne]);

  // Un carton disparaît tout seul ; le toucher le passe plus vite.
  const passer = useCallback(() => {
    if (!carton) return;
    setCarton(null);
    carton.suite();
  }, [carton]);
  useEffect(() => {
    if (!carton) return;
    const id = window.setTimeout(passer, AVENTURE_NEIGE.carton * 1000);
    return () => window.clearTimeout(id);
  }, [carton, passer]);

  useEffect(() => {
    if (!gagne) return;
    // Par la ref : un nouveau rendu de la ferme ne relance pas la fête.
    const id = window.setTimeout(() => finFete.current(), DUREE_FETE);
    return () => window.clearTimeout(id);
  }, [gagne]);

  // Clavier : le premier choix prend le focus à chaque étape (la barre ne se montre qu'au clavier).
  const clavier = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = clavier.current;
    if (!c || document.activeElement?.classList.contains('aventure-quitter')) return;
    (c.querySelector<HTMLElement>('button:enabled') ?? c).focus({ preventScroll: true });
  }, [tableau, cibles, croisement, choisie]);

  const compter = (nouvelle: number | null) => {
    if (nouvelle === null) return;
    setConfiance(nouvelle);
    if (nouvelle >= givre.flocons) setGagne(true);
  };

  const donner = () => {
    if (tableau !== 'moment' || carton || gagne) return;
    const avant = moment.current;
    const e = offrir(avant);
    if (e === avant) return;
    moment.current = e;
    setVueMoment(e);
    if (e.reussites > avant.reussites) compter(onFlocon());
    else if (momentPerdu(e)) setCarton({ texte: TA.moment.fuite, suite: refaire });
  };
  const donnerChampignon = () => {
    if (tableau !== 'moment' || carton || gagne || champignons <= 0) return;
    compter(onChampignon());
  };

  useEffect(() => {
    const touche = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      if (!gagne) onFermer();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [gagne, onFermer]);

  const retour = croisement.pistes.includes('retour');
  let consigne: string;
  let aide: string | null = null;
  if (tableau === 'pistes') {
    consigne = croisement.suite ? TA.pistes.encore : TA.pistes.question;
    aide = retour ? TA.pistes.aideRetour : TA.pistes.aide;
  } else if (tableau === 'approche') {
    consigne = cibles.includes(GIVRE) ? TA.approche.presque : TA.approche.consigne;
  } else if (gagne) consigne = TA.moment.gagne;
  else if (vueMoment.dernier === 'reussi') consigne = TA.moment.reussi;
  else if (vueMoment.dernier === 'rate') consigne = TA.moment.rate;
  else consigne = TA.moment.consigne;
  const essais = Math.max(0, AVENTURE_NEIGE.moment.erreurs - vueMoment.erreurs);

  return (
    <div
      className={`aventure tableau-${tableau}`}
      role="dialog"
      aria-label={TA.nom}
      data-tableau={tableau}
    >
      <Canvas
        className="aventure-scene"
        shadows="percentage"
        gl={{ antialias: false }}
        camera={{ fov: 20, near: 1, far: 400, position: [0, 30, 30] }}
      >
        <AventureScene
          tableau={tableau}
          pas={pas}
          niveau={niveau}
          givre={givre.id}
          grainePistes={croisement.graine}
          pistes={croisement.pistes}
          marche={marche}
          choisie={choisie}
          approche={approche}
          numero={numero}
          moment={moment}
          vert={vueMoment.vert}
          gagne={gagne}
          onPiste={choisir}
          onCible={courir}
          mouvementReduit={mouvementReduit}
        />
      </Canvas>
      {/* Un voile de neige à chaque changement d'endroit. */}
      <div
        key={`${tableau}-${croisement.graine}-${numero}`}
        className="aventure-voile"
        aria-hidden="true"
      />

      <div className="aventure-haut">
        <p className="aventure-consigne" role="status">
          <strong>{consigne}</strong>
          {aide && <span>{aide}</span>}
        </p>
        <div
          className="aventure-flocons"
          role="meter"
          aria-label={TEXTES_NEIGE.libelles.confianceGivre}
          aria-valuemin={0}
          aria-valuemax={givre.flocons}
          aria-valuenow={confiance}
          hidden={tableau !== 'moment'}
        >
          {Array.from({ length: givre.flocons }, (_, i) => (
            <span key={i} className={i < confiance ? 'plein' : undefined}>
              <Illustration emoji="❄️" />
            </span>
          ))}
        </div>
      </div>
      <button type="button" className="aventure-quitter" onClick={onFermer} disabled={gagne}>
        {TA.quitter}
      </button>

      {/* Pour le clavier et les lecteurs d'écran : à l'œil, on touche la scène. */}
      {tableau === 'pistes' && (
        <div
          ref={clavier}
          className="aventure-clavier"
          tabIndex={-1}
          data-libre={croisement.pistes.indexOf('fraiche')}
        >
          {TA.pistes.noms.map((nom, k) => (
            <button key={nom} type="button" onClick={() => choisir(k)} disabled={choisie !== null}>
              {nom}
            </button>
          ))}
        </div>
      )}
      {tableau === 'approche' && (
        <div ref={clavier} className="aventure-clavier" tabIndex={-1}>
          {cibles.map((c) => (
            <button key={c} type="button" onClick={() => courir(c)}>
              {c === GIVRE ? TA.approche.givre : TA.approche.cachette.replace('{n}', `${c}`)}
            </button>
          ))}
        </div>
      )}

      {tableau === 'moment' && !gagne && (
        <div className="aventure-bas">
          <div
            className="aventure-essais"
            role="img"
            aria-label={TA.moment.essais.replace('{n}', `${essais}`)}
          >
            {Array.from({ length: AVENTURE_NEIGE.moment.erreurs }, (_, i) => (
              <span key={i} className={i < essais ? undefined : 'perdu'} />
            ))}
          </div>
          <div className="aventure-boutons">
            {champignons > 0 && (
              <button type="button" className="aventure-rond petit" onClick={donnerChampignon}>
                <span className="aventure-disque">
                  <Illustration emoji="🍄" />
                </span>
                {TA.moment.champignon}
              </button>
            )}
            {/* Le geste part au toucher (le moment compte) ; au clavier, à l'appui. */}
            <button
              type="button"
              className="aventure-rond"
              onPointerDown={donner}
              onClick={(ev) => {
                if (ev.detail === 0) donner();
              }}
              autoFocus
            >
              <span className="aventure-disque">
                <Illustration emoji="🥬" />
              </span>
              {TA.moment.offrir}
            </button>
            {champignons > 0 && <span className="aventure-rond petit" aria-hidden="true" />}
          </div>
        </div>
      )}

      {gagne && (
        <div className="aventure-fete" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} style={{ '--tour': `${i * 30}deg` } as CSSProperties}>
              <Illustration emoji="❄️" />
            </span>
          ))}
        </div>
      )}

      {carton && (
        <button type="button" className="aventure-carton" onClick={passer} role="alert">
          {carton.texte}
        </button>
      )}
    </div>
  );
}
