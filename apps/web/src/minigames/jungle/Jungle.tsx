/**
 * L'aventure du Val Liane : on a touché une Liane, elle s'est cachée dans les feuilles. Chocolat la
 * cherche, puis la suit de liane en liane pour gagner sa confiance. Règles dans logique.ts ; la
 * confiance est comptée par game-core (`onMoment`).
 */
import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import {
  CACHETTES,
  LIANES,
  MONDES,
  TEXTES_JEUX_JUNGLE as TJ,
  TEXTES_JUNGLE,
} from '@foliii/content';
import { Illustration } from '../../ui/Illustrations';
import { DUREE_FETE, EcranJeu, useCarton } from '../EcranJeu';
import type { PropsAventureMonde } from '../mondes';
import { CachettesScene } from './CachettesScene';
import { LianesScene } from './LianesScene';
import {
  NB_CACHETTES,
  avancerCachettes,
  avancerLianes,
  chercher,
  demarrerCachettes,
  demarrerLianes,
  lacher,
  lianesPerdues,
  visibleDans,
  type EtatCachettes,
  type EtatLianes,
} from './logique';
import './jungle.css';

const TC = TJ.cachettes;
const TL = TJ.lianes;

/** Ce que l'écran montre : redessiné seulement quand `cle` change. */
const vueCachettes = (e: EtatCachettes) => {
  const signes = Array.from({ length: NB_CACHETTES }, (_, k) => visibleDans(e, k)?.genre ?? null);
  const n = {
    signes,
    dernier: e.pause > 0 ? (e.dernier?.quoi ?? null) : null,
    reste: e.aTrouver - e.trouvees,
  };
  return { ...n, cle: JSON.stringify(n) };
};
const vueLianes = (e: EtatLianes) => {
  const n = {
    parcours: e.parcours,
    derniere: e.liane === e.attaches.length - 1,
    dernier: e.dernier,
    erreurs: e.erreurs,
  };
  return { ...n, cle: JSON.stringify(n) };
};

