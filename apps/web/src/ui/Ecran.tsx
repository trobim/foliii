import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { HEROS, SOINS, TEXTES, type Nourriture } from '@foliii/content';
import {
  conseilDuCactus,
  type ConseilCactus,
  humeur,
  remplirTexte,
  salutation,
  satisfaction,
  type Action,
  type Ferme,
} from '@foliii/game-core';
import { FOV_PRAIRIE } from '../scene/CameraLibre';
import { Prairie, type CochonEnScene, type PositionEcran } from '../scene/Prairie';
import { Cadrage } from './Cadrage';
import { IconeRecentrer } from './Icones';
import { estDoubleAppui, type Appui } from './doubleAppui';
import { CabaneClavier, ChoixCochons } from './Jetons';
import { MenuCochon, placerMenu, type BoutonMenu } from './MenuCochon';
import { MenuPlus } from './MenuPlus';
import { useMouvementReduit } from './mouvementReduit';
import { Piquou } from './Piquou';
import { Reglages } from './Reglages';
import { refAvecSortie } from './sortieDouce';
import type { Stockage } from './sauvegarde';
import { A_AJOUTER_AU_CONTENU as AJ, TI } from './textes';
import { useFerme } from './useFerme';

/** Durée d'affichage du message de réaction. */
const DUREE_REACTION_MS = 3500;
/** Le cactus dit bonjour, puis donne ses conseils (ou dès la première action). */
const DUREE_SALUTATION_MS = 10_000;
/** La bulle d'un nouveau message de Piquou se replie seule après ce temps. */
const DUREE_BULLE_MS = 5000;

/** Choix « Mouvements réduits » du joueur, gardé sur l'appareil. */
export const CLE_REGLAGES = 'foliii.reglages.v1';

type Animations = Record<string, { emoji: string; n: number }>;

/** Bouton qui répond au conseil de Piquou (aucun quand tout va bien). */
const BOUTON_DU_CONSEIL: Record<ConseilCactus['cle'], BoutonMenu | 'nettoyer' | null> = {
  faim: 'foin',
  soif: 'eau',
  sale: 'nettoyer',
  triste: 'calin',
  toutVaBien: null,
};

function texteDuCactus(ferme: Ferme, salue: boolean): string {
  if (salue) return TEXTES.cactus[salutation(ferme)];
  const conseil = conseilDuCactus(ferme);
  const nom = ferme.cochons.find((c) => c.id === conseil.cochonId)?.nom;
  return remplirTexte(TEXTES.cactus[conseil.cle], nom);
}

function lireReglage(stockage: Stockage): boolean {
  try {
    return JSON.parse(stockage.getItem(CLE_REGLAGES) ?? '{}')?.mouvementReduit === true;
  } catch {
    return false;
  }
}

