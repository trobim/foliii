/**
 * L'aventure de la Baie des Comètes : on a touché une Comète, elle a sauté sur sa lune. Popcorn la
 * rejoint de planète en planète, puis relie ses constellations pour gagner sa confiance. Règles
 * dans logique.ts ; la confiance est comptée par game-core (`onMoment`).
 */
import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import {
  CONSTELLATION,
  MONDES,
  PLANETES,
  TEXTES_ESPACE,
  TEXTES_JEUX_ESPACE as TJ,
} from '@foliii/content';
import { Illustration } from '../../ui/Illustrations';
import { DUREE_FETE, EcranJeu, useCarton, type ChoixClavier } from '../EcranJeu';
import type { PropsAventureMonde } from '../mondes';
import { ConstellationScene } from './ConstellationScene';
import {
  avancerConstellation,
  avancerPlanetes,
  boucle,
  constellationPerdue,
  demarrerConstellation,
  demarrerPlanetes,
  lancer,
  relier,
  tirBon,
  viser,
  type EtatConstellation,
  type EtatPlanetes,
  type Tir,
} from './logique';
import { PlanetesScene } from './PlanetesScene';
import './espace.css';

const TP = TJ.planetes;
const TC = TJ.constellation;

/** Ce que l'écran montre : redessiné seulement quand `cle` change. */
const vuePlanetes = (e: EtatPlanetes) => {
  const n = {
    ciel: e.ciel,
    vole: e.vol !== null,
    dernier: e.pause > 0 ? e.dernier : null,
    reste: e.aRejoindre - e.arrivees,
  };
  return { ...n, cle: JSON.stringify(n) };
};
const vueConstellation = (e: EtatConstellation) => {
  const n = {
    dessin: e.dessin,
    phase: e.phase,
    dernier: e.dernier,
    erreurs: e.erreurs,
    reliees: e.trait.length,
  };
  return { ...n, cle: JSON.stringify(n) };
};

