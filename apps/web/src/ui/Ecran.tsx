import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  CHAMPIGNONS,
  HEROS,
  NOURRITURES,
  SOINS,
  TEXTES,
  VISAGES,
  type Nourriture,
} from '@foliii/content';
import {
  conseilDuCactus,
  type ConseilCactus,
  humeur,
  remplirTexte,
  salutation,
  type Action,
  type Ferme,
} from '@foliii/game-core';
import { Prairie, type CochonEnScene } from '../scene/Prairie';
import { Cadrage } from './Cadrage';
import { Jauge } from './Jauge';
import { LIBELLES, nomJauge, texteStock } from './libelles';
import { useMouvementReduit } from './mouvementReduit';
import type { Stockage } from './sauvegarde';
import { useFerme } from './useFerme';

/** Durée d'affichage du message de réaction. */
const DUREE_REACTION_MS = 3500;
/** Le cactus dit bonjour, puis donne ses conseils (ou dès la première action). */
const DUREE_SALUTATION_MS = 10_000;

type Animations = Record<string, { emoji: string; n: number }>;

/** Bouton d'action qui répond au conseil de Piquou (aucun quand tout va bien). */
type BoutonConseillable = 'foin' | 'eau' | 'nettoyer' | 'calin';
const BOUTON_DU_CONSEIL: Record<ConseilCactus['cle'], BoutonConseillable | null> = {
  faim: 'foin',
  soif: 'eau',
  sale: 'nettoyer',
  triste: 'calin',
  toutVaBien: null,
};

const ID_STOCK_CHAMPIS = 'stock-champis';

/** Petite étoile qui signale l'action conseillée (en plus du contour et de l'animation). */
function Etoile() {
  return (
    <span className="etoile" aria-hidden="true">
      {LIBELLES.emojis.conseil}
    </span>
  );
}

interface BoutonActionProps {
  classe: string;
  emoji: string;
  texte: string;
  conseille: boolean;
  onClick: () => void;
  nomAccessible?: string;
  decritPar?: string;
  children?: ReactNode;
}

function BoutonAction({
  classe,
  emoji,
  texte,
  conseille,
  onClick,
  nomAccessible,
  decritPar,
  children,
}: BoutonActionProps) {
  return (
    <button
      type="button"
      className={`bouton action ${classe}${conseille ? ' conseille' : ''}`}
      aria-label={nomAccessible}
      aria-describedby={decritPar}
      onClick={onClick}
    >
      {conseille && <Etoile />}
      <span className="action-emoji" aria-hidden="true">
        {emoji}
      </span>
      <span className="action-texte">{texte}</span>
      {children}
    </button>
  );
}

/** Le stock de champignons en petits champignons pleins ou vides (décoratif : le texte est à part). */
function StockChampis({ n }: { n: number }) {
  return (
    <span className="badge-stock" aria-hidden="true">
      {Array.from({ length: CHAMPIGNONS.stockMax }, (_, i) => (
        <span key={i} className={i < n ? 'champi plein' : 'champi vide'}>
          {i < n ? LIBELLES.emojis.champiPlein : ''}
        </span>
      ))}
    </span>
  );
}

function texteDuCactus(ferme: Ferme, salue: boolean): string {
  if (salue) return TEXTES.cactus[salutation(ferme)];
  const conseil = conseilDuCactus(ferme);
  const nom = ferme.cochons.find((c) => c.id === conseil.cochonId)?.nom;
  return remplirTexte(TEXTES.cactus[conseil.cle], nom);
}

/** Mesure la hauteur d'un bloc de l'interface (pour cadrer la Prairie autour). */
function useHauteur<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [hauteur, setHauteur] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mesurer = () => {
      const r = el.getBoundingClientRect();
      // Distance au bord de l'écran le plus proche, bloc compris.
      setHauteur(
        Math.round(r.top < window.innerHeight / 2 ? r.bottom : window.innerHeight - r.top),
      );
    };
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    window.addEventListener('resize', mesurer);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', mesurer);
    };
  }, []);
  return [ref, hauteur] as const;
}

