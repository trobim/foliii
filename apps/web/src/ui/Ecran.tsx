import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { REPRODUCTION, SOINS, TEXTES, type Nourriture, type TypeId } from '@foliii/content';
import {
  actionsNid,
  apparenceNid,
  conseilDuCactus,
  type ConseilCactus,
  estAdulte,
  humeur,
  messageNid,
  remplirTexte,
  salutation,
  satisfaction,
  tailleCochon,
  texteDe,
  type Action,
  type ActionNid,
  type BilanAbsence,
  type Evenement,
  type Ferme,
} from '@foliii/game-core';
import { choisirMiniDefi, MiniDefi, type MiniDefiId } from '../minigames';
import { FOV_PRAIRIE } from '../scene/CameraLibre';
import { nidEnScene } from '../scene/nidScene';
import { Prairie, type CochonEnScene, type PositionEcran } from '../scene/Prairie';
import { CarteAbsence } from './Absence';
import { Cadrage } from './Cadrage';
import { Carnet } from './Carnet';
import { CLE_CARNET_VU, lireVues, pagesNouvelles } from './carnet';
import { DialogueNom, DialoguePerou } from './Dialogues';
import { IconeRecentrer } from './Icones';
import { CabaneClavier, ChoixCochons, NidClavier } from './Jetons';
import { MenuCochon, placerMenu, type BoutonMenu, CONCENTRATION, ZONE_ACTIVE } from './MenuCochon';
import { MenuNid, placerMenuNid } from './MenuNid';
import { MenuPlus } from './MenuPlus';
import { useMouvementReduit } from './mouvementReduit';
import { BullePiquou, Piquou } from './Piquou';
import { Reglages } from './Reglages';
import { activerSons, jouer, sonDeLAction, sonDesEvenements } from './sons';
import { refAvecSortie } from './sortieDouce';
import type { Stockage } from './sauvegarde';
import { TI } from './textes';
import { useFerme } from './useFerme';

/** Durée d'affichage du message de réaction. */
const DUREE_REACTION_MS = 3500;
/** Le cactus dit bonjour, puis donne ses conseils (ou dès la première action). */
const DUREE_SALUTATION_MS = 10_000;
/** La bulle d'un nouveau message de Piquou se replie seule après ce temps. */
const DUREE_BULLE_MS = 5000;
/** Chaque annonce de Piquou (naissance, page du carnet…) reste ce temps, puis laisse la suivante. */
const DUREE_ANNONCE_MS = 4500;

/** Graine de hasard du nid préparé (l'interface la tire, game-core s'en sert). */
const graineAuHasard = () => Math.floor(Math.random() * 2 ** 31);
/** L'heure exacte d'un appui (les gestionnaires d'appui seulement, jamais pendant le rendu). */
const heureDeLAppui = () => Date.now();

/** Réglages du joueur (« Mouvements réduits », « Sons »), gardés sur l'appareil. */
export const CLE_REGLAGES = 'foliii.reglages.v1';

interface ReglagesJoueur {
  mouvementReduit: boolean;
  /** J2+ : sons activés (oui par défaut). */
  sons: boolean;
}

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

function lireStockage(stockage: Stockage, cle: string): string | null {
  try {
    return stockage.getItem(cle);
  } catch {
    return null;
  }
}

function lireReglages(stockage: Stockage): ReglagesJoueur {
  try {
    const lu: unknown = JSON.parse(stockage.getItem(CLE_REGLAGES) ?? '{}');
    const r = (typeof lu === 'object' && lu !== null ? lu : {}) as Record<string, unknown>;
    return { mouvementReduit: r.mouvementReduit === true, sons: r.sons !== false };
  } catch {
    return { mouvementReduit: false, sons: true };
  }
}