export function AventureJungle({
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
  const max = MONDES.jungle.confiance;
  const tirage = useRef(0);
  const suivante = useCallback(() => (graine + ++tirage.current * 104_729) | 0, [graine]);
  const [tableau, setTableau] = useState<'cachettes' | 'lianes'>('cachettes');
  const [numero, setNumero] = useState(0);
  const [confiance, setConfiance] = useState(sauvage.confiance);
  const [gagne, setGagne] = useState(false);
  const { carton, montrer, passer } = useCarton();

  const [depart] = useState(() => ({
    cachettes: demarrerCachettes(graine, niveau),
    lianes: demarrerLianes(graine, niveau),
  }));
  const cachettes = useRef<EtatCachettes>(depart.cachettes);
  const [vueC, setVueC] = useState(() => vueCachettes(depart.cachettes));
  const lianes = useRef<EtatLianes>(depart.lianes);
  const [vueL, setVueL] = useState(() => vueLianes(depart.lianes));

  const fini = useRef(onGagne);
  useEffect(() => {
    fini.current = onGagne;
  }, [onGagne]);
  useEffect(() => {
    if (!gagne) return;
    const id = window.setTimeout(() => fini.current(), DUREE_FETE);
    return () => window.clearTimeout(id);
  }, [gagne]);

  const poserCachettes = (e: EtatCachettes) => {
    cachettes.current = e;
    const n = vueCachettes(e);
    if (n.cle !== vueC.cle) setVueC(n);
  };
  const poserLianes = (e: EtatLianes) => {
    lianes.current = e;
    const n = vueLianes(e);
    if (n.cle !== vueL.cle) setVueL(n);
  };
  const versLianes = () => {
    poserLianes(demarrerLianes(suivante(), niveau));
    setNumero((n) => n + 1);
    setTableau('lianes');
  };
  const versCachettes = () => {
    poserCachettes(demarrerCachettes(suivante(), niveau, true));
    setNumero((n) => n + 1);
    setTableau('cachettes');
  };
  const compter = (nouvelle: number | null) => {
    if (nouvelle === null) return;
    setConfiance(nouvelle);
    if (nouvelle >= max) setGagne(true);
  };

  const pasCachettes = (dt: number) => {
    if (cachettes.current.fin) return;
    const e = avancerCachettes(cachettes.current, dt);
    poserCachettes(e);
    if (e.fin) versLianes();
  };
  const pasLianes = (dt: number) => {
    if (carton || gagne) return;
    const avant = lianes.current;
    const e = avancerLianes(avant, dt);
    poserLianes(e);
    if (e.reussites > avant.reussites) compter(onMoment());
    // Le dernier plouf se voit en entier, puis la Liane file.
    if (lianesPerdues(e) && avant.plouf > 0 && e.plouf <= 0) {
      montrer({ texte: TL.fuite, suite: versCachettes });
    }
  };
  const sauter = () => {
    if (!carton && !gagne) poserLianes(lacher(lianes.current));
  };
  const donnerChampignon = () => {
    if (!carton && !gagne && champignons > 0) compter(onChampignon());
  };

  const surCachettes = tableau === 'cachettes';
  let consigne: string;
  let aide: string | null = null;
  if (surCachettes) {
    if (vueC.dernier === 'trouvee') consigne = vueC.reste > 0 ? TC.trouvee : TC.suivre;
    else if (vueC.dernier) consigne = TC[vueC.dernier];
    else {
      consigne = TC.consigne;
      aide = TC.aide;
    }
  } else if (gagne) consigne = TL.gagne;
  else if (vueL.dernier === 'plouf' || vueL.dernier === 'reussi') consigne = TL[vueL.dernier];
  else if (vueL.derniere) consigne = TL.derniere;
  else if (vueL.dernier === 'attrapee') consigne = TL.attrapee;
  else {
    consigne = TL.consigne;
    aide = TL.aide;
  }
  const essais = Math.max(0, LIANES.erreurs - vueL.erreurs);

  return (
    <EcranJeu
      nom={TJ.nom}
      classe="jungle"
      tableau={tableau}
      voile={`${tableau}-${numero}-${surCachettes ? 0 : vueL.parcours}`}
      consigne={consigne}
      aide={aide}
      jauge={
        surCachettes
          ? null
          : { nom: TEXTES_JUNGLE.libelles.confiance, valeur: confiance, max, emoji: '🍃' }
      }
      clavier={
        surCachettes
          ? vueC.signes.map((s, k) => {
              const place = TC.place
                .replace('{r}', `${Math.floor(k / CACHETTES.colonnes) + 1}`)
                .replace('{c}', `${(k % CACHETTES.colonnes) + 1}`);
              return {
                cle: `${k}`,
                nom: s ? `${place} : ${TC.signes[s]}` : place,
                faire: () => poserCachettes(chercher(cachettes.current, k)),
              };
            })
          : []
      }
      carton={carton}
      onCarton={passer}
      fete={gagne ? '🍃' : null}
      onQuitter={onFermer}
      quitter={TJ.quitter}
      scene={
        surCachettes ? (
          <CachettesScene
            key={numero}
            etat={cachettes}
            pas={pasCachettes}
            sauvage={sauvage.id}
            onChercher={(k) => poserCachettes(chercher(cachettes.current, k))}
            mouvementReduit={mouvementReduit}
          />
        ) : (
          <LianesScene
            key={`${numero}-${vueL.parcours}`}
            etat={lianes}
            pas={pasLianes}
            sauvage={sauvage.id}
            gagne={gagne}
            mouvementReduit={mouvementReduit}
          />
        )
      }
    >
      {!surCachettes && !gagne && (
        <>
          {/* Toucher n'importe où lâche la liane ; le bouton est là pour le dire (et le clavier). */}
          <div className="jungle-toucher" aria-hidden="true" onPointerDown={sauter} />
          <div className="aventure-bas">
            <div
              className="aventure-essais"
              role="img"
              aria-label={TL.essais.replace('{n}', `${essais}`)}
            >
              {Array.from({ length: LIANES.erreurs }, (_, i) => (
                <span key={i} className={i < essais ? undefined : 'perdu'} />
              ))}
            </div>
            <div className="aventure-boutons">
              {champignons > 0 && (
                <button type="button" className="aventure-rond petit" onClick={donnerChampignon}>
                  <span className="aventure-disque">
                    <Illustration emoji="🍄" />
                  </span>
                  {TL.champignon}
                </button>
              )}
              <button
                type="button"
                className="aventure-rond"
                onPointerDown={sauter}
                onClick={(ev) => {
                  // Clavier et lecteur d'écran (au doigt, `onPointerDown` a déjà lâché).
                  if (ev.detail === 0) sauter();
                }}
                onContextMenu={(ev) => ev.preventDefault()}
                autoFocus
              >
                <span className="aventure-disque">
                  <Illustration emoji="🍃" />
                </span>
                {TL.sauter}
              </button>
              {champignons > 0 && <span className="aventure-rond petit" aria-hidden="true" />}
            </div>
          </div>
        </>
      )}
    </EcranJeu>
  );
}