export function Ecran({ stockage }: { stockage: Stockage }) {
  const { ferme, faire } = useFerme(stockage);
  const [selectionId, setSelectionId] = useState('mimou');
  const [salue, setSalue] = useState(true);
  const [reaction, setReaction] = useState<{ texte: string; n: number } | null>(null);
  const [animations, setAnimations] = useState<Animations>({});
  const [refHaut, haut] = useHauteur<HTMLElement>();
  const [refBas, bas] = useHauteur<HTMLElement>();
  const mouvementReduit = useMouvementReduit();

  useEffect(() => {
    const id = window.setTimeout(() => setSalue(false), DUREE_SALUTATION_MS);
    return () => window.clearTimeout(id);
  }, []);

  const n = reaction?.n;
  useEffect(() => {
    if (n === undefined) return;
    const id = window.setTimeout(() => setReaction(null), DUREE_REACTION_MS);
    return () => window.clearTimeout(id);
  }, [n]);

  const choisir = useCallback(
    (id: string) => {
      if (ferme.cochons.some((c) => c.id === id)) setSelectionId(id);
    },
    [ferme.cochons],
  );

  const cochon = ferme.cochons.find((c) => c.id === selectionId) ?? ferme.cochons[0];
  if (!cochon) return null;

  function lancer(action: Action, emoji: string) {
    const r = faire(action);
    const nom = ferme.cochons.find((c) => c.id === r.cochonId)?.nom;
    setSalue(false);
    setReaction((avant) => ({
      texte: remplirTexte(TEXTES.reactions[r.reaction], nom),
      n: (avant?.n ?? 0) + 1,
    }));
    if (!r.ok) return;
    const cibles = r.cochonId ? [r.cochonId] : ferme.cochons.map((c) => c.id);
    setAnimations((a) => {
      const suite = { ...a };
      for (const id of cibles) suite[id] = { emoji, n: (a[id]?.n ?? 0) + 1 };
      return suite;
    });
  }

  // Une seule action mise en avant : choisir le bon cochon d'Inde d'abord, puis le bon soin.
  const conseil = conseilDuCactus(ferme);
  const cochonConseille =
    conseil.cochonId && conseil.cochonId !== cochon.id ? conseil.cochonId : null;
  const boutonConseille = cochonConseille ? null : BOUTON_DU_CONSEIL[conseil.cle];

  const nourrir = (x: Nourriture) =>
    lancer({ type: 'nourrir', cochonId: cochon.id, nourriture: x.id }, x.emoji);

  const enScene: CochonEnScene[] = ferme.cochons.flatMap((c) => {
    const heros = HEROS.find((h) => h.id === c.id);
    return heros ? [{ heros, humeur: humeur(c, ferme), animation: animations[c.id] }] : [];
  });

  return (
    <main className="ecran">
      <Canvas
        className="scene"
        orthographic
        shadows="percentage"
        camera={{ position: [10, 10, 10], zoom: 40 }}
        role="img"
        aria-label={LIBELLES.scene}
      >
        <Cadrage haut={haut} bas={bas} />
        <Prairie
          cochons={enScene}
          sale={ferme.proprete < SOINS.seuilSale}
          selectionId={cochon.id}
          onSelection={choisir}
          mouvementReduit={mouvementReduit}
        />
      </Canvas>

      <header className="haut" ref={refHaut}>
        <h1 className="titre">{LIBELLES.titre}</h1>
        <div className="bulle" role="status" aria-label={LIBELLES.cactus}>
          <span className="bulle-avatar" aria-hidden="true">
            {LIBELLES.emojis.cactus}
          </span>
          <p className="bulle-texte">
            <strong className="bulle-nom">{TEXTES.nomCactus}</strong>
            <span>{texteDuCactus(ferme, salue)}</span>
          </p>
        </div>
      </header>

      <section className="panneau" ref={refBas} aria-label={LIBELLES.panneau}>
        <div className="reaction-zone">
          <p
            className={reaction ? 'reaction visible' : 'reaction'}
            role="status"
            aria-label={LIBELLES.reaction}
          >
            {reaction?.texte}
          </p>
        </div>

        <div className="fiche">
          <div className="choix" role="group" aria-label={LIBELLES.choixCochon}>
            {ferme.cochons.map((c) => {
              const choisi = c.id === cochon.id;
              const conseille = c.id === cochonConseille;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`bouton choix-cochon${conseille ? ' conseille' : ''}`}
                  aria-pressed={choisi}
                  onClick={() => choisir(c.id)}
                >
                  {conseille && <Etoile />}
                  <span className="visage" aria-hidden="true">
                    {VISAGES[humeur(c, ferme)]}
                  </span>
                  {c.nom}
                  {choisi && (
                    <span className="coche" aria-hidden="true">
                      {LIBELLES.emojis.choisi}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="jauges">
            <p className="jauges-titre">
              <span aria-hidden="true">{VISAGES[humeur(cochon, ferme)]}</span> {cochon.nom}
            </p>
            <Jauge
              nom={nomJauge(LIBELLES.jauges.satiete, cochon.nom)}
              titre={LIBELLES.titresJauges.satiete}
              emoji={LIBELLES.emojis.satiete}
              valeur={cochon.satiete}
              couleur="satiete"
            />
            <Jauge
              nom={nomJauge(LIBELLES.jauges.eau, cochon.nom)}
              titre={LIBELLES.jauges.eau}
              emoji={LIBELLES.emojis.eau}
              valeur={cochon.hydratation}
              couleur="eau"
            />
            <Jauge
              nom={nomJauge(LIBELLES.jauges.bonheur, cochon.nom)}
              titre={LIBELLES.jauges.bonheur}
              emoji={LIBELLES.emojis.bonheur}
              valeur={cochon.bonheur}
              couleur="bonheur"
            />
            <Jauge
              nom={LIBELLES.propreteCabane}
              titre={LIBELLES.jauges.cabane}
              emoji={LIBELLES.emojis.cabane}
              valeur={ferme.proprete}
              couleur="cabane"
            />
          </div>
        </div>

        <div className="actions">
          <div className="nourritures" role="group" aria-label={LIBELLES.nourritures}>
            {NOURRITURES.map((x) =>
              x.rare ? (
                <BoutonAction
                  key={x.id}
                  classe="nourriture rare"
                  emoji={x.emoji}
                  texte={LIBELLES.champis}
                  nomAccessible={x.nom}
                  decritPar={ID_STOCK_CHAMPIS}
                  conseille={false}
                  onClick={() => nourrir(x)}
                >
                  <StockChampis n={ferme.champignons} />
                </BoutonAction>
              ) : (
                <BoutonAction
                  key={x.id}
                  classe="nourriture"
                  emoji={x.emoji}
                  texte={x.nom}
                  conseille={boutonConseille === x.id}
                  onClick={() => nourrir(x)}
                />
              ),
            )}
            <span id={ID_STOCK_CHAMPIS} className="masque">
              {texteStock(ferme.champignons)}
            </span>
          </div>
          <div className="soins" role="group" aria-label={LIBELLES.soins}>
            <BoutonAction
              classe="eau"
              emoji={LIBELLES.emojis.eau}
              texte={LIBELLES.eau}
              conseille={boutonConseille === 'eau'}
              onClick={() => lancer({ type: 'eau', cochonId: cochon.id }, LIBELLES.animations.eau)}
            />
            <BoutonAction
              classe="calin"
              emoji={LIBELLES.emojis.calin}
              texte={LIBELLES.calin}
              conseille={boutonConseille === 'calin'}
              onClick={() =>
                lancer({ type: 'calin', cochonId: cochon.id }, LIBELLES.animations.calin)
              }
            />
            <BoutonAction
              classe="nettoyer"
              emoji={LIBELLES.emojis.nettoyer}
              texte={LIBELLES.nettoyer}
              conseille={boutonConseille === 'nettoyer'}
              onClick={() => lancer({ type: 'nettoyer' }, LIBELLES.animations.nettoyer)}
            />
          </div>
        </div>
      </section>
    </main>
  );
}