export function Ecran({ stockage }: { stockage: Stockage }) {
  // Annonces de Piquou, une par une (naissances, pages du carnet, refus expliqués…).
  const [annonces, setAnnonces] = useState<{ texte: string; id: number }[]>([]);
  const numeroAnnonce = useRef(0);
  const dire = useCallback((...textes: string[]) => {
    setAnnonces((file) => {
      const suite = [...file];
      for (const texte of textes) {
        // Toucher deux fois le nid ne fait pas répéter Piquou : la même phrase n'attend qu'une fois.
        if (suite.at(-1)?.texte === texte) continue;
        suite.push({ texte, id: ++numeroAnnonce.current });
      }
      return suite;
    });
  }, []);
  /** J2+ : la carte « Pendant ton absence », montrée à l'ouverture jusqu'au premier toucher. */
  const [bilan, setBilan] = useState<BilanAbsence | null>(null);
  const annoncer = useCallback(
    (evenements: Evenement[]) => {
      // Une nouvelle arrive pendant le bilan d'absence : il laisse la place à l'annonce.
      setBilan(null);
      dire(...evenements.map((e) => texteDe(e.message)));
      jouer(sonDesEvenements(evenements));
    },
    [dire],
  );
  const { ferme, faire, maintenant } = useFerme(stockage, annoncer, setBilan);
  // Aucun cochon d'Inde choisi au départ : choisir = ouvrir son menu.
  const [selectionId, setSelectionId] = useState<string | null>(null);
  const [salue, setSalue] = useState(true);
  const [reaction, setReaction] = useState<{ texte: string; n: number } | null>(null);
  const [animations, setAnimations] = useState<Animations>({});
  const [recentrer, setRecentrer] = useState(0);
  const [plusOuvert, setPlusOuvert] = useState(false);
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  const [aideOuverte, setAideOuverte] = useState(false);
  /**
   * Menu en cercle du nid douillet, ouvert autour de l'endroit touché (`point` nul : ouvert au
   * clavier, au milieu de l'écran). Un toucher sur le nid l'ouvre, un autre le ferme.
   */
  const [menuNid, setMenuNid] = useState<{ point: { x: number; y: number } | null } | null>(null);
  const nidOuvert = menuNid !== null;
  /** Mini-défi lancé par « Préparer le nid ». */
  const [defi, setDefi] = useState<{ id: MiniDefiId; graine: number } | null>(null);
  const [dialogue, setDialogue] = useState<{ type: 'nom' | 'perou'; cochonId: string } | null>(
    null,
  );
  /** Carnet ouvert, avec les pages nouvelles depuis la dernière visite (figées à l'ouverture). */
  const [carnet, setCarnet] = useState<ReadonlySet<TypeId> | null>(null);
  const systemeReduit = useMouvementReduit();
  const [reglages, setReglages] = useState(() => lireReglages(stockage));
  const choixReduit = reglages.mouvementReduit;
  const mouvementReduit = systemeReduit || choixReduit;
  useEffect(() => {
    activerSons(reglages.sons);
  }, [reglages.sons]);

  // Bulle de Piquou : montrée d'elle-même au chargement, puis à chaque nouveau conseil (ou
  // « Bientôt ! »), et repliée seule quelques secondes plus tard.
  const conseil = conseilDuCactus(ferme);
  const cleConseil = `${conseil.cle}:${conseil.cochonId ?? ''}`;
  const [bulle, setBulle] = useState({ ouverte: true, n: 0, cle: cleConseil });
  if (bulle.cle !== cleConseil) {
    setBulle((b) => ({ ouverte: true, n: b.n + 1, cle: cleConseil }));
  }
  const annonce = annonces[0] ?? null;
  const idAnnonce = annonce?.id;
  /** L'annonce affichée laisse la place à la suivante (ou au conseil, bulle repliée ensuite). */
  const passerAnnonce = useCallback(() => {
    setAnnonces((file) => file.slice(1));
    setBulle((b) => ({ ...b, ouverte: true, n: b.n + 1 }));
  }, []);
  useEffect(() => {
    if (idAnnonce === undefined || aideOuverte) return;
    const id = window.setTimeout(passerAnnonce, DUREE_ANNONCE_MS);
    return () => window.clearTimeout(id);
  }, [idAnnonce, aideOuverte, passerAnnonce]);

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
    const id = window.setTimeout(() => setBulle((b) => ({ ...b, ouverte: false })), duree);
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

  // Menu du nid : posé autour de l'endroit touché (au milieu de l'écran s'il est ouvert au clavier).
  const dernierAppui = useRef<{ x: number; y: number } | null>(null);
  const pointNid = menuNid?.point ?? null;
  const poserMenuNid = useMemo(
    () =>
      refAvecSortie((el) => {
        placerMenuNid(el, pointNid);
      }),
    [pointNid],
  );
  /** Retient où le doigt s'est posé (pour ouvrir le menu du nid à cet endroit). */
  const retenirAppui = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    dernierAppui.current = { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  /** Appui sur le sol ou hors de tout : ferme les menus (cochon, nid, « + »), les réglages et l'aide. */
  const fermerMenu = useCallback(() => {
    setBilan(null);
    setSelectionId(null);
    setMenuNid(null);
    setPlusOuvert(false);
    setReglagesOuverts(false);
    setAideOuverte(false);
  }, []);

  /** Ferme le carnet et retient ses pages comme vues (plus de « Nouveau ! »). */
  const fermerCarnet = useCallback(() => {
    setCarnet(null);
    try {
      const vues = ferme.cochons.length > 0 ? Object.keys(ferme.carnet.types) : [];
      stockage.setItem(CLE_CARNET_VU, JSON.stringify(vues));
    } catch {
      // Stockage refusé : les pastilles reviendront, rien de grave.
    }
  }, [ferme, stockage]);

  const cochons = ferme.cochons;
  /**
   * Appui sur un cochon d'Inde (scène) → sa fiche ; nouvel appui sur ce même cochon, ou appui sur
   * le sol (`null`) → fermer.
   */
  const surSelection = useCallback(
    (id: string | null) => {
      position.current = null;
      if (id === null || id === selectionId) {
        fermerMenu();
        return;
      }
      if (cochons.some((c) => c.id === id)) {
        setBilan(null);
        setSelectionId(id);
        setMenuNid(null);
        setPlusOuvert(false);
        setReglagesOuverts(false);
        setAideOuverte(false);
      }
    },
    [cochons, fermerMenu, selectionId],
  );

  /** Choix au clavier : un appui ouvre le menu de ce cochon d'Inde, un second le referme. */
  const basculerCochon = (id: string) => surSelection(id);

  // Échap ferme ce qui est ouvert (clavier, PC).
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Pendant un mini-défi, c'est « Passer » qui sort : Échap ne ferme rien derrière lui.
      if (defi) return;
      if (dialogue) {
        setDialogue(null);
        return;
      }
      if (carnet) {
        fermerCarnet();
        return;
      }
      setSelectionId(null);
      setMenuNid(null);
      setPlusOuvert(false);
      setReglagesOuverts(false);
      setAideOuverte(false);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [defi, dialogue, carnet, fermerCarnet]);

  const cochon = cochons.find((c) => c.id === selectionId) ?? null;

  function lancer(action: Action, emoji: string) {
    const r = faire(action);
    setSalue(false);
    setBilan(null);
    setReaction((avant) => ({ texte: texteDe(r.message), n: (avant?.n ?? 0) + 1 }));
    jouer(sonDeLAction(action, r));
    if (!r.ok) return;
    // Le duo qui fait la sieste au nid garde sa seule animation (💤) : pas d'émoji par-dessus.
    const auLit: readonly string[] = r.ferme.nid.etat === 'occupe' ? r.ferme.nid.parents : [];
    const cibles = (r.cochonId ? [r.cochonId] : cochons.map((c) => c.id)).filter(
      (id) => r.ferme.cochons.some((c) => c.id === id) && !auLit.includes(id),
    );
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

  /** Toucher la bulle : l'annonce suivante, ou la bulle se replie. */
  const fermerBulle = () => {
    if (annonce) passerAnnonce();
    else setBulle((b) => ({ ...b, ouverte: false }));
  };

  const changerReglage = (change: Partial<ReglagesJoueur>) => {
    const suite = { ...reglages, ...change };
    setReglages(suite);
    try {
      stockage.setItem(CLE_REGLAGES, JSON.stringify(suite));
    } catch {
      // Stockage plein ou refusé : le réglage vaut pour cette partie seulement.
    }
  };

  const enScene: CochonEnScene[] = cochons.map((c) => ({
    id: c.id,
    type: c.type,
    taille: tailleCochon(c, maintenant),
    humeur: humeur(c, ferme),
    animation: animations[c.id],
    sante: satisfaction(c, ferme),
  }));
  const nid = nidEnScene(ferme, maintenant);
  const actionsDuNid = actionsNid(ferme);
  // Le duo s'est installé pendant que le menu était ouvert : plus rien à faire, il se ferme.
  if (nidOuvert && actionsDuNid.length === 0) setMenuNid(null);

  /**
   * Toucher le nid (scène : à l'endroit touché ; clavier : `point` nul). Menu ouvert : il se ferme.
   * Sinon Piquou dit où en est le nid (plat, prêt et pourquoi personne ne vient, sieste et temps
   * restant), et le menu en cercle s'ouvre s'il y a quelque chose à faire (préparer, défaire).
   */
  const ouvrirNid = (point: { x: number; y: number } | null) => {
    if (nidOuvert) {
      setMenuNid(null);
      return;
    }
    fermerMenu();
    setSalue(false);
    dire(texteDe(messageNid(ferme, heureDeLAppui())));
    if (actionsNid(ferme).length === 0) return;
    setMenuNid({ point });
  };
  const toucherNid = () => ouvrirNid(dernierAppui.current);

  /** Une action du nid, sans émoji au-dessus des cochons : le nid change d'apparence lui-même. */
  const agirSurNid = (action: Action) => {
    const r = faire(action);
    setSalue(false);
    setReaction((avant) => ({ texte: texteDe(r.message), n: (avant?.n ?? 0) + 1 }));
  };

  /** « Préparer le nid » lance un mini-défi (préparé seulement s'il est réussi) ; « Défaire le nid » le remet à plat (gratuit). */
  const actionNid = (action: ActionNid) => {
    setMenuNid(null);
    if (action === 'defaireNid') {
      agirSurNid({ type: 'defaireNid' });
      return;
    }
    const graine = graineAuHasard();
    setDefi({ id: choisirMiniDefi(graine), graine });
  };

  /**
   * Fin du mini-défi. Réussi : le nid est préparé (toujours doré). Un raté se rejoue dans le
   * défi lui-même ; on n'arrive ici avec `false` que par « Passer » : le défi se ferme sans
   * rien changer, le nid reste plat et Piquou dit qu'on peut retenter (règle de Fabio, 12/12).
   */
  const finDuDefi = (reussi: boolean) => {
    if (!defi) return;
    setDefi(null);
    if (!reussi) {
      dire(TEXTES.reproduction.nidPasReussi);
      return;
    }
    agirSurNid({ type: 'preparerNid', miniDefiReussi: true, graine: defi.graine });
  };

  // Fiche du cochon d'Inde choisi : crayon du nom, avion du Pérou.
  const auNid =
    cochon !== null && ferme.nid.etat === 'occupe' && ferme.nid.parents.includes(cochon.id);
  const neALaFerme = cochon?.parents !== undefined;
  const cabanePleine = cochons.length >= REPRODUCTION.capaciteCabane;

  const cochonDialogue = dialogue ? cochons.find((c) => c.id === dialogue.cochonId) : undefined;

  /** Toucher la cabane (ou Nettoyer au clavier) : nettoie et referme le menu ouvert. */
  const nettoyer = () => {
    setSelectionId(null);
    lancer({ type: 'nettoyer' }, TI.animations.nettoyer);
  };

  const nourrir = (x: Nourriture) => {
    if (cochon) lancer({ type: 'nourrir', cochonId: cochon.id, nourriture: x.id }, x.emoji);
  };

  /** Fiche d'un cochon d'Inde ou menu du nid ouverts (menus posés dans la scène). */
  const menuScene =
    (cochon !== null && !dialogue) || (nidOuvert && actionsDuNid.length > 0 && !defi);
  /** Un menu est ouvert : mode concentration. Tout nouveau menu ou panneau s'ajoute ici. */
  const menuOuvert = menuScene || reglagesOuverts || plusOuvert || aideOuverte || carnet !== null;
  /** Coin qui porte le menu ouvert : il reste affiché en mode concentration. */
  const coin = (actif: boolean, zone: string) =>
    `zone zone-coin zone-${zone}${actif ? ` ${ZONE_ACTIVE}` : ''}`;

  return (
    <main
      className={[
        'ecran',
        mouvementReduit ? 'mouvement-reduit' : '',
        // Mode concentration (idée de Fabio) : un menu ouvert efface le reste de l'interface.
        menuOuvert ? CONCENTRATION : '',
        // Fiche d'un cochon d'Inde ou menu du nid : les messages prennent la ligne du haut.
        menuScene ? 'concentration-scene' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onPointerDownCapture={retenirAppui}
    >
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
          nid={nid}
          onToucherNid={toucherNid}
        />
      </Canvas>

      {/* Titre pour les lecteurs d'écran : à l'œil, la ferme suffit. */}
      <h1 className="masque">{TI.titre}</h1>

      <div className={coin(aideOuverte, 'haut-gauche')}>
        <Piquou
          aideOuverte={aideOuverte}
          onAide={() => {
            setAideOuverte(true);
            // L'aide prend la place du haut : la réaction en cours s'efface.
            setReaction(null);
            setPlusOuvert(false);
            setReglagesOuverts(false);
            setSelectionId(null);
            setMenuNid(null);
          }}
          onFermerAide={() => setAideOuverte(false)}
        />
        {/* Place réservée : badge de niveau et barre d'XP (J3). */}
        <div className="place place-niveau" aria-hidden="true" />
      </div>

      <div className={coin(reglagesOuverts, 'haut-droite')}>
        {/* Place réservée : pièces (J3). */}
        <div className="place place-pieces" aria-hidden="true" />
        <Reglages
          ouvert={reglagesOuverts}
          onBasculer={() => {
            setReglagesOuverts((o) => !o);
            setPlusOuvert(false);
            setAideOuverte(false);
            setMenuNid(null);
          }}
          onFermer={() => setReglagesOuverts(false)}
          mouvementReduit={mouvementReduit}
          imposeParSysteme={systemeReduit}
          onMouvementReduit={(oui) => changerReglage({ mouvementReduit: oui })}
          sons={reglages.sons}
          onSons={(oui) => changerReglage({ sons: oui })}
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
        <NidClavier ouvert={nidOuvert} onToucher={() => ouvrirNid(null)} />
        <ChoixCochons
          ferme={ferme}
          selectionId={selectionId}
          cochonConseille={cochonConseille}
          onChoisir={basculerCochon}
        />
      </div>

      {/* Tous les messages en haut, sous les boutons de coin (règle de Fabio) : la bulle de
          Piquou, puis la réaction au dernier geste, empilées sans se chevaucher. */}
      <div className="zone zone-messages">
        {bilan && !aideOuverte && (
          <CarteAbsence
            bilan={bilan}
            onFermer={() => {
              setBilan(null);
              setSalue(false);
            }}
          />
        )}
        <BullePiquou
          texte={annonce?.texte ?? texteDuCactus(ferme, salue)}
          visible={(bulle.ouverte || annonce !== null) && !aideOuverte && !bilan}
          onFermer={fermerBulle}
        />
        <p
          className={reaction ? 'reaction visible' : 'reaction'}
          role="status"
          aria-label={TI.reaction}
        >
          {reaction?.texte}
        </p>
      </div>

      {/* Place réservée : quêtes (J3), au milieu du bord gauche. */}
      <div className="zone zone-quetes place" aria-hidden="true" />

      <div className={coin(false, 'bas-gauche')}>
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

      <div className={coin(plusOuvert, 'bas-droite')}>
        <MenuPlus
          ouvert={plusOuvert}
          onBasculer={() => {
            setPlusOuvert((o) => !o);
            setReglagesOuverts(false);
            setAideOuverte(false);
            setMenuNid(null);
          }}
          onEntree={(entree) => {
            setPlusOuvert(false);
            if (entree === 'carnet') {
              setSelectionId(null);
              setAideOuverte(false);
              setCarnet(pagesNouvelles(ferme, lireVues(lireStockage(stockage, CLE_CARNET_VU))));
              return;
            }
            setAideOuverte(false);
            dire(TEXTES.cactus.bientot);
          }}
        />
      </div>

      {cochon && !dialogue && (
        <MenuCochon
          key={cochon.id}
          ref={poserMenu}
          cochon={cochon}
          ferme={ferme}
          bebe={!estAdulte(cochon, maintenant)}
          auNid={auNid}
          conseille={boutonMenuConseille}
          onNourrir={nourrir}
          onEau={() => lancer({ type: 'eau', cochonId: cochon.id }, TI.animations.eau)}
          onCalin={() => lancer({ type: 'calin', cochonId: cochon.id }, TI.animations.calin)}
          onNommer={
            neALaFerme ? () => setDialogue({ type: 'nom', cochonId: cochon.id }) : undefined
          }
          onPerou={
            neALaFerme && cabanePleine && !auNid
              ? () => setDialogue({ type: 'perou', cochonId: cochon.id })
              : undefined
          }
        />
      )}

      {nidOuvert && actionsDuNid.length > 0 && !defi && (
        <MenuNid
          ref={poserMenuNid}
          actions={actionsDuNid}
          apparence={apparenceNid(ferme)}
          onAction={actionNid}
        />
      )}

      {dialogue?.type === 'nom' && cochonDialogue && (
        <DialogueNom
          cochon={cochonDialogue}
          ferme={ferme}
          onAnnuler={() => setDialogue(null)}
          onValider={(nom) => {
            setDialogue(null);
            lancer({ type: 'nommer', cochonId: cochonDialogue.id, nom }, TI.animations.naissance);
          }}
        />
      )}
      {dialogue?.type === 'perou' && cochonDialogue && (
        <DialoguePerou
          cochon={cochonDialogue}
          onAnnuler={() => setDialogue(null)}
          onPartir={() => {
            setDialogue(null);
            setSelectionId(null);
            lancer({ type: 'perou', cochonId: cochonDialogue.id }, TI.emojis.perou);
          }}
        />
      )}

      {carnet && (
        <Carnet ferme={ferme} maintenant={maintenant} nouvelles={carnet} onFermer={fermerCarnet} />
      )}

      {defi && (
        <MiniDefi
          key={defi.graine}
          id={defi.id}
          graine={defi.graine}
          onFini={finDuDefi}
          mouvementReduit={mouvementReduit}
        />
      )}
    </main>
  );
}
