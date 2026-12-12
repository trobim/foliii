import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { Canvas } from '@react-three/fiber';
import {
  ACHATS,
  GRILLE,
  SOINS,
  TEXTES,
  TEXTES_MARCHE,
  type AchatId,
  type Nourriture,
  type ObjetId,
  type Rotation,
  type TypeId,
  type VillageoisId,
} from '@foliii/content';
import {
  actionsCochon,
  actionsNid,
  capaciteCabane,
  etatAchat,
  messageCommande,
  niveauDe,
  peutServir,
  prixDe,
  queteATerminer,
  queteEnCours,
  recompenseCommande,
  villageoisALaBarriere,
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
  envieDe,
  casesPossibles,
  objetsPresents,
  verifierPose,
  type CaseFerme,
  type Pose,
} from '@foliii/game-core';
import { choisirMiniDefi, MiniDefi, type MiniDefiId } from '../minigames';
import { FOV_PRAIRIE } from '../scene/CameraLibre';
import { nidEnScene } from '../scene/nidScene';
import { marcheEnScene, type AchatEmplacement } from '../scene/marcheScene';
import { DUREE_DEPART_MS } from '../scene/marchePlan';
import {
  Prairie,
  type CochonEnScene,
  type DepartEnScene,
  type PositionEcran,
} from '../scene/Prairie';
import { CarteAbsence } from './Absence';
import { Admin } from './Admin';
import { Avis } from './Avis';
import { ChoixFerme } from './ChoixFerme';
import { Compte } from './Compte';
import { EcranAccueil, PageConnexion } from './Accueil';
import { essaiSansCompte } from './compte';
import { Cadrage } from './Cadrage';
import { Carnet } from './Carnet';
import { CLE_CARNET_VU, lireVues, pagesNouvelles } from './carnet';
import { DialogueNom, DialoguePerou } from './Dialogues';
import { IconeRecentrer } from './Icones';
import {
  CabaneClavier,
  ChoixCochons,
  EmplacementsClavier,
  NidClavier,
  VillageoisClavier,
} from './Jetons';
import { BandeauCommande, CarteAchat, CarteConfier } from './MarcheCartes';
import { actionsCabane, MenuCabane, type ActionCabane, evolutionCabane } from './MenuCabane';
import { BarreNiveau } from './BarreNiveau';
import { MenuCochon, placerMenu, type BoutonMenu, CONCENTRATION, ZONE_ACTIVE } from './MenuCochon';
import { MenuNid, placerMenuNid } from './MenuNid';
import { MenuPlus } from './MenuPlus';
import { useMouvementReduit } from './mouvementReduit';
import { PastillePieces } from './PastillePieces';
import { BullePiquou, Piquou } from './Piquou';
import { Reglages } from './Reglages';
import { activerSons, jouer, sonDeLAction, sonDesEvenements } from './sons';
import { refAvecSortie } from './sortieDouce';
import type { Stockage } from './sauvegarde';
import { remplir, TI } from './textes';
import { useFerme } from './useFerme';
import {
  ancrage,
  caseVoisine,
  centreEmprise,
  CLE_ASTUCE_PLACEMENT,
  coinVise,
  memeCase,
  rotationSuivante,
  texteRefus,
  TP,
  type Ancrage,
} from './deplacement';
import { GestePlacement, type PointSol } from './GestePlacement';
import { BarrePlacement, PlacementClavier } from './Placement';
import type { AnnonceSynchro } from './synchro';

/** Le « click » d'un toucher court arrive dans ce délai après le lever du doigt (ms). */
const ATTENTE_CLIC_MS = 150;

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

/** Un cochon d'Inde confié qui part avec son villageois, gardé DUREE_DEPART_MS pour la scène. */
type Depart = DepartEnScene & { fin: number };

interface ReglagesJoueur {
  mouvementReduit: boolean;
  /** J2+ : sons activés (oui par défaut). */
  sons: boolean;
}

type Animations = Record<string, { emoji: string; n: number }>;

/**
 * Placement libre : l'objet qu'on déplace. `glisse` : le doigt le tient ; sinon il est « posé
 * mais ajustable » (`ajuste` : boutons Tourner et OK, on peut encore le reprendre). `coin` est la
 * case visée (pendant le glissé ou au clavier), `origine` la pose d'avant (Échap y revient).
 */