export function Ecran({ stockage }: { stockage: Stockage }) {
  const { ferme, faire } = useFerme(stockage);
  // Aucun cochon d'Inde choisi au départ : choisir = ouvrir son menu.
  const [selectionId, setSelectionId] = useState<string | null>(null);
  const [salue, setSalue] = useState(true);
  const [reaction, setReaction] = useState<{ texte: string; n: number } | null>(null);
  const [animations, setAnimations] = useState<Animations>({});
  const [recentrer, setRecentrer] = useState(0);
  const [plusOuvert, setPlusOuvert] = useState(false);
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  const [aideOuverte, setAideOuverte] = useState(false);
  const systemeReduit = useMouvementReduit();
  const [choixReduit, setChoixReduit] = useState(() => lireReglage(stockage));
  const mouvementReduit = systemeReduit || choixReduit;

  // Bulle de Piquou : montrée d'elle-même au chargement, puis à chaque nouveau conseil (ou
  // « Bientôt ! »), et repliée seule quelques secondes plus tard.
  const conseil = conseilDuCactus(ferme);
  const cleConseil = `${conseil.cle}:${conseil.cochonId ?? ''}`;
  const [bulle, setBulle] = useState({ ouverte: true, n: 0, cle: cleConseil });
  const [annonce, setAnnonce] = useState<string | null>(null);
  if (bulle.cle !== cleConseil) {
    setBulle((b) => ({ ouverte: true, n: b.n + 1, cle: cleConseil }));
    setAnnonce(null);
  }

  useEffect(() => {
    const id = window.setTimeout(() => setSalue(false), DUREE_SALUTATION_MS);
    return () => window.clearTimeout(id);
  }, []);

  const bulleOuverte = bulle.ouverte;
  const nBulle = bulle.n;
  useEffect(() => {
    // Pendant l'aide, la bulle reste ouverte : elle se repliera une fois l'aide fermée.
    if (!bulleOuverte || aideOuverte) return;
    const duree = nBulle === 0 ? DUREE_SALUTATION_MS : DUREE_BULLE_MS;
    const id = window.setTimeout(() => {
      setBulle((b) => ({ ...b, ouverte: false }));
      setAnnonce(null);
    }, duree);
    return () => window.clearTimeout(id);
  }, [bulleOuverte, nBulle, aideOuverte]);

  const n = reaction?.n;
  useEffect(() => {
    if (n === undefined) return;
    const id = window.setTimeout(() => setReaction(null), DUREE_REACTION_MS);
    return () => window.clearTimeout(id);
  }, [n]);

  // Menu en cercle : posé directement dans le DOM à chaque image où le cochon d'Inde bouge.
  const refMenu = useRef<HTMLDivElement>(null);
  const position = useRef<PositionEcran | null>(null);
  const surPosition = useCallback((id: string, p: PositionEcran) => {
    // Cochon sorti de l'écran (caméra tournée) : le menu se recentre au lieu de coller au bord.
    position.current = p.visible ? p : null;
    placerMenu(refMenu.current, position.current);
  }, []);
  const poserMenu = useMemo(
    () =>
      refAvecSortie((el) => {
        refMenu.current = el as HTMLDivElement | null;
        placerMenu(refMenu.current, position.current);
      }),
    [],
  );

  /** Appui sur le sol ou hors de tout : ferme le menu du cochon, le « + », les réglages et l'aide. */
  const fermerMenu = useCallback(() => {
    setSelectionId(null);
    setPlusOuvert(false);
    setReglagesOuverts(false);
    setAideOuverte(false);
  }, []);

  const cochons = ferme.cochons;
  const dernierAppui = useRef<Appui | null>(null);
  /**
   * Appui sur un cochon d'Inde (scène) → sa fiche ; double appui sur le cochon dont la fiche est
   * ouverte, ou appui sur le sol (`null`) → fermer.
   */
  const surSelection = useCallback(
    (id: string | null) => {
      position.current = null;
      if (id === null) {
        dernierAppui.current = null;
        fermerMenu();
        return;
      }
      // Seuls les appuis sur la fiche déjà ouverte comptent : un double appui sur un cochon
      // fermé l'ouvre (sans la refermer aussitôt).
      const t = performance.now();
      const ouverte = id === selectionId;
      const double = ouverte && estDoubleAppui(dernierAppui.current, id, t);
      dernierAppui.current = ouverte && !double ? { id, t } : null;
      if (double) {
        fermerMenu();
        return;
      }
      if (cochons.some((c) => c.id === id)) {
        setSelectionId(id);
        setPlusOuvert(false);
        setReglagesOuverts(false);
        setAideOuverte(false);
      }
    },
    [cochons, fermerMenu, selectionId],
  );

  /** Choix au clavier : un appui ouvre le menu de ce cochon d'Inde, un second le referme. */
  const basculerCochon = (id: string) => surSelection(selectionId === id ? null : id);

  // Échap ferme ce qui est ouvert (clavier, PC).
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setSelectionId(null);
      setPlusOuvert(false);
      setReglagesOuverts(false);
      setAideOuverte(false);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, []);

  const cochon = cochons.find((c) => c.id === selectionId) ?? null;

  function lancer(action: Action, emoji: string) {
    const r = faire(action);
    const nom = cochons.find((c) => c.id === r.cochonId)?.nom;
    setSalue(false);
    setReaction((avant) => ({
      texte: remplirTexte(TEXTES.reactions[r.reaction], nom),
      n: (avant?.n ?? 0) + 1,
    }));
    if (!r.ok) return;
    const cibles = r.cochonId ? [r.cochonId] : cochons.map((c) => c.id);
    setAnimations((a) => {
      const suite = { ...a };
      for (const id of cibles) suite[id] = { emoji, n: (a[id]?.n ?? 0) + 1 };
      return suite;
    });
  }

  // Une seule action mise en avant : aller voir le bon cochon d'Inde d'abord, puis le bon soin.
  const boutonDuConseil = BOUTON_DU_CONSEIL[conseil.cle];
  const cochonConseille =
    conseil.cochonId && conseil.cochonId !== cochon?.id ? conseil.cochonId : null;
  const boutonMenuConseille =
    cochon && conseil.cochonId === cochon.id && boutonDuConseil !== 'nettoyer'
      ? boutonDuConseil
      : null;

  const ouvrirBulle = () => {
    setBulle((b) => ({ ...b, ouverte: true, n: b.n + 1 }));
    setAideOuverte(false);
  };
  const fermerBulle = () => {
    setBulle((b) => ({ ...b, ouverte: false }));
    setAnnonce(null);
  };

  const changerMouvementReduit = (oui: boolean) => {
    setChoixReduit(oui);
    try {
      stockage.setItem(CLE_REGLAGES, JSON.stringify({ mouvementReduit: oui }));
    } catch {
      // Stockage plein ou refusé : le réglage vaut pour cette partie seulement.
    }
  };

  const enScene: CochonEnScene[] = cochons.flatMap((c) => {
    const heros = HEROS.find((h) => h.id === c.id);
    return heros
      ? [
          {
            heros,
            humeur: humeur(c, ferme),
            animation: animations[c.id],
            sante: satisfaction(c, ferme),
          },
        ]
      : [];
  });

  /** Toucher la cabane (ou Nettoyer au clavier) : nettoie et referme le menu ouvert. */
  const nettoyer = () => {
    setSelectionId(null);
    lancer({ type: 'nettoyer' }, TI.animations.nettoyer);
  };

  const nourrir = (x: Nourriture) => {
    if (cochon) lancer({ type: 'nourrir', cochonId: cochon.id, nourriture: x.id }, x.emoji);
  };

  return (
    <main className={mouvementReduit ? 'ecran mouvement-reduit' : 'ecran'}>
      <Canvas
        className="scene"
        shadows="percentage"
        camera={{ position: [10, 10, 10], fov: FOV_PRAIRIE, near: 1, far: 400 }}
        role="img"
        aria-label={TI.scene}
        onPointerMissed={fermerMenu}
      >
        <Cadrage />
        <Prairie
          cochons={enScene}
          sale={ferme.proprete < SOINS.seuilSale}
          propreteCabane={ferme.proprete}
          selectionId={selectionId}
          onSelection={surSelection}
          onCabane={nettoyer}
          immobileId={selectionId}
          onPositionEcran={surPosition}
          recentrer={recentrer}
          mouvementReduit={mouvementReduit}
        />
      </Canvas>

      {/* Titre pour les lecteurs d'écran : à l'œil, la ferme suffit. */}
      <h1 className="masque">{TI.titre}</h1>

      <div className="zone zone-haut-gauche">
        <Piquou
          texte={annonce ?? texteDuCactus(ferme, salue)}
          bulleVisible={bulle.ouverte}
          onFermerBulle={fermerBulle}
          aideOuverte={aideOuverte}
          onAide={() => {
            setAideOuverte(true);
            setPlusOuvert(false);
            setReglagesOuverts(false);
            setSelectionId(null);
          }}
          onFermerAide={() => setAideOuverte(false)}
        />
        {/* Place réservée : badge de niveau et barre d'XP (J3). */}
        <div className="place place-niveau" aria-hidden="true" />
      </div>

      <div className="zone zone-haut-droite">
        {/* Place réservée : pièces (J3). */}
        <div className="place place-pieces" aria-hidden="true" />
        <Reglages
          ouvert={reglagesOuverts}
          onBasculer={() => {
            setReglagesOuverts((o) => !o);
            setPlusOuvert(false);
            setAideOuverte(false);
          }}
          onFermer={() => setReglagesOuverts(false)}
          mouvementReduit={mouvementReduit}
          imposeParSysteme={systemeReduit}
          onMouvementReduit={changerMouvementReduit}
        />
      </div>

      <div className="zone zone-jetons">
        {/* On nettoie en touchant la cabane, et on choisit un cochon d'Inde en le touchant dans la
            scène : ces deux groupes sont pour le clavier et les lecteurs d'écran (visibles
            seulement au focus). */}
        <CabaneClavier
          proprete={ferme.proprete}
          nettoyerConseille={boutonDuConseil === 'nettoyer'}
          onNettoyer={nettoyer}
        />
        <ChoixCochons
          ferme={ferme}
          selectionId={selectionId}
          cochonConseille={cochonConseille}
          onChoisir={basculerCochon}
        />
      </div>

      {/* Place réservée : quêtes (J3), au milieu du bord gauche. */}
      <div className="zone zone-quetes place" aria-hidden="true" />

      <div className="zone zone-bas-gauche">
        <button
          type="button"
          className="bouton rond recentrer"
          data-evite-menu=""
          aria-label={TI.recentrer}
          onClick={() => setRecentrer((r) => r + 1)}
        >
          <IconeRecentrer />
        </button>
      </div>

      <div className="zone zone-bas-centre">
        <p
          className={reaction ? 'reaction visible' : 'reaction'}
          role="status"
          aria-label={TI.reaction}
        >
          {reaction?.texte}
        </p>
      </div>

      <div className="zone zone-bas-droite">
        <MenuPlus
          ouvert={plusOuvert}
          onBasculer={() => {
            setPlusOuvert((o) => !o);
            setReglagesOuverts(false);
            setAideOuverte(false);
            // L'éventail s'ouvre là où la réaction s'affiche : elle s'efface.
            setReaction(null);
          }}
          onEntree={() => {
            setPlusOuvert(false);
            setAnnonce(AJ.bientot);
            ouvrirBulle();
          }}
        />
      </div>

      {cochon && (
        <MenuCochon
          key={cochon.id}
          ref={poserMenu}
          cochon={cochon}
          ferme={ferme}
          conseille={boutonMenuConseille}
          onNourrir={nourrir}
          onEau={() => lancer({ type: 'eau', cochonId: cochon.id }, TI.animations.eau)}
          onCalin={() => lancer({ type: 'calin', cochonId: cochon.id }, TI.animations.calin)}
        />
      )}
    </main>
  );
}