export function AventureEspace({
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
  const max = MONDES.espace.confiance;
  const tirage = useRef(0);
  const suivante = useCallback(() => (graine + ++tirage.current * 104_729) | 0, [graine]);
  const [tableau, setTableau] = useState<'planetes' | 'constellation'>('planetes');
  const [numero, setNumero] = useState(0);
  const [confiance, setConfiance] = useState(sauvage.confiance);
  const [gagne, setGagne] = useState(false);
  const { carton, montrer, passer } = useCarton();

  const [depart] = useState(() => ({
    planetes: demarrerPlanetes(graine, niveau),
    constellation: demarrerConstellation(graine, niveau),
  }));
  const planetes = useRef<EtatPlanetes>(depart.planetes);
  const [vueP, setVueP] = useState(() => vuePlanetes(depart.planetes));
  const constellation = useRef<EtatConstellation>(depart.constellation);
  const [vueC, setVueC] = useState(() => vueConstellation(depart.constellation));
  /** Le tir réglé au clavier arrive sur la lune : son bouton le dit. */
  const [bonTir, setBonTir] = useState(false);
  /** Les noms et l'ordre du dessin montré (pour le texte et le clavier). */
  const [dessin, setDessin] = useState(depart.constellation);

  const fini = useRef(onGagne);
  useEffect(() => {
    fini.current = onGagne;
  }, [onGagne]);
  useEffect(() => {
    if (!gagne) return;
    const id = window.setTimeout(() => fini.current(), DUREE_FETE);
    return () => window.clearTimeout(id);
  }, [gagne]);

  const poserPlanetes = (e: EtatPlanetes) => {
    planetes.current = e;
    const n = vuePlanetes(e);
    if (n.cle !== vueP.cle) setVueP(n);
  };
  const poserConstellation = (e: EtatConstellation) => {
    if (e.etoiles !== constellation.current.etoiles) setDessin(e);
    constellation.current = e;
    const n = vueConstellation(e);
    if (n.cle !== vueC.cle) setVueC(n);
  };
  const versConstellation = () => {
    poserConstellation(demarrerConstellation(suivante(), niveau));
    setNumero((n) => n + 1);
    setTableau('constellation');
  };
  const versPlanetes = () => {
    poserPlanetes(demarrerPlanetes(suivante(), niveau, true));
    setNumero((n) => n + 1);
    setTableau('planetes');
  };
  const compter = (nouvelle: number | null) => {
    if (nouvelle === null) return;
    setConfiance(nouvelle);
    if (nouvelle >= max) setGagne(true);
  };

  const pasPlanetes = (dt: number) => {
    if (planetes.current.fin) return;
    const e = avancerPlanetes(planetes.current, dt);
    poserPlanetes(e);
    if (e.fin) versConstellation();
  };
  const pasConstellation = (dt: number) => {
    if (carton || gagne) return;
    const avant = constellation.current;
    const e = avancerConstellation(avant, dt);
    poserConstellation(e);
    // La troisième erreur se voit en entier, puis la Comète file.
    if (constellationPerdue(e) && avant.phase === 'pause' && e.phase !== 'pause') {
      montrer({ texte: TC.fuite, suite: versPlanetes });
    }
  };
  const relierEtoile = (k: number) => {
    if (carton || gagne) return;
    const avant = constellation.current;
    const e = relier(avant, k);
    poserConstellation(e);
    if (e.reussites > avant.reussites) compter(onMoment());
  };
  const donnerChampignon = () => {
    if (!carton && !gagne && champignons > 0) compter(onChampignon());
  };
  const reglerTir = (dAngle: number, dForce: number) => {
    const { angle, force } = planetes.current.tir;
    const tir: Tir = {
      angle: angle + dAngle * PLANETES.pasAngle,
      force: force + dForce * PLANETES.pasForce,
    };
    const e = viser(planetes.current, tir);
    // En plein vol, rien ne se règle.
    if (e === planetes.current) return;
    poserPlanetes(e);
    setBonTir(tirBon(e));
  };

  const lancerPopcorn = () => {
    poserPlanetes(lancer(planetes.current));
    setBonTir(false);
  };

  const surPlanetes = tableau === 'planetes';
  let consigne: string;
  let aide: string | null = null;
  if (surPlanetes) {
    if (vueP.vole) consigne = TP.vol;
    else if (vueP.dernier === 'arrivee') consigne = vueP.reste > 0 ? TP.arrivee : TP.suivre;
    else if (vueP.dernier) consigne = TP[vueP.dernier];
    else {
      consigne = TP.consigne;
      aide = TP.aide;
    }
  } else if (gagne) consigne = TC.gagne;
  else if (vueC.phase === 'montre') consigne = TC.regarde;
  else if (vueC.phase === 'pause') {
    consigne = vueC.dernier === 'reussi' ? TC.reussi.replace('{nom}', dessin.nom) : TC.erreur;
  } else {
    consigne = TC.consigne;
    aide = TC.aide;
  }
  const essais = Math.max(0, CONSTELLATION.erreurs - vueC.erreurs);

  const clavier: ChoixClavier[] = surPlanetes
    ? [
        { cle: 'gauche', nom: TP.gauche, faire: () => reglerTir(-1, 0) },
        { cle: 'droite', nom: TP.droite, faire: () => reglerTir(1, 0) },
        { cle: 'fort', nom: TP.fort, faire: () => reglerTir(0, 1) },
        { cle: 'doux', nom: TP.doux, faire: () => reglerTir(0, -1) },
        { cle: 'lancer', nom: bonTir ? TP.lancerBon : TP.lancer, faire: lancerPopcorn },
      ]
    : dessin.etoiles.map((_, k) => ({
        cle: `${vueC.dessin}-${k}`,
        nom: TC.etoile.replace('{n}', `${k + 1}`),
        faire: () => relierEtoile(k),
      }));

  return (
    <EcranJeu
      nom={TJ.nom}
      classe="espace"
      tableau={tableau}
      voile={`${tableau}-${numero}-${surPlanetes ? vueP.ciel : 0}`}
      consigne={consigne}
      aide={aide}
      jauge={
        surPlanetes
          ? null
          : { nom: TEXTES_ESPACE.libelles.confiance, valeur: confiance, max, emoji: '⭐' }
      }
      clavier={clavier}
      carton={carton}
      onCarton={passer}
      fete={gagne ? '⭐' : null}
      onQuitter={onFermer}
      quitter={TJ.quitter}
      scene={
        surPlanetes ? (
          <PlanetesScene
            key={`${numero}-${vueP.ciel}`}
            etat={planetes}
            pas={pasPlanetes}
            sauvage={sauvage.id}
            onViser={(tir) => poserPlanetes(viser(planetes.current, tir))}
            onLancer={lancerPopcorn}
            mouvementReduit={mouvementReduit}
          />
        ) : (
          <ConstellationScene
            key={`${numero}-${vueC.dessin}`}
            etat={constellation}
            pas={pasConstellation}
            sauvage={sauvage.id}
            gagne={gagne}
            onRelier={relierEtoile}
            mouvementReduit={mouvementReduit}
          />
        )
      }
    >
      {/* Pour les lecteurs d'écran : le tir est bon, ou l'ordre du dessin pendant qu'il brille. */}
      <p className="espace-ordre" role="status">
        {surPlanetes
          ? bonTir && TP.lancerBon
          : vueC.phase === 'montre' &&
            TC.ordre.replace(
              '{liste}',
              boucle(dessin)
                .map((k) => k + 1)
                .join(', '),
            )}
      </p>
      {!surPlanetes && !gagne && (
        <div className="aventure-bas">
          <div
            className="aventure-essais"
            role="img"
            aria-label={TC.essais.replace('{n}', `${essais}`)}
          >
            {Array.from({ length: CONSTELLATION.erreurs }, (_, i) => (
              <span key={i} className={i < essais ? undefined : 'perdu'} />
            ))}
          </div>
          {champignons > 0 && (
            <div className="aventure-boutons">
              <button type="button" className="aventure-rond petit" onClick={donnerChampignon}>
                <span className="aventure-disque">
                  <Illustration emoji="🍄" />
                </span>
                {TC.champignon}
              </button>
            </div>
          )}
        </div>
      )}
    </EcranJeu>
  );
}