interface EtatDeplacement {
  objet: ObjetId;
  rotation: Rotation;
  coin: CaseFerme | null;
  origine: Pose;
  glisse: boolean;
  ajuste: boolean;
  ancre: Ancrage;
  /** Ouvert au clavier (le focus va sur Tourner). */
  clavier: boolean;
  /** Compteur de secousses du bouton Tourner (aucune rotation ne va). */
  secousse: number;
}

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
  const [reaction, setReaction] = useState<{ texte: string; n: number } | null>(null);
  /** J2+ : la carte « Pendant ton absence », montrée à l'ouverture jusqu'au premier toucher. */
  const [bilan, setBilan] = useState<BilanAbsence | null>(null);
  const reagir = useCallback(
    (texte: string) => setReaction((avant) => ({ texte, n: (avant?.n ?? 0) + 1 })),
    [],
  );
  /**
   * Ce que Piquou annonce. Les arrivées de villageois et les envies, fréquentes, ne font pas
   * parler Piquou : la scène les montre (villageois et bulle de commande, icône d'envie), et ses
   * quêtes « premiers pas » apprennent à s'en servir. « À demain ! » est discret (ligne de
   * réaction). Niveaux gagnés, quêtes finies, cartes postales : toujours annoncés.
   * Une nouvelle montrée pendant le bilan d'absence lui fait laisser la place.
   */
  const annoncer = useCallback(
    (evenements: Evenement[]) => {
      const textes: string[] = [];
      for (const e of evenements) {
        if (e.type === 'villageoisArrive' || e.type === 'enviePropose') continue;
        setBilan(null);
        if (e.type === 'villageoisParti') reagir(texteDe(e.message));
        else textes.push(texteDe(e.message));
      }
      if (textes.length > 0) dire(...textes);
      jouer(sonDesEvenements(evenements));
    },
    [dire, reagir],
  );
  // J4 : la synchro du compte parle par Piquou (conflit, session expirée).
  const annoncerSynchro = useCallback(
    (a: AnnonceSynchro) => dire(TEXTES.compte.erreurs[a]),
    [dire],
  );
  const { ferme, faire, maintenant, compte, fermeLocale } = useFerme(
    stockage,
    annoncer,
    setBilan,
    annoncerSynchro,
  );
  /**
   * Écran d'accueil (chargement de la ferme), puis page de connexion tant qu'aucun compte n'est
   * ouvert sur l'appareil : sans compte, on ne joue pas (décision de Fabio, 12 décembre 2026).
   * Les parcours automatiques du jeu sautent les deux (voir `essaiSansCompte`).
   */
  const [essai] = useState(() => essaiSansCompte(stockage));
  const [accueil, setAccueil] = useState(!essai);
  const connexion = !essai && !accueil && compte.joueur === null;
  /** J4 : carte du compte, de l'avis ou page d'administration (ouvertes depuis Réglages). */
  const [carteCompte, setCarteCompte] = useState<'compte' | 'avis' | 'admin' | null>(null);
  // Aucun cochon d'Inde choisi au départ : choisir = ouvrir son menu.
  const [selectionId, setSelectionId] = useState<string | null>(null);
  const [salue, setSalue] = useState(true);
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
  /** J3 : mode « confier » (villageois touché : on touche ensuite le cochon d'Inde à lui confier). */
  const [confier, setConfier] = useState<VillageoisId | null>(null);
  /** J3 : carte « Confier Biscotte à Mamie Rose ? » Oui / Non. */
  const [confirmation, setConfirmation] = useState<{
    villageoisId: VillageoisId;
    cochonId: string;
  } | null>(null);
  /** J3 : carte d'achat ouverte (emplacement touché, ou « Agrandir » de la cabane). */
  const [achatOuvert, setAchatOuvert] = useState<AchatId | null>(null);
  /** J3 : menu en cercle de la cabane (Nettoyer, Agrandir), ouvert là où on l'a touchée. */
  const [menuCabane, setMenuCabane] = useState<{ point: { x: number; y: number } | null } | null>(
    null,
  );
  const cabaneOuverte = menuCabane !== null;
  /** J3 : cochons d'Inde confiés en train de partir (scène). */
  const [departs, setDeparts] = useState<Depart[]>([]);
  /** J3 : compteur de sauts de joie par cochon d'Inde (envie satisfaite). */
  const [joie, setJoie] = useState<Record<string, number>>({});
  /** Carnet ouvert, avec les pages nouvelles depuis la dernière visite (figées à l'ouverture). */
  const [carnet, setCarnet] = useState<ReadonlySet<TypeId> | null>(null);
  const systemeReduit = useMouvementReduit();
  const [reglages, setReglages] = useState(() => lireReglages(stockage));
  const choixReduit = reglages.mouvementReduit;
  const mouvementReduit = systemeReduit || choixReduit;
  useEffect(() => {
    activerSons(reglages.sons);
  }, [reglages.sons]);

  // Bulle de Piquou : montrée d'elle-même au chargement, puis repliée seule quelques secondes
  // plus tard. Piquou parle peu (demande de Fabio, 12 décembre 2026) : un conseil ne rouvre la
  // bulle que s'il annonce un NOUVEAU genre de besoin (soif, faim, cabane sale, tristesse) ; ni
  // le passage d'un cochon d'Inde à l'autre, ni le retour au calme ne le font parler. Les barres
  // au-dessus des cochons montrent le reste, et toucher Piquou donne le conseil du moment.
  const conseil = conseilDuCactus(ferme);
  const cleConseil = conseil.cle;
  const [bulle, setBulle] = useState({ ouverte: true, n: 0, cle: cleConseil });
  if (bulle.cle !== cleConseil) {
    const parle = cleConseil !== 'toutVaBien';
    setBulle((b) => ({
      ouverte: parle || b.ouverte,
      n: parle ? b.n + 1 : b.n,
      cle: cleConseil,
    }));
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

  // Un départ reste DUREE_DEPART_MS dans la scène, puis s'en va.
  const prochaineFin = departs.length > 0 ? Math.min(...departs.map((d) => d.fin)) : null;
  useEffect(() => {
    if (prochaineFin === null) return;
    const id = window.setTimeout(
      () => setDeparts((d) => d.filter((x) => x.fin > Date.now())),
      Math.max(0, prochaineFin - Date.now()),
    );
    return () => window.clearTimeout(id);
  }, [prochaineFin]);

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
  const pointCabane = menuCabane?.point ?? null;
  const poserMenuCabane = useMemo(
    () =>
      refAvecSortie((el) => {
        placerMenuNid(el, pointCabane);
      }),
    [pointCabane],
  );
  /** Retient où le doigt s'est posé (pour ouvrir le menu du nid à cet endroit). */
  const retenirAppui = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    dernierAppui.current = { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  /**
   * Appui sur le sol ou hors de tout : ferme les menus (cochon, nid, cabane, « + »), les réglages
   * et l'aide, et annule le mode confier.
   */
  const fermerMenu = useCallback(() => {
    setBilan(null);
    setSelectionId(null);
    setMenuNid(null);
    setMenuCabane(null);
    setConfier(null);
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
      // Mode confier : toucher un cochon d'Inde ouvre la confirmation (ou un refus gentil).
      if (id !== null && confier && cochons.some((c) => c.id === id)) {
        const verdict = peutServir(ferme, id);
        if (verdict.ok) setConfirmation({ villageoisId: confier, cochonId: id });
        else reagir(texteDe(verdict.message));
        return;
      }
      if (id === null || id === selectionId) {
        fermerMenu();
        return;
      }
      if (cochons.some((c) => c.id === id)) {
        setBilan(null);
        setSelectionId(id);
        setMenuNid(null);
        setMenuCabane(null);
        setPlusOuvert(false);
        setReglagesOuverts(false);
        setAideOuverte(false);
      }
    },
    [cochons, confier, ferme, fermerMenu, reagir, selectionId],
  );

  /** Choix au clavier : un appui ouvre le menu de ce cochon d'Inde, un second le referme. */
  const basculerCochon = (id: string) => surSelection(id);

  // Échap ferme ce qui est ouvert (clavier, PC).
  const enDeplacement = useRef(false);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Déplacement d'un objet : Échap le gère lui-même (retour à la pose d'avant).
      if (enDeplacement.current) return;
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
      if (carteCompte) {
        setCarteCompte(null);
        return;
      }
      // Une carte du marché se ferme seule (le mode confier continue après « Non »).
      if (confirmation) {
        setConfirmation(null);
        return;
      }
      if (achatOuvert) {
        setAchatOuvert(null);
        return;
      }
      setSelectionId(null);
      setMenuNid(null);
      setMenuCabane(null);
      setConfier(null);
      setPlusOuvert(false);
      setReglagesOuverts(false);
      setAideOuverte(false);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [defi, dialogue, carnet, fermerCarnet, carteCompte, confirmation, achatOuvert]);

  const cochon = cochons.find((c) => c.id === selectionId) ?? null;

  function lancer(action: Action, emoji: string) {
    const r = faire(action);
    setSalue(false);
    setBilan(null);
    reagir(texteDe(r.message));
    jouer(sonDeLAction(action, r));
    if (!r.ok) return;
    // Envie satisfaite : saut de joie (« popcorning ») dans la scène.
    const enJoie = r.message.groupe === 'marche' && r.message.cle === 'envies.satisfaite';
    if (enJoie && r.cochonId) {
      const id = r.cochonId;
      setJoie((j) => ({ ...j, [id]: (j[id] ?? 0) + 1 }));
    }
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
    envie: envieDe(ferme, c.id, maintenant)?.nourriture ?? null,
    joie: joie[c.id],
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
    reagir(texteDe(r.message));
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
  const cabanePleine = cochons.length >= capaciteCabane(ferme);

  const cochonDialogue = dialogue ? cochons.find((c) => c.id === dialogue.cochonId) : undefined;

  /** Nettoyer (menu de la cabane, ou au clavier) : nettoie et referme le menu ouvert. */
  const nettoyer = () => {
    setSelectionId(null);
    setMenuCabane(null);
    lancer({ type: 'nettoyer' }, TI.animations.nettoyer);
  };

  /* ---------- J3 : marché, achats, quêtes ---------- */

  /** Prochaine évolution de la cabane (une à la fois : agrandie, à étage, manoir) ; null au max. */
  const evolution = evolutionCabane(ferme);
  const actionsDeLaCabane = actionsCabane(evolution);

  /** Toucher la cabane dans la scène : son menu (Nettoyer, Agrandir) ; un second toucher le ferme. */
  const toucherCabane = () => {
    if (cabaneOuverte) {
      setMenuCabane(null);
      return;
    }
    fermerMenu();
    setSalue(false);
    setMenuCabane({ point: dernierAppui.current });
  };

  const actionCabane = (action: ActionCabane) => {
    setMenuCabane(null);
    if (action === 'nettoyer') nettoyer();
    else if (evolution) setAchatOuvert(evolution.achat.id);
  };

  /** Moment (performance.now) du dernier toucher d'emplacement (l'astuce ne s'y ajoute pas). */
  const dernierEmplacement = useRef(Number.NEGATIVE_INFINITY);
  /** Toucher un emplacement (mangeoire, abreuvoir), dans tous ses états : sa carte d'achat. */
  const toucherEmplacement = (achat: AchatEmplacement) => {
    dernierEmplacement.current = performance.now();
    fermerMenu();
    setSalue(false);
    setAchatOuvert(achat);
  };

  const acheterOuvert = () => {
    if (!achatOuvert) return;
    const r = faire({ type: 'acheter', achat: achatOuvert });
    setAchatOuvert(null);
    reagir(texteDe(r.message));
    // Premier objet acheté : on peut le déplacer (astuce de Piquou, une seule fois).
    if (r.ok && achatOuvert !== 'cabane') direAstuce();
  };

  /** Toucher un villageois : sa commande en haut et le mode confier ; le retoucher l'annule. */
  const toucherVillageois = (id: VillageoisId) => {
    if (confier === id) {
      setConfier(null);
      return;
    }
    fermerMenu();
    setSalue(false);
    setConfier(id);
  };

  const villageois = villageoisALaBarriere(ferme);
  const villageoisActif = villageois.find((v) => v.id === confier) ?? null;
  // Le villageois est reparti (« À demain ! ») pendant le mode confier : on en sort.
  if (confier && !villageoisActif) setConfier(null);
  const commandeActive = villageoisActif ? messageCommande(ferme, villageoisActif.id) : null;

  const cochonAConfier = confirmation
    ? (cochons.find((c) => c.id === confirmation.cochonId) ?? null)
    : null;
  const prenomConfirmation = confirmation
    ? (villageois.find((v) => v.id === confirmation.villageoisId)?.prenom ?? null)
    : null;
  // Le cochon d'Inde ou le villageois n'est plus là : la carte se ferme d'elle-même.
  if (confirmation && (!cochonAConfier || !prenomConfirmation)) setConfirmation(null);

  /** « Oui » : le cochon d'Inde part avec le villageois (scène), les pièces comptent. */
  const confierOui = () => {
    if (!confirmation || !cochonAConfier) return;
    // Taille notée avant l'action : le cochon d'Inde quitte la ferme dans ce même rendu.
    const taille = tailleCochon(cochonAConfier, heureDeLAppui());
    const r = faire({ type: 'servirVillageois', ...confirmation });
    setConfirmation(null);
    setConfier(null);
    setSelectionId(null);
    setSalue(false);
    reagir(texteDe(r.message));
    if (!r.ok) return;
    const depart: Depart = {
      cochonId: cochonAConfier.id,
      type: cochonAConfier.type,
      villageoisId: confirmation.villageoisId,
      taille,
      fin: heureDeLAppui() + DUREE_DEPART_MS,
    };
    setDeparts((d) => [...d.filter((x) => x.cochonId !== depart.cochonId), depart]);
  };

  /** « Non » : rien ne part, on reste en mode confier pour en choisir un autre. */
  const confierNon = () => {
    if (cochonAConfier) reagir(remplir(TEXTES_MARCHE.confier.non, { nom: cochonAConfier.nom }));
    setConfirmation(null);
  };

  /** Récompense de la quête finie : « Bravo ! +n pièces », puis la quête suivante. */
  const recompenseQuete = () => {
    const r = faire({ type: 'recompenseQuete' });
    setSalue(false);
    setAideOuverte(false);
    if (r.ok) {
      // « Quête finie ! Viens me voir… » encore en attente n'a plus de sens : la récompense passe
      // devant, sans attendre la fin de cette annonce.
      setAnnonces((file) => file.filter((a) => a.texte !== TEXTES_MARCHE.quetes.finie));
      dire(texteDe(r.message));
    } else reagir(texteDe(r.message));
  };

  const ouvrirAide = () => {
    // Une quête finie : le toucher donne la récompense (la carte s'ouvrira au toucher suivant).
    if (queteATerminer(ferme)) {
      recompenseQuete();
      return;
    }
    setAideOuverte(true);
    // La carte prend la place du haut : la réaction en cours s'efface.
    setReaction(null);
    setPlusOuvert(false);
    setReglagesOuverts(false);
    setSelectionId(null);
    setMenuNid(null);
    setMenuCabane(null);
    setConfier(null);
  };

  const nourrir = (x: Nourriture) => {
    if (cochon) lancer({ type: 'nourrir', cochonId: cochon.id, nourriture: x.id }, x.emoji);
  };

  /* ---------- J3 : placement libre des objets (appui long, glisser, Tourner, OK) ---------- */

  const [deplacement, setEtatDeplacement] = useState<EtatDeplacement | null>(null);
  /**
   * Copie tenue à jour tout de suite : un lâcher qui suit de près le dernier mouvement du doigt
   * (même image) lit la bonne case, sans attendre le rendu.
   */
  const refDeplacement = useRef<EtatDeplacement | null>(null);
  const setDeplacement = useCallback((suite: EtatDeplacement | null) => {
    refDeplacement.current = suite;
    setEtatDeplacement(suite);
  }, []);
  const presents = useMemo(() => objetsPresents(ferme), [ferme]);
  // L'objet a disparu (remplacé par un achat) : le mode se ferme.
  if (deplacement && !presents.includes(deplacement.objet)) setEtatDeplacement(null);
  useLayoutEffect(() => {
    if (deplacement === null) refDeplacement.current = null;
  }, [deplacement]);

  /** « Appui long pour déplacer. » : une seule fois sur cet appareil (bulle de Piquou). */
  const astuceDite = () => lireStockage(stockage, CLE_ASTUCE_PLACEMENT) !== null;
  const retenirAstuce = () => {
    try {
      stockage.setItem(CLE_ASTUCE_PLACEMENT, '1');
    } catch {
      // Stockage refusé : l'astuce pourra revenir, rien de grave.
    }
  };
  const direAstuce = () => {
    if (astuceDite()) return;
    retenirAstuce();
    dire(TP.astuce);
  };

  /** Pose l'objet (et sauvegarde) si la pose change ; rend vrai si elle est acceptée. */
  const poserObjet = (objet: ObjetId, coin: CaseFerme, rotation: Rotation): boolean => {
    const ici = ferme.disposition[objet];
    if (ici.i === coin.i && ici.j === coin.j && ici.rotation === rotation) return true;
    const r = faire({ type: 'deplacerObjet', objet, vers: coin, rotation });
    return r.ok;
  };

  /** Appui long sur un objet (ou reprise de l'objet choisi) : il se soulève et suit le doigt. */
  const soulever = (objet: ObjetId, sol: PointSol) => {
    const ici = ferme.disposition[objet];
    // Le joueur a trouvé le geste : l'astuce n'a plus besoin d'être dite.
    if (!astuceDite()) retenirAstuce();
    const meme = deplacement?.objet === objet;
    if (!meme) {
      fermerMenu();
      setAchatOuvert(null);
      setSalue(false);
    }
    const d = refDeplacement.current;
    setDeplacement({
      objet,
      rotation: ici.rotation,
      coin: { i: ici.i, j: ici.j },
      origine: d?.objet === objet ? d.origine : ici,
      glisse: true,
      ajuste: d?.objet === objet ? d.ajuste : false,
      ancre: ancrage(objet, ici, sol),
      clavier: false,
      secousse: d?.objet === objet ? d.secousse : 0,
    });
  };

  const viser = (sol: PointSol | null) => {
    const d = refDeplacement.current;
    if (!d?.glisse) return;
    const coin = coinVise(d.objet, d.rotation, d.ancre, sol);
    if (!memeCase(coin, d.coin)) setDeplacement({ ...d, coin });
  };

  /** Lâcher : posé et sauvegardé sur une case acceptée (l'objet reste choisi), sinon il revient. */
  const lacher = () => {
    const deplacement = refDeplacement.current;
    if (!deplacement) return;
    const { objet, rotation, coin } = deplacement;
    const ici = ferme.disposition[objet];
    const accepte = coin !== null && verifierPose(ferme, objet, coin, rotation).ok;
    if (accepte && coin) {
      const bouge = coin.i !== ici.i || coin.j !== ici.j || rotation !== ici.rotation;
      if (bouge) {
        const r = faire({ type: 'deplacerObjet', objet, vers: coin, rotation });
        reagir(texteDe(r.message));
      }
      setDeplacement({ ...deplacement, coin, glisse: false, ajuste: true });
      return;
    }
    reagir(texteRefus(ferme, objet, coin, rotation));
    const retour = { i: ici.i, j: ici.j };
    setDeplacement(
      deplacement.ajuste
        ? { ...deplacement, coin: retour, rotation: ici.rotation, glisse: false }
        : null,
    );
  };

  /** Le navigateur a annulé le doigt : l'objet revient à sa place. */
  const annulerGlisse = () => {
    const d = refDeplacement.current;
    if (!d) return;
    const ici = ferme.disposition[d.objet];
    setDeplacement(
      d.ajuste
        ? { ...d, coin: { i: ici.i, j: ici.j }, rotation: ici.rotation, glisse: false }
        : null,
    );
  };

  /** Tourner : le quart de tour suivant qui va ici (sauvegardé), sinon petite secousse. */
  const tourner = () => {
    if (!deplacement || deplacement.glisse) return;
    const { objet, rotation } = deplacement;
    const ici = ferme.disposition[objet];
    const coin =
      deplacement.coin && verifierPose(ferme, objet, deplacement.coin, rotation).ok
        ? deplacement.coin
        : { i: ici.i, j: ici.j };
    const suivante = rotationSuivante(ferme, objet, coin, rotation);
    if (suivante === null || !poserObjet(objet, coin, suivante)) {
      reagir(TP.bloque);
      setDeplacement({ ...deplacement, secousse: deplacement.secousse + 1 });
      return;
    }
    setDeplacement({ ...deplacement, coin, rotation: suivante });
  };

  /** OK (ou toucher ailleurs) : fini. Une case visée refusée (clavier) : l'objet reste à sa place. */
  const validerDeplacement = () => {
    if (!deplacement) return;
    const { objet, coin, rotation } = deplacement;
    if (coin && !verifierPose(ferme, objet, coin, rotation).ok) {
      reagir(texteRefus(ferme, objet, coin, rotation));
    }
    setDeplacement(null);
  };

  /** Échap : retour à la pose d'avant l'ouverture du mode. */
  const annulerDeplacement = () => {
    if (!deplacement) return;
    const { objet, origine } = deplacement;
    poserObjet(objet, { i: origine.i, j: origine.j }, origine.rotation);
    setDeplacement(null);
  };

  /** Jeton clavier « Déplacer… » : l'objet choisi, posé mais ajustable. */
  const choisirAuClavier = (objet: ObjetId) => {
    if (deplacement?.objet === objet) {
      validerDeplacement();
      return;
    }
    const ici = ferme.disposition[objet];
    fermerMenu();
    setSalue(false);
    retenirAstuce();
    setDeplacement({
      objet,
      rotation: ici.rotation,
      coin: { i: ici.i, j: ici.j },
      origine: ici,
      glisse: false,
      ajuste: true,
      ancre: { dx: 0, dz: 0 },
      clavier: true,
      secousse: 0,
    });
  };

  /** Flèches : une case (sauvegardée si elle va, sinon montrée en rouge). */
  const bougerAuClavier = (touche: string) => {
    if (!deplacement || deplacement.glisse) return false;
    const { objet, rotation } = deplacement;
    const ici = ferme.disposition[objet];
    const voisine = caseVoisine(deplacement.coin ?? ici, touche);
    if (!voisine) return false;
    if (
      voisine.i < 0 ||
      voisine.j < 0 ||
      voisine.i >= GRILLE.colonnes ||
      voisine.j >= GRILLE.rangees
    )
      return true;
    if (verifierPose(ferme, objet, voisine, rotation).ok) poserObjet(objet, voisine, rotation);
    setDeplacement({ ...deplacement, coin: voisine });
    return true;
  };

  // Clavier du mode : flèches, R (Tourner), Entrée (OK), Échap (annuler).
  const toucheDeplacement = useRef<(e: KeyboardEvent) => void>(() => undefined);
  const gererToucheDeplacement = (e: KeyboardEvent) => {
    if (!deplacement) return;
    const cible = e.target as HTMLElement | null;
    const surBouton = cible?.tagName === 'BUTTON' || cible?.tagName === 'INPUT';
    if (e.key === 'Escape') {
      e.preventDefault();
      annulerDeplacement();
    } else if (e.key === 'Enter' && !surBouton) {
      e.preventDefault();
      validerDeplacement();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      tourner();
    } else if (bougerAuClavier(e.key)) {
      e.preventDefault();
    }
  };
  useLayoutEffect(() => {
    toucheDeplacement.current = gererToucheDeplacement;
  });
  const modeDeplacement = deplacement !== null;
  useEffect(() => {
    enDeplacement.current = modeDeplacement;
  }, [modeDeplacement]);
  useEffect(() => {
    if (!modeDeplacement) return;
    const touche = (e: KeyboardEvent) => toucheDeplacement.current(e);
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [modeDeplacement]);

  /**
   * Toucher court sur un objet : l'astuce, une fois. Le toucher garde son rôle : s'il ouvre la
   * carte d'achat d'un emplacement (posé sur le foin, la gamelle ou le biberon avant l'achat, puis
   * sur l'objet acheté), l'astuce attend (elle viendra après le premier achat).
   */
  const toucherObjet = () => {
    if (astuceDite()) return;
    window.setTimeout(() => {
      if (performance.now() - dernierEmplacement.current > ATTENTE_CLIC_MS) direAstuce();
    }, ATTENTE_CLIC_MS);
  };

  // Ce que la scène montre : l'objet levé, la case visée (verte ou rouge) et les cases possibles.
  const objetDeplace = deplacement?.objet ?? null;
  const rotationDeplacee = deplacement?.rotation ?? 0;
  const { disposition, achats } = ferme;
  const possibles = useMemo(
    () => (objetDeplace === null ? [] : casesPossibles(ferme, objetDeplace, rotationDeplacee)),
    // Recalculées seulement quand la disposition, les achats, l'objet ou sa rotation changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disposition, achats, objetDeplace, rotationDeplacee],
  );
  const deplacementScene = deplacement
    ? {
        objet: deplacement.objet,
        rotation: deplacement.rotation,
        coin: deplacement.coin,
        valide:
          deplacement.coin !== null &&
          verifierPose(ferme, deplacement.objet, deplacement.coin, deplacement.rotation).ok,
        possibles,
      }
    : null;
  const refBarre = useRef<HTMLDivElement>(null);
  const centreBarre =
    deplacement && !deplacement.glisse
      ? centreEmprise(deplacement.objet, {
          ...(deplacement.coin ?? ferme.disposition[deplacement.objet]),
          rotation: deplacement.rotation,
        })
      : null;
  /** Pas de geste de déplacement derrière une carte, un dialogue, le carnet ou un mini-défi. */
  const gesteActif =
    !defi &&
    !dialogue &&
    carnet === null &&
    carteCompte === null &&
    compte.choix === null &&
    !confirmation &&
    !achatOuvert;

  /** Fiche d'un cochon d'Inde, menu du nid ou de la cabane ouverts (menus posés dans la scène). */
  const menuScene =
    (cochon !== null && !dialogue) ||
    (nidOuvert && actionsDuNid.length > 0 && !defi) ||
    cabaneOuverte ||
    deplacement !== null;
  /** Un menu est ouvert : mode concentration. Tout nouveau menu ou panneau s'ajoute ici. */
  const menuOuvert =
    menuScene ||
    reglagesOuverts ||
    plusOuvert ||
    aideOuverte ||
    carnet !== null ||
    carteCompte !== null ||
    compte.choix !== null ||
    accueil ||
    connexion;

  /** J4 : ouvre une carte du compte depuis Réglages (le panneau se replie derrière elle). */
  const ouvrirCarteCompte = (carte: 'compte' | 'avis' | 'admin') => {
    fermerMenu();
    setCarteCompte(carte);
  };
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
      // Pour les tests : l'objet déplacé, la case visée, sa rotation et si la pose va.
      data-deplacement={
        deplacementScene
          ? `${deplacementScene.objet} ${deplacementScene.coin ? `${deplacementScene.coin.i},${deplacementScene.coin.j}` : 'hors'} ${deplacementScene.rotation} ${deplacementScene.valide ? 'valide' : 'refuse'}`
          : undefined
      }
    >
      <Canvas
        className="scene"
        shadows="percentage"
        // Jeu léger : le carnet et les mini-défis couvrent toute la ferme, la 3D se met en pause
        // derrière eux (dernière image gardée, redessinée seulement si l'écran change de taille).
        frameloop={carnet || defi ? 'demand' : 'always'}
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
          onCabane={toucherCabane}
          immobileId={selectionId}
          onPositionEcran={surPosition}
          recentrer={recentrer}
          mouvementReduit={mouvementReduit}
          nid={nid}
          onToucherNid={toucherNid}
          marche={marcheEnScene(ferme)}
          departs={departs}
          onToucherVillageois={toucherVillageois}
          onToucherEmplacement={toucherEmplacement}
          deplacement={deplacementScene}
        />
        <GestePlacement
          actif={gesteActif}
          presents={presents}
          disposition={ferme.disposition}
          choisi={deplacement?.ajuste ? deplacement.objet : null}
          onSoulever={soulever}
          onViser={viser}
          onLacher={lacher}
          onAnnuler={annulerGlisse}
          onToucherCourt={toucherObjet}
          onToucherAilleurs={validerDeplacement}
          boutons={refBarre}
          centreBoutons={centreBarre}
        />
      </Canvas>

      {/* Titre pour les lecteurs d'écran : à l'œil, la ferme suffit. */}
      <h1 className="masque">{TI.titre}</h1>

      <div className={coin(false, 'haut-gauche')}>
        {/* Une seule ligne fine et discrète en haut (demande de Fabio) : niveau, XP, pièces. */}
        <div className="barre-progres" data-testid="barre-progres" data-evite-menu="">
          <BarreNiveau niveau={niveauDe(ferme.xp)} />
          <PastillePieces pieces={ferme.pieces} mouvementReduit={mouvementReduit} />
        </div>
      </div>

      <div className={coin(reglagesOuverts, 'haut-droite')}>
        <Reglages
          ouvert={reglagesOuverts}
          onBasculer={() => {
            setReglagesOuverts((o) => !o);
            setPlusOuvert(false);
            setAideOuverte(false);
            setMenuNid(null);
            setMenuCabane(null);
            setConfier(null);
          }}
          onFermer={() => setReglagesOuverts(false)}
          mouvementReduit={mouvementReduit}
          imposeParSysteme={systemeReduit}
          onMouvementReduit={(oui) => changerReglage({ mouvementReduit: oui })}
          sons={reglages.sons}
          onSons={(oui) => changerReglage({ sons: oui })}
          joueur={compte.joueur}
          sauvegarde={compte.etat}
          onCompte={() => ouvrirCarteCompte('compte')}
          onAvis={() => ouvrirCarteCompte('avis')}
          onAdmin={() => ouvrirCarteCompte('admin')}
          onSortir={() => {
            // Compte obligatoire : la ferme reste dans le compte, l'appareil repart à neuf.
            compte.sortir({ viderAppareil: !essai });
            setReglagesOuverts(false);
            dire(TEXTES.compte.bienvenue.sortie);
          }}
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
          agrandir={actionsDeLaCabane.includes('agrandir') ? evolution : null}
          onAgrandir={() => {
            if (!evolution) return;
            fermerMenu();
            setAchatOuvert(evolution.achat.id);
          }}
        />
        <NidClavier ouvert={nidOuvert} onToucher={() => ouvrirNid(null)} />
        <VillageoisClavier
          villageois={villageois}
          actifId={confier}
          onToucher={toucherVillageois}
        />
        <EmplacementsClavier onToucher={toucherEmplacement} />
        <PlacementClavier
          presents={presents}
          choisi={deplacement?.objet ?? null}
          onChoisir={choisirAuClavier}
        />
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
          // En mode confier, la commande passe avant le conseil (une annonce reste montrée).
          visible={
            (annonce !== null || (bulle.ouverte && !villageoisActif)) && !aideOuverte && !bilan
          }
          onFermer={fermerBulle}
        />
        {villageoisActif && commandeActive && (
          <BandeauCommande
            prenom={villageoisActif.prenom}
            commande={texteDe(commandeActive)}
            recompense={recompenseCommande(ferme, villageoisActif.id)}
            onAnnuler={() => setConfier(null)}
          />
        )}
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

      <div className={coin(aideOuverte, 'bas-gauche')}>
        {/* Piquou dans le coin (demande de Fabio) : sa carte s'ouvre vers le haut. */}
        <Piquou
          aideOuverte={aideOuverte}
          onAide={ouvrirAide}
          onFermerAide={() => setAideOuverte(false)}
          niveau={niveauDe(ferme.xp)}
          quete={queteEnCours(ferme)}
          badge={queteATerminer(ferme)}
          onRecompense={recompenseQuete}
          conseil={texteDuCactus(ferme, false)}
        />
      </div>

      <div className={coin(plusOuvert, 'bas-droite')}>
        {/* Recentrer au-dessus du « + » (demande de Fabio). */}
        <button
          type="button"
          className="bouton rond recentrer"
          data-evite-menu=""
          aria-label={TI.recentrer}
          onClick={() => setRecentrer((r) => r + 1)}
        >
          <IconeRecentrer />
        </button>
        <MenuPlus
          ouvert={plusOuvert}
          onBasculer={() => {
            setPlusOuvert((o) => !o);
            setReglagesOuverts(false);
            setAideOuverte(false);
            setMenuNid(null);
            setMenuCabane(null);
            setConfier(null);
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

      {deplacement?.ajuste && (
        <BarrePlacement
          ref={refBarre}
          objet={deplacement.objet}
          rotation={deplacement.rotation}
          coin={deplacement.coin}
          valide={deplacementScene?.valide ?? false}
          glisse={deplacement.glisse}
          secousse={deplacement.secousse}
          focus={deplacement.clavier}
          onTourner={tourner}
          onOk={validerDeplacement}
        />
      )}

      {cochon && !dialogue && (
        <MenuCochon
          key={cochon.id}
          ref={poserMenu}
          cochon={cochon}
          ferme={ferme}
          bebe={!estAdulte(cochon, maintenant)}
          auNid={auNid}
          // Le conseil de Piquou passe d'abord ; sinon l'envie du moment est mise en avant.
          conseille={
            boutonMenuConseille ?? envieDe(ferme, cochon.id, maintenant)?.nourriture ?? null
          }
          actions={actionsCochon(ferme, cochon.id)}
          onGarder={(garde) =>
            lancer({ type: 'garder', cochonId: cochon.id, garde }, TI.animations.calin)
          }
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

      {cabaneOuverte && (
        <MenuCabane
          ref={poserMenuCabane}
          actions={actionsDeLaCabane}
          agrandir={evolution}
          nettoyerConseille={boutonDuConseil === 'nettoyer'}
          onAction={actionCabane}
        />
      )}

      {confirmation && cochonAConfier && prenomConfirmation && (
        <CarteConfier
          nom={cochonAConfier.nom}
          prenom={prenomConfirmation}
          prix={prixDe(ferme, confirmation.villageoisId, cochonAConfier.id, maintenant)}
          onOui={confierOui}
          onNon={confierNon}
        />
      )}

      {achatOuvert && (
        <CarteAchat
          achat={ACHATS.find((a) => a.id === achatOuvert) ?? ACHATS[0]!}
          etat={etatAchat(ferme, achatOuvert)}
          onAcheter={acheterOuvert}
          onFermer={() => setAchatOuvert(null)}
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

      {carteCompte === 'compte' && (
        <Compte
          api={compte.api}
          fermeLocale={fermeLocale}
          onFermer={() => setCarteCompte(null)}
          onCree={(r) => {
            compte.compteCree(r.session, r.joueur, r.ferme, r.revision);
            setCarteCompte(null);
            dire(remplir(TEXTES.compte.bienvenue.creation, { pseudo: r.joueur.pseudo }));
          }}
          onEntre={(r) => {
            setCarteCompte(null);
            dire(remplir(TEXTES.compte.bienvenue.entree, { pseudo: r.joueur.pseudo }));
            void compte.compteEntre(r.session, r.joueur);
          }}
        />
      )}
      {carteCompte === 'avis' && (
        <Avis
          api={compte.api}
          onFermer={() => setCarteCompte(null)}
          onEnvoye={() => {
            setCarteCompte(null);
            dire(TEXTES.compte.avis.merci);
          }}
        />
      )}
      {carteCompte === 'admin' && compte.joueur?.admin && (
        <Admin api={compte.api} onFermer={() => setCarteCompte(null)} />
      )}
      {compte.choix && (
        <ChoixFerme
          locale={ferme}
          serveur={compte.choix.serveur}
          maintenant={maintenant}
          onChoisir={(g) => void compte.choisir(g)}
        />
      )}

      {connexion && (
        <PageConnexion
          api={compte.api}
          fermeLocale={compte.fermePourNouveauCompte}
          onCree={(r) => {
            compte.compteCree(r.session, r.joueur, r.ferme, r.revision);
            dire(remplir(TEXTES.compte.bienvenue.creation, { pseudo: r.joueur.pseudo }));
          }}
          onEntre={(r) => {
            dire(remplir(TEXTES.compte.bienvenue.entree, { pseudo: r.joueur.pseudo }));
            void compte.compteEntre(r.session, r.joueur);
          }}
        />
      )}
      {accueil && <EcranAccueil onJouer={() => setAccueil(false)} />}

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
