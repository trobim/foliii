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
  CONFORT,
  ACHATS,
  ADRESSE_PORTAIL,
  ANCRES_NOTIFICATIONS,
  MONDES,
  NEIGE,
  CACHE_CACHE,
  POTS,
  estPot,
  type PotId,
  type SorteStock,
  SOINS,
  TEXTES,
  TEXTES_AMIS,
  TEXTES_CACHE_CACHE,
  TEXTES_CULTURES,
  TEXTES_MARCHE,
  TEXTES_MONDES,
  TEXTES_NEIGE,
  TEXTES_TUTO,
  TUTO,
  type AchatId,
  type AmeliorableId,
  type IdNouveau,
  type TuileGuide,
  estMondeAventure,
  type CoteFerme,
  type MondeAventureId,
  type EmojiAmiId,
  type Nourriture,
  type ObjetId,
  type QueteDuJourId,
  type Rotation,
  type TypeId,
  type VillageoisId,
  type NidId,
  type RecolteId,
  type EtageMaison,
  type SorteModule,
  modeleModule,
  type PieceAventure,
} from '@foliii/content';
import {
  confortFerme,
  actionsCochon,
  actionsNid,
  conseilStockVide,
  potsPresents,
  cachettesCacheCache,
  auNid as cochonAuNid,
  enSiesteAuNid,
  estExtension,
  nidsDe,
  rectangleFerme,
  capaciteCabane,
  etatAchat,
  gardeManger,
  messageCommande,
  niveauDe,
  peutServir,
  prixDe,
  queteATerminer,
  queteDuJourATerminer,
  quetesDuJourEnCours,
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
  tailleGrille,
  type CaseFerme,
  type Pose,
  evenementsEntre,
  coursesPayeesRestantes,
  etatCourse,
  type ContenuCadeau,
  CIBLE_POUPI,
  etatMonde,
  etatNeige,
  messageGivre,
  messageGrotte,
  messagePorte,
  neigeOuverte,
  type Resultat,
  aSonPouvoir,
  messagePortail,
  messageRepaire,
  mondeDe,
  type VueGivre,
  etapeTuto,
  etapeTutoEnAttente,
  etatTuto,
  nouveautesAMontrer,
  colonnesAventures,
  type ColonnesAventures,
  reserveDe,
} from '@foliii/game-core';
import { garderAJour } from '@foliii/navigateur';
import { avatarDe } from '@foliii/protocol';
import type { CadeauRecu, CodeErreur } from '@foliii/protocol';
import {
  Aventure,
  JEUX_MONDES,
  choisirMiniDefi,
  Course,
  MiniDefi,
  niveauAventure,
  type MiniDefiId,
} from '../minigames';
import {
  AvecCacheCache,
  CHOCOLAT,
  creerSuiviCacheCache,
  PartieCacheCache,
  peutJouerCacheCache,
  useFinCacheCache,
  type PartieLancee,
} from './CacheCache';
import { FOV_PRAIRIE } from '../scene/CameraLibre';
import { nidEnScene } from '../scene/nidScene';
import { ACHATS_EMPLACEMENT, marcheEnScene, type AchatEmplacement } from '../scene/marcheScene';
import { DUREE_DEPART_MS } from '../scene/marchePlan';
import { MontGivre } from '../scene/MontGivre';
import { SceneMonde } from '../scene/mondes/SceneMonde';
import { ReperesTuto } from '../scene/ReperesTuto';
import { reperesTuto } from '../scene/reperesTuto';
import {
  Prairie,
  type CochonEnScene,
  type DepartEnScene,
  type PositionEcran,
} from '../scene/Prairie';
import { CarteAbsence } from './Absence';
import { CarteGardeManger } from './CarteGardeManger';
import { CarteHeros } from './CarteHeros';
import { CartePoupi } from './CartePoupi';
import { Avis } from './Avis';
import { ChoixFerme } from './ChoixFerme';
import { Compte } from './Compte';
import { EcranAccueil } from './Accueil';
import { prendreBienvenue } from './portail/bienvenue';
import { retirerAccueilStatique } from './chargement';
import { useRetour } from './useRetour';
import { essaiSansCompte, essaiSansTuto } from './compte';
import { apres } from './depart';
import {
  BandeauTuto,
  CarteAccueilTuto,
  CarteNouveau,
  DoigtGuide,
  GuidePiquou,
  useGesteCamera,
} from './Tuto';
import {
  actionOuvertureCarnet,
  cibleEcran,
  coinGarde,
  fermerCarteNouveau,
  lancementCacheCache,
  vueTuto,
  type CibleEcran,
  type ContexteTutoUi,
} from './tuto';
import { Cadrage } from './Cadrage';
import {
  CarteSansCompte,
  Courrier,
  texteErreurAmis,
  VUE_LETTRES,
  type AmiChoisi,
  type VueCourrier,
} from './Courrier';
import { Offrir } from './Offrir';
import { BandeauVisite, chargerVisite, type EtatVisite } from './Visite';
import { useAmis } from './useAmis';
import { useTemps } from './useTemps';
import { useAncre } from './useAncre';
import { AMELIORABLES, estAmeliorable } from './allures';
import { CarteAmelioration } from './CarteAmelioration';
import { DefisFerme, type OuvrirDefis } from './DefisFerme';
import { useAutocollants } from './useAutocollants';
import { useCadeauJour } from './useCadeauJour';
import { useLettresFerme } from './useLettresFerme';
import { Carnet } from './Carnet';
import { Catalogue } from './Construire';
import { estConstruction } from './constructions';
import { CLE_CARNET_VU, lireVues, pagesNouvelles } from './carnet';
import { DialogueNom, DialoguePerou } from './Dialogues';
import { IconeRecentrer } from './Icones';
import {
  BoiteClavier,
  CourseClavier,
  CabaneClavier,
  ChoixCochons,
  CulturesClavier,
  EmplacementsClavier,
  MondeClavier,
  MontGivreClavier,
  NidClavier,
  PorteClavier,
  TerrainsClavier,
  VillageoisClavier,
} from './Jetons';
import { BandeauCommande, CarteAchat, CarteConfier } from './MarcheCartes';
import {
  actionsCabane,
  MenuCabane,
  placerMenuCabane,
  type ActionCabane,
  evolutionCabane,
} from './MenuCabane';
import { GesteModule, type PointCases } from './GesteModule';
import {
  cartesTiroir,
  coinCentre,
  etagesTiroir,
  hauteurMaison,
  moduleDe,
  nomModule,
  placeSousDoigt,
  placesDe,
  texteEtageVerrouille,
  texteSansPlace,
  TM,
  verdictFantome,
  type CarteTiroir,
  type EtageTiroir,
} from './maisonUi';
import { BarreFantome, TiroirMaison } from './TiroirMaison';
import { ICONES_MAISON, Illustration } from './Illustrations';

/** Nom d'une sorte de module (« Chambre »). */
const modeleModuleNom = (sorte: SorteModule) => modeleModule(sorte).nom;
/** En construction, les touchers de la scène (cochons, sol) ne font rien. */
const rienDuTout = () => undefined;
import { Dialogue } from './Dialogues';
import { BarreNiveau } from './BarreNiveau';
import { CompteurCochons } from './CompteurCochons';

import {
  MenuCochon,
  placerMenu,
  recolteDe,
  type BoutonMenu,
  CONCENTRATION,
  ZONE_ACTIVE,
} from './MenuCochon';
import { MenuNid, placerMenuNid } from './MenuNid';
import { gesteCulture, MenuCulture, placerChoix, type GenreCulture } from './MenuCulture';
import { MenuPorte, placerMenuPorte } from './MenuPorte';
import {
  CLE_ARRIVEE_NEIGE,
  annonceNeige,
  annonceRetour,
  estPageNeige,
  decouperMessage,
  toucherGivre as toucherGivreVue,
  toucherPoupi as toucherPoupiVue,
  type Lieu,
} from './neige';
import { estPageMonde, toucherSauvage } from './mondes';
import { FeteNeige, VoyageNeige, DUREE_VOYAGE_MS } from './VoyageNeige';
import { MenuPlus } from './MenuPlus';
import { useMouvementReduit } from './mouvementReduit';
import { PastillePieces } from './PastillePieces';
import { PastilleAdoptions } from './VoyageNeige';
import {
  BoutonCourrier,
  BullePiquou,
  BulleScenePiquou,
  CartePiquou,
  PiquouClavier,
} from './Piquou';
import {
  ajouterAuJournal,
  ecrireJournal,
  entreesDesEvenements,
  iconeBulle,
  lireJournal,
  toutVu,
  type NouvelleEntree,
} from './journal';
import { nombreALire } from './amis';
import { BoutonReglages, Reglages } from './Reglages';
import { santeBarre } from './santeBarre';
import {
  EFFETS_PAR_DEFAUT,
  MUSIQUE_PAR_DEFAUT,
  VOLUME_MUSIQUE_PAR_DEFAUT,
  estMusique,
  bornerVolume,
  reglerEffets,
  reglerMusique,
  jouer,
  jouerMusique,
  type Musique,
  sonDeLAction,
  sonDesEvenements,
} from './sons';
import { refAvecSortie } from './sortieDouce';
import type { Stockage } from './sauvegarde';
import { remplir, TI } from './textes';
import { useFerme } from './useFerme';
import {
  ancrage,
  caseVoisine,
  centreEmprise,
  CLE_ASTUCE_PLACEMENT,
  caseDansFerme,
  coinVise,
  memeCase,
  rotationSuivante,
  texteRefus,
  texteRetenu,
  texteSansRotation,
  TP,
  type Ancrage,
} from './deplacement';
import { GestePlacement, type PointSol } from './GestePlacement';
import { AnneauObjet } from './AnneauObjet';
import { boutonsAnneau, fretilleAuToucher, type IdBoutonAnneau } from './anneauObjet';
import { fretiller } from '../scene/fretille';
import { GesteAventures } from './GesteAventures';
import { colonnesDans, largeurBande } from '../scene/aventurePlan';
import { planDe } from '../scene/plan';
import { BarrePlacement, PlacementClavier } from './Placement';
import type { AnnonceSynchro } from './synchro';

/** Hors de la ferme (Mont Givre, Mont Braise…), le « + » n'ouvre que le carnet. */
const ENTREES_HORS_FERME = ['carnet'] as const;

/** Le « click » d'un toucher court arrive dans ce délai après le lever du doigt (ms). */
const ATTENTE_CLIC_MS = 150;
/** Après une cueillette dans la serre, un second toucher est ignoré pendant ce temps (ms). */
const ATTENTE_CUEILLETTE_MS = 1000;
/** Hauteur (unités de la scène) du haut d'un objet soulevé : l'anneau de boutons va au-dessus. */
const HAUTEUR_ANNEAU_OBJET = 1.1;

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
  /** Volume des effets, 0 à 1 (EFFETS_PAR_DEFAUT ; 0 = coupés). */
  effets: number;
  /** Volume de la musique, 0 à 1 (VOLUME_MUSIQUE_PAR_DEFAUT). */
  volumeMusique: number;
  /** Ce que rallumer l'interrupteur remet. */
  effetsAvant: number;
  volumeMusiqueAvant: number;
  /** Morceau choisi (la première de la liste par défaut ; null : le jeu n'en a aucun). */
  musique: Musique | null;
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
    return {
      mouvementReduit: r.mouvementReduit === true,
      // Ancien interrupteur « Sons » coupé : effets à 0.
      effets: r.sons === false ? 0 : bornerVolume(r.effets, EFFETS_PAR_DEFAUT),
      // Ancien choix « Aucune » : musique à 0, l'interrupteur la rallume.
      volumeMusique:
        r.musique === null || r.musique === false
          ? 0
          : bornerVolume(r.volumeMusique, VOLUME_MUSIQUE_PAR_DEFAUT),
      effetsAvant: bornerVolume(r.effetsAvant, EFFETS_PAR_DEFAUT) || EFFETS_PAR_DEFAUT,
      volumeMusiqueAvant:
        bornerVolume(r.volumeMusiqueAvant ?? r.volumeMusique, VOLUME_MUSIQUE_PAR_DEFAUT) ||
        VOLUME_MUSIQUE_PAR_DEFAUT,
      musique: estMusique(r.musique) ? r.musique : MUSIQUE_PAR_DEFAUT,
    };
  } catch {
    return {
      mouvementReduit: false,
      effets: EFFETS_PAR_DEFAUT,
      volumeMusique: VOLUME_MUSIQUE_PAR_DEFAUT,
      effetsAvant: EFFETS_PAR_DEFAUT,
      volumeMusiqueAvant: VOLUME_MUSIQUE_PAR_DEFAUT,
      musique: MUSIQUE_PAR_DEFAUT,
    };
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
  /** Le journal de Piquou note les naissances et pages du carnet (branché plus bas). */
  const refJournal = useRef<(nouvelles: NouvelleEntree[]) => void>(() => {});
  const annoncer = useCallback(
    (evenements: Evenement[]) => {
      refJournal.current(entreesDesEvenements(evenements));
      const textes: string[] = [];
      for (const e of evenements) {
        if (e.type === 'villageoisArrive' || e.type === 'enviePropose') continue;
        // J7 : les pages du Mont Givre sont annoncées avec l'adoption (apresNeige).
        if (estPageNeige(e) || estPageMonde(e)) continue;
        setBilan(null);
        if (e.type === 'villageoisParti') reagir(texteDe(e.message));
        else textes.push(texteDe(e.message));
        // Le niveau qui débloque le cache-cache : Piquou dit où le trouver.
        if (e.type === 'niveauGagne' && e.niveau === CACHE_CACHE.niveauDeblocage) {
          textes.push(TEXTES_CACHE_CACHE.debloque);
        }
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
  const {
    ferme,
    faire: faireSansSon,
    maintenant,
    compte,
  } = useFerme(stockage, annoncer, setBilan, annoncerSynchro);
  /** Chaque action du joueur qui réussit joue son petit son (voir `sonDeLAction`). */
  const faire = useCallback(
    (action: Action) => {
      const r = faireSansSon(action);
      jouer(sonDeLAction(action, r));
      return r;
    },
    [faireSansSon],
  );
  /** J5 : la boîte aux lettres (relevée par l'API, drapeau levé s'il y a du nouveau). */
  const amis = useAmis(compte.api, compte.joueur?.id ?? null);

  /*
   * Le journal de Piquou (« Quoi de neuf ? » de sa carte, bulle au-dessus de sa tête) : gardé
   * sur l'appareil, par compte et par ferme (game-core n'a pas d'historique).
   */
  const joueurJournal = compte.joueur?.id ?? null;
  const fermeJournal = ferme.creeLe;
  const cleJournalCourant = `${joueurJournal ?? ''}|${fermeJournal}`;
  const [etatJournal, setEtatJournal] = useState(() => ({
    cle: cleJournalCourant,
    entrees: lireJournal(stockage, joueurJournal, fermeJournal),
  }));
  if (etatJournal.cle !== cleJournalCourant) {
    setEtatJournal({
      cle: cleJournalCourant,
      entrees: lireJournal(stockage, joueurJournal, fermeJournal),
    });
  }
  const journal = etatJournal.cle === cleJournalCourant ? etatJournal.entrees : [];
  const noterAuJournal = useCallback(
    (nouvelles: NouvelleEntree[]) => {
      if (nouvelles.length === 0) return;
      setEtatJournal((j) => {
        const entrees = ajouterAuJournal(j.entrees, nouvelles, Date.now());
        ecrireJournal(stockage, joueurJournal, fermeJournal, entrees);
        return { ...j, entrees };
      });
    },
    [stockage, joueurJournal, fermeJournal],
  );
  useLayoutEffect(() => {
    refJournal.current = noterAuJournal;
  }, [noterAuJournal]);
  /** La carte de Piquou s'ouvre : tout le journal est vu (la bulle bébé ou livre s'en va). */
  const journalVu = useCallback(() => {
    setEtatJournal((j) => {
      if (j.entrees.every((e) => e.vu)) return j;
      const entrees = toutVu(j.entrees);
      ecrireJournal(stockage, joueurJournal, fermeJournal, entrees);
      return { ...j, entrees };
    });
  }, [stockage, joueurJournal, fermeJournal]);
  /** L'écran Courrier ouvert (avec sa vue : lettres, fiche d'un ami, classement). */
  const [courrier, setCourrier] = useState<VueCourrier | null>(null);
  /** J5 : carte « Offrir à Lulu » (à la place du Courrier, qui revient sur la fiche après « Non »). */
  const [offrirA, setOffrirA] = useState<AmiChoisi | null>(null);
  /** J5 : boîte touchée sans compte : « Crée un compte pour jouer avec tes copains ! ». */
  const [sansCompte, setSansCompte] = useState(false);
  /** J5 : visite chez un copain (sa ferme en lecture seule dans la scène). */
  const [visite, setVisite] = useState<EtatVisite | null>(null);
  const [envoiEmoji, setEnvoiEmoji] = useState(false);
  /**
   * Écran d'accueil (chargement de la ferme). Sans compte ouvert sur l'appareil (jamais entré,
   * déconnecté, session expirée), on ne joue pas : retour à la page des jeux, qui demande le compte.
   * Les parcours automatiques du jeu sautent les deux (voir `essaiSansCompte`).
   */
  const [essai] = useState(() => essaiSansCompte(stockage));
  const [accueil, setAccueil] = useState(!essai);
  useCadeauJour(compte, ferme, !accueil, faire, dire);
  useLettresFerme(compte, ferme, !accueil, faire, dire);
  const departVersJeux = !essai && compte.joueur === null;
  useEffect(() => {
    if (departVersJeux) location.replace(ADRESSE_PORTAIL);
  }, [departVersJeux]);
  // Bouton Retour du navigateur : la page gardée en mémoire montre une vieille ferme (ou celle d'un
  // autre joueur) ; on la rouvre depuis la sauvegarde avant le moindre geste.
  useEffect(() => {
    const revenir = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener('pageshow', revenir);
    return () => window.removeEventListener('pageshow', revenir);
  }, []);
  const pseudo = compte.joueur?.pseudo ?? null;
  const entrerDansLaFerme = useCallback(() => {
    setAccueil(false);
    const mot = prendreBienvenue();
    if (mot && pseudo) dire(remplir(TEXTES.compte.bienvenue[mot], { pseudo }));
  }, [pseudo, dire]);
  // Parcours automatiques (pas d'accueil) : l'image d'index.html s'en va tout de suite.
  useEffect(() => {
    if (!accueil) retirerAccueilStatique();
  }, [accueil]);
  /** J4 : carte du compte ou de l'avis (ouvertes depuis Réglages). */
  const [carteCompte, setCarteCompte] = useState<'compte' | 'avis' | null>(null);
  // Aucun cochon d'Inde choisi au départ : choisir = ouvrir son menu.
  const [selectionId, setSelectionId] = useState<string | null>(null);
  const [salue, setSalue] = useState(true);
  const [animations, setAnimations] = useState<Animations>({});
  const [recentrer, setRecentrer] = useState(0);
  const [plusOuvert, setPlusOuvert] = useState(false);
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  const [aideOuverte, setAideOuverte] = useState(false);
  /* ---------- Tutoriel (premiers pas, cartes « Nouveau ! », guide) ---------- */
  /** Parcours automatiques qui ne testent pas le tuto : il se tait (voir `essaiSansTuto`). */
  const [sansTuto] = useState(() => essaiSansTuto(stockage));
  /** Guide de Piquou ouvert (depuis sa carte plein écran). */
  const [guideOuvert, setGuideOuvert] = useState(false);
  /** Carte « Nouveau ! » ouverte ; `avantJeu` : carte de règles avant la 1re partie de cache-cache. */
  const [nouveau, setNouveau] = useState<{ id: IdNouveau; avantJeu: boolean } | null>(null);
  /** Doigt sans voile après une carte « Nouveau ! » ou « Montre » du guide (quelques secondes). */
  const [doigtCourt, setDoigtCourt] = useState<{ cible: CibleEcran; ms: number; n: number } | null>(
    null,
  );
  /** Heure (ms) de la dernière carte « Nouveau ! » (fermée) : la suivante attend un peu. */
  const [debutNouveautes] = useState(() => Date.now());
  const derniereNouveau = useRef<number | null>(null);
  /** Le joueur vient de toucher « Passer » : Piquou ne dit pas en plus la phrase de fin. */
  const tutoPasse = useRef(false);
  /**
   * Menu en cercle du nid douillet, ouvert autour de l'endroit touché (`point` nul : ouvert au
   * clavier, au milieu de l'écran). Un toucher sur le nid l'ouvre, un autre le ferme.
   */
  const [menuNid, setMenuNid] = useState<{
    point: { x: number; y: number } | null;
    /** Quel nid : celui de départ ou celui du Jardin des copains (`nid2`). */
    nid: NidId;
  } | null>(null);
  const nidOuvert = menuNid !== null;
  const nidDuMenu: NidId = menuNid?.nid ?? 'nid';
  /** Mini-défi lancé par « Préparer le nid » (sur le nid `nid`). */
  const [defi, setDefi] = useState<{ id: MiniDefiId; graine: number; nid: NidId } | null>(null);
  /** Mini-jeu « La course » ouvert (graine de la première manche), ou `null`. */
  const [course, setCourse] = useState<{ graine: number } | null>(null);
  /** Les défis de la course (`DefisFerme`) : une fenêtre ou une course ouverte, et ce qui attend. */
  const defis = useRef<OuvrirDefis>(null);
  const [defisActifs, setDefisActifs] = useState(false);
  const [defisAttendent, setDefisAttendent] = useState(0);
  /**
   * Cache-cache avec Chocolat (« Jouer » dans sa fiche) : la partie en cours, jouée dans la
   * ferme. `null` : pas de partie (la scène retrouve la ferme normale, Chocolat réapparaît).
   */
  const [cacheCache, setCacheCache] = useState<PartieLancee | null>(null);
  const enCacheCache = cacheCache !== null;
  /** L'état de la partie, lu par la scène seulement (pas de rendu d'Ecran à chaque image). */
  const [suiviCacheCache] = useState(creerSuiviCacheCache);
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
  /** Extensions : le côté du terrain touché, pour la carte d'achat ouverte (sinon `null`). */
  const [coteAchat, setCoteAchat] = useState<CoteFerme | null>(null);
  /** J3 : menu en cercle de la cabane (Nettoyer, Agrandir), ouvert là où on l'a touchée. */
  const [menuCabane, setMenuCabane] = useState<{
    point: { x: number; y: number } | null;
    /** L'élément touché : 'cabane' ou l'id du module (« m3 », Ranger). */
    module: string;
  } | null>(null);
  /**
   * Maison en modules : mode construction (tiroir en bas, fantôme dans la scène). `sorte` : la
   * sorte choisie (`null` : on choisit encore) ; `coin` : où est le fantôme ; `ancre` : écart
   * doigt ↔ coin pendant qu'on le fait glisser (`glisse`).
   */
  const [construction, setConstruction] = useState<{
    etage: EtageMaison;
    sorte: SorteModule | null;
    coin: CaseFerme | null;
    glisse: boolean;
    ancre: PointCases;
  } | null>(null);
  /** Vue découverte d'un étage de la maison (`null` : toute la maison, toits posés). */
  const [etageVuChoisi, setEtageVu] = useState<EtageMaison | null>(null);
  /** Carte « Ranger ce module ? » (son id), ouverte depuis le menu ou en construction. */
  const [rangerId, setRangerId] = useState<string | null>(null);
  const cabaneOuverte = menuCabane !== null;
  /**
   * Potager et verger : bulle de choix (graine ou arbre) ouverte sur une place vide, là où on l'a
   * touchée (`point` nul : ouverte au clavier, au milieu de l'écran).
   */
  const [menuCulture, setMenuCulture] = useState<{
    genre: GenreCulture;
    n: number;
    point: { x: number; y: number } | null;
  } | null>(null);
  /** Carte du garde-manger (toucher le buffet dans la scène), plein écran. */
  const [gardeMangerOuvert, setGardeMangerOuvert] = useState(false);
  /** La carte de l'abreuvoir ou de la mangeoire touchés (améliorations). */
  const [amelioration, setAmelioration] = useState<AmeliorableId | null>(null);
  /** J3 : cochons d'Inde confiés en train de partir (scène). */
  const [departs, setDeparts] = useState<Depart[]>([]);
  /** J3 : compteur de sauts de joie par cochon d'Inde (envie satisfaite). */
  const [joie, setJoie] = useState<Record<string, number>>({});
  /** J6 : catalogue « Construire » (« + » → Construire), plein écran. */
  const [catalogue, setCatalogue] = useState(false);
  /** J6 : carte d'une construction posée (toucher court dans la scène). */
  /** Carnet ouvert, avec les pages nouvelles depuis la dernière visite (figées à l'ouverture). */
  const [carnet, setCarnet] = useState<ReadonlySet<TypeId> | null>(null);
  /**
   * J7 : où est le joueur (la ferme, ou en visite au Mont Givre). Donnée d'interface : au
   * rechargement, on revient toujours à la ferme.
   */
  const [lieu, setLieu] = useState<Lieu>('ferme');
  /** Voyage en cours par la porte de glace (voile de neige, puis l'autre île). */
  const [voyage, setVoyage] = useState<{
    vers: Lieu;
    n: number;
    /** Le monde dont le voile prend les couleurs (`null` : la Neige). */
    monde: MondeAventureId | null;
  } | null>(null);
  /** Petit menu d'un portail (« Partir » ou « Rentrer »), ouvert là où on l'a touché. */
  const [menuPorte, setMenuPorte] = useState<{
    point: { x: number; y: number } | null;
    vers: Lieu;
  } | null>(null);
  /**
   * L'aventure ouverte (écran plein) : le Givre touché, qui a filé dans la forêt, ou la glissade
   * contre Poupi. Données du départ : le Givre peut être adopté avant la fin de la petite fête.
   */
  const [aventure, setAventure] = useState<
    | { genre: 'givre'; graine: number; givre: VueGivre; niveau: number }
    | { genre: 'glissade'; graine: number }
    /** Un monde d'après la Neige : un sauvage à suivre, ou le défi de son héros. */
    | {
        genre: 'sauvage';
        monde: MondeAventureId;
        graine: number;
        sauvage: { id: string; confiance: number };
        niveau: number;
      }
    | { genre: 'heros'; monde: MondeAventureId; graine: number }
    | null
  >(null);
  /** Ce que game-core a répondu au dernier geste de l'aventure (annoncé quand elle se ferme). */
  const suiteAventure = useRef<Resultat | null>(null);
  /** Carte plein écran « Poupi te fait confiance ! ». */
  const [cartePoupi, setCartePoupi] = useState(false);
  /** Carte plein écran du héros d'un monde (« Mimou te fait confiance ! »). */
  const [carteHeros, setCarteHeros] = useState<MondeAventureId | null>(null);
  /** Petite fête de flocons quand un Givre vient (compteur : chaque fête rejoue). */
  const [fete, setFete] = useState<{ n: number; point: { x: number; y: number } | null } | null>(
    null,
  );
  /** Les nouveaux venus de cette visite au Mont Givre (Piquou les fête au retour). */
  const adoptesVisite = useRef<{ id: string; nom: string }[]>([]);
  const systemeReduit = useMouvementReduit();
  const [reglages, setReglages] = useState(() => lireReglages(stockage));
  const choixReduit = reglages.mouvementReduit;
  const mouvementReduit = systemeReduit || choixReduit;
  useEffect(() => {
    reglerEffets(reglages.effets);
  }, [reglages.effets]);
  useEffect(() => {
    reglerMusique(reglages.volumeMusique);
  }, [reglages.volumeMusique]);
  useEffect(() => {
    jouerMusique(reglages.volumeMusique > 0 ? reglages.musique : null);
  }, [reglages.musique, reglages.volumeMusique]);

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
  const enVisite = visite !== null;
  /** L'annonce affichée laisse la place à la suivante (ou au conseil, bulle repliée ensuite). */
  const passerAnnonce = useCallback(() => {
    setAnnonces((file) => file.slice(1));
    setBulle((b) => ({ ...b, ouverte: true, n: b.n + 1 }));
  }, []);
  useEffect(() => {
    // Pendant une visite ou un cache-cache, les nouvelles de ma ferme attendent le retour.
    if (idAnnonce === undefined || aideOuverte || enVisite || enCacheCache) return;
    const id = window.setTimeout(passerAnnonce, DUREE_ANNONCE_MS);
    return () => window.clearTimeout(id);
  }, [idAnnonce, aideOuverte, enVisite, enCacheCache, passerAnnonce]);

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
        placerMenuCabane(el, pointCabane);
      }),
    [pointCabane],
  );
  const pointCulture = menuCulture?.point ?? null;
  const poserMenuCulture = useMemo(
    () =>
      refAvecSortie((el) => {
        placerChoix(el, pointCulture);
      }),
    [pointCulture],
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
    setMenuCulture(null);
    setMenuCabane(null);
    setConfier(null);
    setPlusOuvert(false);
    setReglagesOuverts(false);
    setAideOuverte(false);
    setCourrier(null);
    setOffrirA(null);
    setSansCompte(false);
    setMenuPorte(null);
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

  /* ---------- J5 : les copains ---------- */

  const relever = amis.relever;
  /** Ferme le Courrier ; la boîte est relue (les dessins lus ne relèvent plus le drapeau). */
  const fermerCourrier = useCallback(() => {
    setCourrier(null);
    setOffrirA(null);
    void relever();
  }, [relever]);

  /** Retour chez moi : la scène retrouve ma ferme, la caméra revient à la vue de départ. */
  const quitterVisite = useCallback(() => {
    setVisite(null);
    setReaction(null);
    setRecentrer((r) => r + 1);
  }, []);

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
        setMenuCulture(null);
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

  /* ---------- Cache-cache avec Chocolat ---------- */

  /** Réponse de game-core à « trouvée » (pièces ou message), pour le bandeau de fin. */
  const finCacheCache = useFinCacheCache(faire);
  const effacerFin = finCacheCache.effacer;
  const finirFin = finCacheCache.finir;

  /**
   * « Jouer » (fiche de Chocolat) ou « Rejouer » : une partie neuve, nouvelle graine. Mode
   * concentration : menus fermés, coins, barre du haut et messages effacés ; seul le bandeau du
   * cache-cache reste.
   */
  const demarrerCacheCache = useCallback(
    (premiere: boolean) => {
      fermerMenu();
      setSalue(false);
      setReaction(null);
      const graine = graineAuHasard();
      effacerFin();
      setCacheCache({ graine, partie: cachettesCacheCache(ferme, graine), premiere });
    },
    [ferme, fermerMenu, effacerFin],
  );
  /**
   * « Jouer » (fiche de Chocolat) ou « Rejouer ». Tant que la carte « Nouveau ! » du cache-cache
   * n'a pas été vue, elle passe d'abord (ses règles, bouton « Jouer ») : voir `fermerNouveau`.
   */
  const lancerCacheCache = useCallback(() => {
    const l = lancementCacheCache(ferme, sansTuto);
    if (l.genre === 'carte') {
      fermerMenu();
      setNouveau({ id: 'cacheCache', avantJeu: true });
      return;
    }
    demarrerCacheCache(l.premiere);
  }, [ferme, fermerMenu, demarrerCacheCache, sansTuto]);

  /** « Fermer » (ou Échap) : retour à la ferme normale. */
  const fermerCacheCache = useCallback(() => {
    setCacheCache(null);
    effacerFin();
  }, [effacerFin]);

  /** Fin de partie : `finCacheCache.finir` n'envoie l'action qu'une fois par partie. */
  const finirCacheCache = useCallback(
    (trouvee: boolean) => {
      if (cacheCache) finirFin(cacheCache.graine, trouvee);
    },
    [cacheCache, finirFin],
  );

  // Échap ferme ce qui est ouvert (clavier, PC).
  const enDeplacement = useRef(false);
  const enConstruction = useRef(false);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Déplacement d'un objet : Échap le gère lui-même (retour à la pose d'avant).
      if (enDeplacement.current) return;
      // Mode construction : Échap le gère lui-même (fantôme, puis tiroir).
      if (enConstruction.current) return;
      // Pendant un mini-défi, c'est « Passer » qui sort : Échap ne ferme rien derrière lui.
      if (defi) return;
      // L'aventure du Mont Givre : Échap y est géré (Quitter).
      if (aventure) return;
      // Cache-cache : Échap rentre à la ferme (comme « Fermer »).
      if (cacheCache) {
        fermerCacheCache();
        return;
      }
      // J5 : Offrir revient à la fiche de l'ami ; le Courrier, la petite carte et la visite se ferment.
      if (offrirA) {
        setOffrirA(null);
        return;
      }
      if (courrier) {
        fermerCourrier();
        return;
      }
      if (sansCompte) {
        setSansCompte(false);
        return;
      }
      if (visite) {
        quitterVisite();
        return;
      }
      if (cartePoupi) {
        setCartePoupi(false);
        return;
      }
      if (carteHeros) {
        setCarteHeros(null);
        return;
      }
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
        setCoteAchat(null);
        return;
      }
      if (catalogue) {
        setCatalogue(false);
        return;
      }
      setSelectionId(null);
      setMenuNid(null);
      setMenuCulture(null);
      setGardeMangerOuvert(false);
      setAmelioration(null);
      setMenuCabane(null);
      setConfier(null);
      setPlusOuvert(false);
      setReglagesOuverts(false);
      setAideOuverte(false);
      setMenuPorte(null);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [
    defi,
    cacheCache,
    fermerCacheCache,
    dialogue,
    carnet,
    fermerCarnet,
    carteCompte,
    confirmation,
    achatOuvert,
    catalogue,
    offrirA,
    courrier,
    fermerCourrier,
    sansCompte,
    visite,
    quitterVisite,
    cartePoupi,
    carteHeros,
    aventure,
  ]);

  const cochon = cochons.find((c) => c.id === selectionId) ?? null;

  function lancer(action: Action, emoji: string) {
    const r = faire(action);
    setSalue(false);
    setBilan(null);
    reagir(texteDe(r.message));
    if (!r.ok) return;
    // Envie satisfaite : saut de joie (« popcorning ») dans la scène.
    const enJoie = r.message.groupe === 'marche' && r.message.cle === 'envies.satisfaite';
    if (enJoie && r.cochonId) {
      const id = r.cochonId;
      setJoie((j) => ({ ...j, [id]: (j[id] ?? 0) + 1 }));
    }
    // Le duo qui fait la sieste au nid garde sa seule animation (💤) : pas d'émoji par-dessus.
    const auLit = enSiesteAuNid(r.ferme);
    const cibles = (r.cochonId ? [r.cochonId] : cochons.map((c) => c.id)).filter(
      (id) => r.ferme.cochons.some((c) => c.id === id) && !auLit.has(id),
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

  // J5 : en visite, la scène montre la ferme du copain, figée à l'heure de l'arrivée, sans
  // aucune animation ni envie (lecture seule). Ma ferme continue de vivre à part.
  const fermeVue = visite?.ferme ?? ferme;
  const tVue = visite?.ferme ? visite.t : maintenant;
  const chezMoi = fermeVue === ferme;
  const enScene: CochonEnScene[] = fermeVue.cochons.map((c) => ({
    id: c.id,
    type: c.type,
    taille: tailleCochon(c, tVue),
    humeur: humeur(c, fermeVue),
    animation: chezMoi ? animations[c.id] : undefined,
    sante: santeBarre(c, fermeVue),
    envie: chezMoi ? (envieDe(ferme, c.id, maintenant)?.nourriture ?? null) : null,
    joie: chezMoi ? joie[c.id] : undefined,
  }));
  // Ce que la scène montre du marché (terrains à acheter : seulement chez soi).
  const marcheVue = enVisite
    ? { ...marcheEnScene(fermeVue), terrains: null }
    : marcheEnScene(fermeVue);
  const nid = nidEnScene(fermeVue, tVue);
  // Les nids des extensions (le nid du Jardin des copains), avec leur apparence.
  const nidsEnPlus = nidsDe(fermeVue)
    .filter((n) => n.id !== 'nid')
    .map((n) => ({ id: n.id, nid: nidEnScene(fermeVue, tVue, n.id) }));
  const actionsDuNid = actionsNid(ferme, nidDuMenu);
  // Le duo s'est installé pendant que le menu était ouvert : plus rien à faire, il se ferme.
  if (nidOuvert && actionsDuNid.length === 0) setMenuNid(null);
  // La place a été plantée ailleurs (autre onglet) : la bulle de choix n'a plus rien à proposer.
  if (
    menuCulture &&
    gesteCulture(ferme, menuCulture.genre, menuCulture.n, maintenant) !== 'choisir'
  )
    setMenuCulture(null);

  /**
   * Toucher un nid (scène : à l'endroit touché ; clavier : `point` nul). Son menu ouvert : il se ferme.
   * Sinon Piquou dit où en est le nid (plat, prêt et pourquoi personne ne vient, sieste et temps
   * restant), et le menu en cercle s'ouvre s'il y a quelque chose à faire (préparer, défaire).
   */
  const ouvrirNid = (point: { x: number; y: number } | null, quel: NidId = 'nid') => {
    // Toucher le même nid referme son menu ; toucher l'autre nid ouvre le sien tout de suite.
    if (nidOuvert && nidDuMenu === quel) {
      setMenuNid(null);
      return;
    }
    fermerMenu();
    setSalue(false);
    dire(texteDe(messageNid(ferme, heureDeLAppui(), quel)));
    if (actionsNid(ferme, quel).length === 0) return;
    setMenuNid({ point, nid: quel });
  };
  const toucherNid = (quel: NidId = 'nid') => {
    // Le toucher court garde son rôle (le menu du nid) : l'astuce du déplacement attend.
    dernierEmplacement.current = performance.now();
    ouvrirNid(dernierAppui.current, quel);
  };

  /** Une action du nid, sans émoji au-dessus des cochons : le nid change d'apparence lui-même. */
  const agirSurNid = (action: Action) => {
    const r = faire(action);
    setSalue(false);
    reagir(texteDe(r.message));
  };

  /** « Préparer le nid » lance un mini-défi (préparé seulement s'il est réussi) ; « Défaire le nid » le remet à plat (gratuit). */
  const actionNid = (action: ActionNid) => {
    const quel = nidDuMenu;
    setMenuNid(null);
    if (action === 'defaireNid') {
      agirSurNid(quel === 'nid' ? { type: 'defaireNid' } : { type: 'defaireNid', nid: quel });
      return;
    }
    const graine = graineAuHasard();
    setDefi({ id: choisirMiniDefi(graine), graine, nid: quel });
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
    agirSurNid(
      defi.nid === 'nid'
        ? { type: 'preparerNid', miniDefiReussi: true, graine: defi.graine }
        : { type: 'preparerNid', miniDefiReussi: true, graine: defi.graine, nid: defi.nid },
    );
  };

  // Fiche du cochon d'Inde choisi : crayon du nom, avion du Pérou.
  const auNid = cochon !== null && cochonAuNid(ferme, cochon.id) !== null;
  const neALaFerme = cochon?.parents !== undefined;
  const cabanePleine = cochons.length >= capaciteCabane(ferme);

  const cochonDialogue = dialogue ? cochons.find((c) => c.id === dialogue.cochonId) : undefined;
  // Le cochon d'Inde n'est plus là : la carte se ferme d'elle-même (les coins reviennent).
  if (dialogue && !cochonDialogue) setDialogue(null);

  /** Nettoyer (menu de la cabane, ou au clavier) : nettoie et referme le menu ouvert. */
  const nettoyer = () => {
    setSelectionId(null);
    setMenuCabane(null);
    lancer({ type: 'nettoyer' }, TI.animations.nettoyer);
  };

  /* ---------- J3 : marché, achats, quêtes ---------- */

  /** Prochaine évolution du terrain (une à la fois) ; null au plus grand. */
  const evolution = evolutionCabane(ferme);
  const moduleTouche =
    menuCabane && menuCabane.module !== 'cabane' ? moduleDe(ferme, menuCabane.module) : undefined;
  const actionsDeLaCabane = actionsCabane(evolution, moduleTouche !== undefined);
  /** Nombre d'étages de la maison ; la vue découverte d'un étage disparu revient à tout voir. */
  const etagesMaison = hauteurMaison(ferme);
  const etageVu = etageVuChoisi !== null && etageVuChoisi <= etagesMaison ? etageVuChoisi : null;

  /**
   * Toucher la maison dans la scène (la cabane ou un module) : son menu (Nettoyer, Construire,
   * Agrandir, Ranger si c'est un module) ; un second toucher le ferme. En construction, sans
   * sorte choisie, toucher un module propose de le ranger.
   */
  const toucherCabane = (module: string = 'cabane') => {
    if (construction) {
      if (!construction.sorte && moduleDe(ferme, module)) setRangerId(module);
      return;
    }
    if (cabaneOuverte) {
      setMenuCabane(null);
      return;
    }
    fermerMenu();
    setSalue(false);
    setMenuCabane({ point: dernierAppui.current, module });
  };

  const actionCabane = (action: ActionCabane) => {
    const touche = menuCabane?.module ?? 'cabane';
    setMenuCabane(null);
    if (action === 'nettoyer') nettoyer();
    else if (action === 'construire') ouvrirConstruction();
    else if (action === 'ranger') setRangerId(touche);
    else if (evolution) setAchatOuvert(evolution.achat.id);
  };

  /**
   * Bouton d'étage du menu : la vue découverte de cet étage ; le retoucher : tout voir. Le menu se
   * ferme pour qu'on voie dedans ; retoucher la maison le rouvre, l'étage regardé enfoncé.
   */
  const choisirEtageVu = (e: EtageMaison) => {
    jouer('hop');
    setEtageVu(etageVu === e ? null : e);
    setMenuCabane(null);
  };

  /* ---------- Maison en modules : le mode construction ---------- */

  const ouvrirConstruction = () => {
    fermerMenu();
    setSalue(false);
    setConstruction({ etage: 1, sorte: null, coin: null, glisse: false, ancre: { fi: 0, fj: 0 } });
  };
  const fermerConstruction = () => setConstruction(null);

  /** Places qui brillent (game-core `posesPossibles`) pour la sorte choisie. */
  const sorteChoisie = construction?.sorte ?? null;
  const etageCible = construction?.etage ?? 1;
  const { maison } = ferme;
  const placesBrillent = useMemo(
    () => (sorteChoisie ? placesDe(ferme, sorteChoisie, etageCible) : []),
    // Recalculées seulement quand la maison, la disposition, les achats ou le choix changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maison, ferme.disposition, ferme.achats, ferme.xp, sorteChoisie, etageCible],
  );
  const viseeFantome =
    construction?.sorte && construction.coin
      ? { sorte: construction.sorte, ...construction.coin, etage: construction.etage }
      : null;
  const verdict = viseeFantome ? verdictFantome(ferme, viseeFantome) : null;

  /** Une carte du tiroir : la sorte choisie (le fantôme part sur la première place qui brille). */
  const choisirSorte = (c: CarteTiroir) => {
    if (!construction) return;
    if (c.etat === 'verrou') {
      reagir(remplir(TM.refus.niveauRequis, { n: c.niveau }));
      return;
    }
    if (construction.sorte === c.sorte) {
      setConstruction({ ...construction, sorte: null, coin: null });
      return;
    }
    jouer('hop');
    const places = placesDe(ferme, c.sorte, construction.etage);
    const premiere = places[0] ?? null;
    if (!premiere) reagir(texteSansPlace(ferme, c.sorte, construction.etage));
    setConstruction({
      ...construction,
      sorte: c.sorte,
      coin: premiere ? { i: premiere.i, j: premiere.j } : null,
      glisse: false,
    });
  };

  /** Un étage du tiroir : on construit là (un étage fermé dit à quel niveau il s'ouvre). */
  const choisirEtageCible = (e: EtageTiroir) => {
    if (!construction) return;
    if (!e.ouvert) {
      reagir(texteEtageVerrouille(e));
      return;
    }
    const sorte = construction.sorte;
    const places = sorte ? placesDe(ferme, sorte, e.etage) : [];
    if (sorte && places.length === 0) reagir(texteSansPlace(ferme, sorte, e.etage));
    setConstruction({
      ...construction,
      etage: e.etage,
      coin: places[0] ? { i: places[0].i, j: places[0].j } : null,
    });
  };

  /** Pose le module visé (le serveur fait foi : même chemin que les autres actions). */
  const poserModuleVise = (v: { sorte: SorteModule; i: number; j: number; etage: EtageMaison }) => {
    const r = faire({ type: 'poserModule', sorte: v.sorte, i: v.i, j: v.j, etage: v.etage });
    reagir(texteDe(r.message));
    if (r.ok) setConstruction((c) => (c ? { ...c, sorte: null, coin: null, glisse: false } : c));
  };

  const poserFantome = () => {
    if (!viseeFantome) return;
    if (verdict && !verdict.ok) {
      reagir(verdict.texte);
      return;
    }
    poserModuleVise(viseeFantome);
  };

  /** Toucher court dans la scène : une place qui brille pose ; ailleurs, le fantôme y va. */
  const toucherConstruction = (p: PointCases) => {
    if (!construction?.sorte) return;
    const place = placeSousDoigt(construction.sorte, placesBrillent, p.fi, p.fj);
    if (place) {
      poserModuleVise({ sorte: construction.sorte, i: place.i, j: place.j, etage: place.etage });
      return;
    }
    const coin = coinCentre(construction.sorte, p.fi, p.fj);
    const v = verdictFantome(ferme, {
      sorte: construction.sorte,
      ...coin,
      etage: construction.etage,
    });
    if (!v.ok) jouer('hop');
    setConstruction({ ...construction, coin });
  };
  const prendreFantome = (ancre: PointCases) => {
    jouer('hop');
    setConstruction((c) => (c ? { ...c, glisse: true, ancre } : c));
  };
  const viserFantome = (p: PointCases | null) => {
    if (!p) return;
    setConstruction((c) => {
      if (!c?.sorte) return c;
      const coin = { i: Math.round(p.fi - c.ancre.fi), j: Math.round(p.fj - c.ancre.fj) };
      return c.coin && c.coin.i === coin.i && c.coin.j === coin.j ? c : { ...c, coin };
    });
  };
  const lacherFantome = () => setConstruction((c) => (c ? { ...c, glisse: false } : c));
  /** « Annuler » sous le fantôme : on revient au choix de la sorte. */
  const annulerFantome = () =>
    setConstruction((c) => (c ? { ...c, sorte: null, coin: null, glisse: false } : c));

  /** « Ranger » confirmé : le prix revient (ou le module offert), sinon un refus doux. */
  const rangerModule = () => {
    if (!rangerId) return;
    const r = faire({ type: 'retirerModule', id: rangerId });
    setRangerId(null);
    reagir(texteDe(r.message));
  };
  const moduleARanger = rangerId ? moduleDe(ferme, rangerId) : undefined;
  if (rangerId && !moduleARanger) setRangerId(null);

  // Clavier du mode construction : flèches (le fantôme), Entrée (Poser), Échap (Annuler, Fermer).
  const toucheConstruction = useRef<(e: KeyboardEvent) => void>(() => undefined);
  useLayoutEffect(() => {
    toucheConstruction.current = (e: KeyboardEvent) => {
      if (!construction || rangerId) return;
      const cible = e.target as HTMLElement | null;
      const surBouton = cible?.tagName === 'BUTTON' || cible?.tagName === 'INPUT';
      if (e.key === 'Escape') {
        e.preventDefault();
        if (construction.sorte) annulerFantome();
        else fermerConstruction();
        return;
      }
      if (!construction.sorte) return;
      if (e.key === 'Enter' && !surBouton) {
        e.preventDefault();
        poserFantome();
        return;
      }
      const ici = construction.coin ?? ferme.disposition.cabane;
      const voisine = caseVoisine({ i: ici.i, j: ici.j }, e.key);
      if (!voisine) return;
      e.preventDefault();
      setConstruction({ ...construction, coin: voisine });
    };
  });
  const enModeConstruction = construction !== null;
  useEffect(() => {
    enConstruction.current = enModeConstruction;
    if (!enModeConstruction) return;
    const touche = (e: KeyboardEvent) => toucheConstruction.current(e);
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [enModeConstruction]);
  const refTiroir = useRef<HTMLDivElement>(null);
  const refBarreFantome = useRef<HTMLDivElement>(null);
  /** Ce que la scène montre de la maison : l'étage regardé, le fantôme, les places. */
  const etageVuScene: EtageMaison | null = construction
    ? construction.etage > 1 || etagesMaison > 1
      ? construction.etage
      : etageVu
    : etageVu;

  /** Moment (performance.now) du dernier toucher d'emplacement, du nid ou de la boîte (l'astuce ne s'y ajoute pas). */
  const dernierEmplacement = useRef(Number.NEGATIVE_INFINITY);
  /** Toucher un emplacement (mangeoire, abreuvoir), dans tous ses états : sa carte d'achat. */
  const toucherEmplacement = (achat: AchatEmplacement) => {
    dernierEmplacement.current = performance.now();
    fermerMenu();
    setSalue(false);
    // Déjà installé : ses améliorations.
    if (ferme.achats.includes(achat) && objetsPresents(ferme).includes(achat)) {
      setAmelioration(achat);
      return;
    }
    setAchatOuvert(achat);
  };

  /** Toucher un terrain à acheter (extension) : la carte d'achat du jardin, pour ce côté. */
  const toucherTerrain = (cote: CoteFerme) => {
    dernierEmplacement.current = performance.now();
    fermerMenu();
    setSalue(false);
    const terrains = marcheEnScene(ferme).terrains;
    if (!terrains) return;
    setCoteAchat(cote);
    setAchatOuvert(terrains.achat);
  };

  /** Planter, récolter, cueillir : comme les autres gestes (son, ligne de réaction, envoi au compte). */
  const agirSurCulture = (action: Action) => {
    const r = faire(action);
    reagir(texteDe(r.message));
  };

  /**
   * Potager et verger : toucher une parcelle ou un arbre. Place vide : la bulle de choix (graine
   * ou arbre) ; un second toucher la referme. Récolte prête ou fruits sur l'arbre : un toucher
   * récolte tout de suite. Encore en train de pousser : la ligne de réaction dit le temps qui reste
   * (réponse de game-core, rien n'est envoyé).
   */
  const toucherCulture = (
    genre: GenreCulture,
    n: number,
    point: { x: number; y: number } | null,
  ) => {
    dernierEmplacement.current = performance.now();
    if (menuCulture?.genre === genre && menuCulture.n === n) {
      setMenuCulture(null);
      return;
    }
    fermerMenu();
    setMenuCulture(null);
    setSalue(false);
    const geste = gesteCulture(ferme, genre, n, heureDeLAppui());
    if (geste === 'choisir') {
      setMenuCulture({ genre, n, point });
      return;
    }
    agirSurCulture(geste);
  };

  const toucherPot = (pot: PotId) => toucherCulture('pot', POTS.indexOf(pot), dernierAppui.current);
  const potAuClavier = (n: number) => toucherCulture('pot', n, null);
  const toucherParcelle = (n: number) => toucherCulture('parcelle', n, dernierAppui.current);
  const toucherArbre = (n: number) => toucherCulture('arbre', n, dernierAppui.current);
  const parcelleAuClavier = (n: number) => toucherCulture('parcelle', n, null);
  const arbreAuClavier = (n: number) => toucherCulture('arbre', n, null);

  /** Un choix de la bulle : plante la graine ou l'arbre, et la bulle se ferme. */
  const planterCulture = (action: Action) => {
    setMenuCulture(null);
    agirSurCulture(action);
  };

  /** Serre à champignons : un toucher cueille tout ce qui est prêt (ou dit le temps qui reste). */
  const derniereCueillette = useRef(Number.NEGATIVE_INFINITY);
  const cueillirLaSerre = () => {
    // Un double appui ne remplace pas « +3 ! » par « Ça pousse doucement ! ».
    if (performance.now() - derniereCueillette.current < ATTENTE_CUEILLETTE_MS) return;
    const r = faire({ type: 'cueillirSerre' });
    if (r.ok) derniereCueillette.current = performance.now();
    reagir(texteDe(r.message));
  };

  /** Toucher le garde-manger : sa carte (stock, sac de granulés, agrandir), en plein écran. */
  const toucherGardeManger = () => {
    dernierEmplacement.current = performance.now();
    fermerMenu();
    setSalue(false);
    setGardeMangerOuvert(true);
  };

  /** Acheter un sac de granulés depuis la carte : la réponse de game-core, écrite sur la carte. */
  const sacOffert = useRef({ le: Number.NEGATIVE_INFINITY, texte: '' });
  const acheterGranules = () => {
    // Un double appui sur « Offert » ne paie pas le sac suivant.
    if (performance.now() - sacOffert.current.le < ATTENTE_CUEILLETTE_MS) {
      return sacOffert.current.texte;
    }
    const offert = gardeManger(ferme).sac.etat === 'offert';
    const r = faire({ type: 'acheterGranules' });
    const texte = texteDe(r.message);
    if (r.ok && offert) sacOffert.current = { le: performance.now(), texte };
    return texte;
  };

  /**
   * Toucher un bouton grisé du menu du cochon d'Inde (granulés ou récolte à 0) : rien n'est donné,
   * Piquou dit où en trouver (ligne de réaction habituelle).
   */
  const stockVide = (sorte: SorteStock) => reagir(texteDe(conseilStockVide(sorte)));

  /** Donner une récolte du garde-manger au cochon d'Inde choisi (menu en cercle). */
  const donner = (recolte: RecolteId) => {
    if (cochon) {
      lancer({ type: 'donnerRecolte', cochonId: cochon.id, recolte }, recolteDe(recolte).emoji);
    }
  };

  /** « Essayer » de « Du nouveau ! » : la carte d'un objet qui s'améliore, sinon le garde-manger. */
  const essayerAmeliorations = () => {
    const objet = AMELIORABLES.find((o) => objetsPresents(ferme).includes(o));
    if (objet) setAmelioration(objet);
    else setGardeMangerOuvert(true);
  };

  /** Acheter l'amélioration montrée : la carte se ferme, on voit l'objet changer. */
  const ameliorer = (achat: AchatId) => {
    const r = faire({ type: 'acheter', achat });
    if (r.ok) {
      if (amelioration && !mouvementReduit) fretiller(amelioration);
      setAmelioration(null);
    }
    reagir(texteDe(r.message));
  };

  const acheterOuvert = () => {
    if (!achatOuvert) return;
    const cote = estExtension(achatOuvert) ? coteAchat : null;
    const r = faire(
      cote
        ? { type: 'acheter', achat: achatOuvert, cote }
        : { type: 'acheter', achat: achatOuvert },
    );
    setAchatOuvert(null);
    setCoteAchat(null);
    // Acheté depuis « Construire » ou le garde-manger : la fenêtre se ferme, on voit la ferme
    // changer et le message.
    if (r.ok) {
      setCatalogue(false);
      setGardeMangerOuvert(false);
    }
    // J6 : une construction (ou un petit pot) achetée se pose tout de suite là où l'enfant veut (Tourner, OK) ;
    // Piquou dit le message d'achat.
    if (r.ok && (estConstruction(achatOuvert) || estPot(achatOuvert))) {
      setSalue(false);
      dire(texteDe(r.message));
      retenirAstuce();
      ouvrirDeplacement(achatOuvert, r.ferme.disposition[achatOuvert], false);
      return;
    }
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
    noterAuJournal([
      {
        genre: 'adoption',
        prenom: prenomConfirmation ?? '',
        nom: cochonAConfier.nom,
        pieces: Math.max(0, r.ferme.pieces - ferme.pieces),
      },
    ]);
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

  /** Récompense d'une quête du jour (bouton sur la carte, qui reste ouverte). */
  const recompenseQueteDuJour = (quete: QueteDuJourId) => {
    const r = faire({ type: 'recompenseQueteDuJour', quete });
    if (r.ok) {
      setAnnonces((file) => file.filter((a) => a.texte !== TEXTES_MARCHE.quetesDuJour.finie));
      dire(texteDe(r.message));
    } else reagir(texteDe(r.message));
  };

  /**
   * Toucher Piquou dans la ferme (ou sa bulle, ou son bouton caché) : sa carte s'ouvre. Les
   * récompenses se prennent dans la carte (« Prendre »).
   */
  const ouvrirAide = () => {
    // Le toucher court garde son rôle (la carte) : l'astuce du déplacement attend.
    dernierEmplacement.current = performance.now();
    setSalue(false);
    setAideOuverte(true);
    journalVu();
    // La carte prend la place du haut : la réaction en cours s'efface.
    setReaction(null);
    setPlusOuvert(false);
    setReglagesOuverts(false);
    setSelectionId(null);
    setMenuNid(null);
    setMenuCulture(null);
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

  /**
   * Appui long sur un objet qui se vend ou se range (Fabio, 19 décembre 2026, rendu OBJ-A-anneau) :
   * il se soulève sur place et ses boutons (Bouger, Vendre, Ranger) apparaissent au-dessus.
   * `confirmeVente` : « Vendre » touché une fois, il attend « Sûr ? ».
   */
  const [anneau, setAnneau] = useState<{
    objet: ObjetId;
    confirmeVente: boolean;
    clavier: boolean;
  } | null>(null);
  const boutonsDeLAnneau = useMemo(
    () => (anneau ? boutonsAnneau(ferme, anneau.objet) : []),
    [anneau, ferme],
  );
  // L'objet a quitté la ferme (vendu ou rangé ailleurs) : l'anneau se ferme.
  if (anneau && boutonsDeLAnneau.length === 0) setAnneau(null);

  /** Appui long (ou jeton clavier) sur un objet à anneau : soulevé sur place, boutons au-dessus. */
  const ouvrirAnneau = (objet: ObjetId, clavier = false) => {
    if (!astuceDite()) retenirAstuce();
    jouer('hop');
    fermerMenu();
    setAchatOuvert(null);
    setCoteAchat(null);
    setSalue(false);
    setDeplacement(null);
    setAnneau({ objet, confirmeVente: false, clavier });
  };
  const fermerAnneau = () => setAnneau(null);

  /** Un bouton de l'anneau : Bouger (mode déplacement), Vendre (deux touchers), Ranger. */
  const boutonAnneau = (id: IdBoutonAnneau) => {
    if (!anneau) return;
    const { objet } = anneau;
    if (id === 'bouger') {
      setAnneau(null);
      ouvrirDeplacement(objet, ferme.disposition[objet], anneau.clavier);
      return;
    }
    if (id === 'vendre' && !anneau.confirmeVente) {
      setAnneau({ ...anneau, confirmeVente: true });
      return;
    }
    setAnneau(null);
    const r = faire(
      id === 'vendre' ? { type: 'vendreObjet', objet } : { type: 'rangerObjet', objet },
    );
    reagir(texteDe(r.message));
  };

  /** Appui long sur un objet (ou reprise de l'objet choisi) : il se soulève et suit le doigt. */
  const soulever = (objet: ObjetId, sol: PointSol) => {
    const retenu = texteRetenu(ferme, objet);
    if (retenu) {
      reagir(retenu);
      return;
    }
    const ici = ferme.disposition[objet];
    // Le joueur a trouvé le geste : l'astuce n'a plus besoin d'être dite.
    if (!astuceDite()) retenirAstuce();
    // Appui long puis glisser sur un objet à anneau : on bouge directement.
    const depuisAnneau = anneau?.objet === objet;
    if (anneau) setAnneau(null);
    const meme = deplacement?.objet === objet;
    if ((!meme || !deplacement?.glisse) && !depuisAnneau) jouer('hop');
    if (!meme && !depuisAnneau) {
      fermerMenu();
      setAchatOuvert(null);
      setCoteAchat(null);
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
      ancre: ancrage(objet, ici, sol, tailleGrille(ferme)),
      clavier: false,
      secousse: d?.objet === objet ? d.secousse : 0,
    });
  };

  const viser = (sol: PointSol | null) => {
    const d = refDeplacement.current;
    if (!d?.glisse) return;
    const coin = coinVise(
      d.objet,
      d.rotation,
      d.ancre,
      sol,
      tailleGrille(ferme),
      rectangleFerme(ferme),
    );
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
      reagir(texteSansRotation(ferme, objet));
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

  /**
   * « Sortir » de la réserve (catalogue Construire) : l'objet revient à sa dernière place si elle
   * va, sinon sur la première case possible (game-core `casesPossibles`), puis on l'ajuste comme
   * après un achat (fantôme vert ou rouge au doigt, Tourner, OK).
   */
  const sortirDeLaReserve = (objet: ObjetId) => {
    const avant = ferme.disposition[objet];
    const sans: Ferme = { ...ferme, reserve: reserveDe(ferme).filter((o) => o !== objet) };
    const ici = { i: avant.i, j: avant.j };
    const vers = verifierPose(sans, objet, ici, avant.rotation).ok
      ? ici
      : (casesPossibles(sans, objet, avant.rotation)[0] ?? ici);
    const r = faire({ type: 'sortirDeReserve', objet, vers, rotation: avant.rotation });
    if (!r.ok) {
      reagir(texteDe(r.message));
      return;
    }
    setCatalogue(false);
    setSalue(false);
    dire(texteDe(r.message));
    ouvrirDeplacement(objet, r.ferme.disposition[objet], false);
  };

  /** Jeton clavier « Déplacer… » : l'objet choisi, posé mais ajustable. */
  const choisirAuClavier = (objet: ObjetId) => {
    if (anneau?.objet === objet) {
      fermerAnneau();
      return;
    }
    if (deplacement?.objet === objet) {
      validerDeplacement();
      return;
    }
    // Le nid en pleine sieste reste là : juste le message court, rien ne se soulève.
    const retenu = texteRetenu(ferme, objet);
    if (retenu) {
      reagir(retenu);
      return;
    }
    // Un objet qui se vend ou se range : ses boutons (Bouger, Vendre, Ranger), focus dessus.
    if (boutonsAnneau(ferme, objet).length > 0) {
      ouvrirAnneau(objet, true);
      return;
    }
    fermerMenu();
    setSalue(false);
    retenirAstuce();
    ouvrirDeplacement(objet, ferme.disposition[objet], true);
  };

  /** Ouvre l'objet « posé mais ajustable » (Tourner, OK), sans le soulever. */
  const ouvrirDeplacement = (objet: ObjetId, ici: Pose, clavier: boolean) => {
    setDeplacement({
      objet,
      rotation: ici.rotation,
      coin: { i: ici.i, j: ici.j },
      origine: ici,
      glisse: false,
      ajuste: true,
      ancre: { dx: 0, dz: 0 },
      clavier,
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
    // Au bord de la ferme (agrandie ou non) : la flèche ne fait rien de plus.
    if (!caseDansFerme(voisine, tailleGrille(ferme), rectangleFerme(ferme))) return true;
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
  // Échap : l'objet soulevé avec son anneau se repose, les boutons disparaissent.
  const avecAnneau = anneau !== null;
  useEffect(() => {
    if (!avecAnneau) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setAnneau(null);
    };
    window.addEventListener('keydown', touche, { capture: true });
    return () => window.removeEventListener('keydown', touche, { capture: true });
  }, [avecAnneau]);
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
  const toucherObjet = (objet: ObjetId) => {
    // Jouets, cachettes, plantes, mangeoire… (Fabio, 19 décembre 2026) : aucun menu, l'objet
    // frétille ; l'astuce de l'appui long est dite une fois.
    if (fretilleAuToucher(objet) && !refDeplacement.current) {
      if (!mouvementReduit) fretiller(objet);
      // L'abreuvoir et la mangeoire : leur carte s'ouvre (toucherEmplacement).
      if (estAmeliorable(objet)) return;
      // La serre : un toucher cueille ses champignons (ou dit quand vient le prochain).
      if (objet === 'serre') {
        cueillirLaSerre();
        return;
      }
      direAstuce();
      return;
    }
    if (astuceDite()) return;
    window.setTimeout(() => {
      if (performance.now() - dernierEmplacement.current > ATTENTE_CLIC_MS) direAstuce();
    }, ATTENTE_CLIC_MS);
  };

  // Ce que la scène montre : l'objet levé, la case visée (verte ou rouge) et les cases possibles.
  const objetDeplace = deplacement?.objet ?? null;
  const rotationDeplacee = deplacement?.rotation ?? 0;
  const { disposition, achats, reserve } = ferme;
  const possibles = useMemo(
    () => (objetDeplace === null ? [] : casesPossibles(ferme, objetDeplace, rotationDeplacee)),
    // Recalculées seulement quand la disposition, les achats, la réserve, l'objet ou sa rotation changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disposition, achats, reserve, objetDeplace, rotationDeplacee],
  );
  const poseAnneau = anneau ? ferme.disposition[anneau.objet] : null;
  const deplacementScene = anneau
    ? {
        objet: anneau.objet,
        rotation: poseAnneau!.rotation,
        coin: { i: poseAnneau!.i, j: poseAnneau!.j },
        valide: true,
        possibles: [],
        anneau: true,
      }
    : deplacement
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
  const refAnneau = useRef<HTMLDivElement>(null);
  /** Centre au sol et haut de l'objet soulevé avec son anneau (les boutons vont au-dessus). */
  const centreAnneau =
    anneau && poseAnneau
      ? {
          ...centreEmprise(anneau.objet, poseAnneau, tailleGrille(ferme)),
          haut: HAUTEUR_ANNEAU_OBJET,
        }
      : null;
  const centreBarre =
    deplacement && !deplacement.glisse
      ? centreEmprise(
          deplacement.objet,
          {
            ...(deplacement.coin ?? ferme.disposition[deplacement.objet]),
            rotation: deplacement.rotation,
          },
          tailleGrille(ferme),
        )
      : null;
  /** Pas de geste de déplacement derrière une carte, un dialogue, le carnet ou un mini-défi. */
  const gesteActif =
    !defi &&
    !enCacheCache &&
    !dialogue &&
    carnet === null &&
    carteCompte === null &&
    compte.choix === null &&
    !confirmation &&
    !achatOuvert &&
    !catalogue &&
    construction === null &&
    rangerId === null;

  /* ---------- Coin des aventures : la place des cristaux et la course glissent ---------- */

  // Colonnes posées (ferme montrée) et glissé en cours (pièce soulevée, ancre et colonnes vues).
  const colonnesPosees = colonnesAventures(fermeVue);
  const [glisseAventure, setGlisseAventure] = useState<{
    piece: PieceAventure;
    ancre: number;
    origine: ColonnesAventures;
    colonnes: ColonnesAventures;
  } | null>(null);
  const refGlisseAventure = useRef(glisseAventure);
  useLayoutEffect(() => {
    refGlisseAventure.current = glisseAventure;
  });
  const largeurAventures = largeurBande(planDe(tailleGrille(fermeVue), marcheVue.bandes).ile);
  const souleverAventure = (piece: PieceAventure, sol: PointSol) => {
    fermerMenu();
    jouer('hop');
    setGlisseAventure({ piece, ancre: sol.x, origine: colonnesPosees, colonnes: colonnesPosees });
  };
  const viserAventure = (sol: PointSol | null) => {
    const g = refGlisseAventure.current;
    if (!g || !sol) return;
    const voulu = { ...g.origine, [g.piece]: g.origine[g.piece] + Math.round(sol.x - g.ancre) };
    const colonnes = colonnesDans(voulu, largeurAventures);
    if (colonnes.place !== g.colonnes.place || colonnes.course !== g.colonnes.course) {
      setGlisseAventure({ ...g, colonnes });
    }
  };
  const lacherAventure = () => {
    const g = refGlisseAventure.current;
    setGlisseAventure(null);
    if (!g) return;
    const { place, course } = g.colonnes;
    if (place === colonnesPosees.place && course === colonnesPosees.course) return;
    const r = faire({ type: 'deplacerAventure', place, course });
    reagir(texteDe(r.message));
  };

  /* ---------- J7 : la porte de glace et le Mont Givre ---------- */

  const auMontGivre = lieu === 'montGivre' && !enVisite;
  const vueNeige = etatNeige(ferme, maintenant);
  /** Le monde d'après la Neige où est le joueur (Mont Braise…), ou `null`. */
  const mondeIci = !enVisite && estMondeAventure(lieu) ? lieu : null;
  const vueMonde = mondeIci ? etatMonde(ferme, mondeIci, maintenant) : null;
  const portailDe = (id: MondeAventureId) => {
    const { ouvert, niveauDeblocage } = etatMonde(ferme, id, maintenant);
    return { ouvert, niveau: niveauDeblocage };
  };
  const portailsMondes = {
    volcan: portailDe('volcan'),
    jungle: portailDe('jungle'),
    espace: portailDe('espace'),
  };
  const horsFerme = auMontGivre || mondeIci !== null;

  /* ---------- Tutoriel : premiers pas, proposition, cartes « Nouveau ! », guide ---------- */

  const tuto = etatTuto(ferme);
  /** Le tuto peut se montrer : à la ferme, chez soi, sans accueil ni carte de compte devant. */
  const tutoPossible =
    !sansTuto &&
    !accueil &&
    !departVersJeux &&
    compte.choix === null &&
    !enVisite &&
    lieu === 'ferme' &&
    voyage === null;
  const etape = tutoPossible ? etapeTuto(ferme) : null;
  const carteBienvenue = etape?.id === 'bienvenue';
  const carteProposition = tutoPossible && tuto.etape === 'propose';
  /** Premiers pas en cours (bandeau en haut, doigt, coins effacés). */
  const premiersPas = etape !== null && etape.id !== 'bienvenue' ? etape : null;
  // Achat : une fois le « + » ouvert, le doigt passe à la mangeoire (même « + » refermé).
  const [suiviEtape, setSuiviEtape] = useState({ etape: tuto.etape, plus: false });
  if (suiviEtape.etape !== tuto.etape) setSuiviEtape({ etape: tuto.etape, plus: false });
  else if (plusOuvert && !suiviEtape.plus) setSuiviEtape({ etape: tuto.etape, plus: true });
  const ctxTuto: ContexteTutoUi = {
    fiche: cochon?.id ?? null,
    cabane: cabaneOuverte,
    nid: nidOuvert,
    plus: plusOuvert,
    plusDejaOuvert: suiviEtape.etape === tuto.etape && suiviEtape.plus,
    confier: confier !== null,
    confirmation: confirmation !== null,
    cochonAConfier: confier ? (cochons.find((c) => peutServir(ferme, c.id).ok)?.id ?? null) : null,
  };
  const vue = premiersPas ? vueTuto(premiersPas, etapeTutoEnAttente(ferme), ctxTuto) : null;
  const garde = premiersPas ? coinGarde(premiersPas) : null;
  /** Ce qui couvre la ferme : pas de doigt ni de voile par-dessus. */
  const couvert =
    defi !== null ||
    course !== null ||
    defisActifs ||
    aventure !== null ||
    enCacheCache ||
    carnet !== null ||
    catalogue ||
    achatOuvert !== null ||
    gardeMangerOuvert ||
    amelioration !== null ||
    dialogue !== null ||
    carteCompte !== null ||
    courrier !== null ||
    offrirA !== null ||
    sansCompte ||
    cartePoupi ||
    carteHeros !== null ||
    aideOuverte ||
    reglagesOuverts ||
    guideOuvert ||
    nouveau !== null ||
    deplacement !== null ||
    anneau !== null ||
    (confirmation !== null && premiersPas?.id !== 'villageois');

  /** Fiche d'un cochon d'Inde, menu du nid ou de la cabane ouverts (menus posés dans la scène). */
  const menuScene =
    menuPorte !== null ||
    (cochon !== null && !dialogue) ||
    (nidOuvert && actionsDuNid.length > 0 && !defi) ||
    cabaneOuverte ||
    menuCulture !== null ||
    deplacement !== null ||
    anneau !== null ||
    construction !== null;
  // La carte du garde-manger compte aussi pour le mode concentration (menuOuvert ci-dessous).
  /** Un menu est ouvert : mode concentration. Tout nouveau menu ou panneau s'ajoute ici. */
  const menuOuvert =
    menuScene ||
    gardeMangerOuvert ||
    amelioration !== null ||
    defisActifs ||
    enCacheCache ||
    reglagesOuverts ||
    plusOuvert ||
    aideOuverte ||
    carnet !== null ||
    catalogue ||
    achatOuvert !== null ||
    confirmation !== null ||
    dialogue !== null ||
    carteCompte !== null ||
    compte.choix !== null ||
    courrier !== null ||
    offrirA !== null ||
    sansCompte ||
    cartePoupi ||
    carteHeros !== null ||
    rangerId !== null ||
    accueil ||
    departVersJeux ||
    carteBienvenue ||
    carteProposition ||
    guideOuvert ||
    nouveau !== null;

  /*
   * Nouvelle version du jeu au retour dans la ferme : on recharge, sauf au milieu d'un mini-jeu,
   * d'une pose, d'un voyage, d'une visite, du bilan d'absence ou d'une carte où l'on écrit ou envoie. La ferme, elle, est gardée à
   * chaque action.
   */
  const occupe =
    bilan !== null ||
    visite !== null ||
    defi !== null ||
    course !== null ||
    defisActifs ||
    aventure !== null ||
    enCacheCache ||
    voyage !== null ||
    construction !== null ||
    deplacement !== null ||
    glisseAventure !== null ||
    dialogue !== null ||
    carteCompte !== null ||
    compte.choix !== null ||
    courrier !== null ||
    offrirA !== null;
  const refOccupe = useRef(occupe);
  useLayoutEffect(() => {
    refOccupe.current = occupe;
  });
  const { finir } = compte;
  useEffect(() => garderAJour({ calme: () => !refOccupe.current, avant: finir }).fin, [finir]);
  const temps = useTemps('farm', compte.joueur?.id ?? null, compte.api, () => !refOccupe.current);

  /** « Go » de la bienvenue : l'étape suivante (la caméra). */
  const tutoGo = () => {
    setSalue(false);
    faire({ type: 'tutoSuivant' });
  };
  /** « Passer » (bienvenue ou bandeau) : les premiers pas sont finis, Piquou dit où est le guide. */
  const tutoPasser = () => {
    const r = faire({ type: 'tutoPasser' });
    if (!r.ok) return;
    tutoPasse.current = true;
    setSalue(false);
    dire(texteDe(r.message));
  };
  /** Proposition (ancienne ferme) : Go relance les premiers pas, Non les range dans le guide. */
  const tutoAccepter = () => {
    setSalue(false);
    faire({ type: 'tutoAccepter' });
  };
  const tutoRefuser = () => {
    const r = faire({ type: 'tutoRefuser' });
    setSalue(false);
    if (r.ok) dire(texteDe(r.message));
  };
  /** « Revoir le tuto » (guide) ou « Tuto » (Réglages) : retour à la bienvenue. */
  const tutoRevoir = () => {
    fermerMenu();
    setGuideOuvert(false);
    setDoigtCourt(null);
    faire({ type: 'tutoRevoir' });
  };
  /** « Montre » d'une tuile du guide : le guide se ferme, le doigt montre l'objet. */
  const montrer = (tuile: TuileGuide) => {
    setGuideOuvert(false);
    setAideOuverte(false);
    setDoigtCourt((d) => ({
      cible: cibleEcran(tuile.montre)!,
      ms: TUTO.doigtGuideMs,
      n: (d?.n ?? 0) + 1,
    }));
  };

  /**
   * Ferme la carte « Nouveau ! » (`parBouton` : son bouton d'un mot). Carte de règles avant la 1re
   * partie : la croix annule le lancement sans marquer la carte vue ; « Jouer » la marque vue et
   * lance la partie guidée (`premiere` lu AVANT d'envoyer `tutoVu`). Sinon la carte est marquée
   * vue (sans message) et le doigt montre l'objet quelques secondes, ou le bouton lance le jeu.
   */
  const fermerNouveau = (parBouton: boolean) => {
    if (!nouveau) return;
    setNouveau(null);
    const suite = fermerCarteNouveau(
      ferme,
      nouveau,
      parBouton,
      faire,
      peutJouerCacheCache(ferme, CHOCOLAT),
    );
    if (!nouveau.avantJeu || parBouton) {
      derniereNouveau.current = heureDeLAppui();
      // La nouveauté rejoint le « Quoi de neuf ? » de Piquou (bulle livre jusqu'à la carte).
      noterAuJournal([{ genre: 'nouveaute', id: nouveau.id }]);
    }
    if (suite.genre === 'cacheCache') demarrerCacheCache(suite.premiere);
    else if (suite.genre === 'course') toucherCourse();
    else if (suite.genre === 'doigt') {
      const { cible } = suite;
      setDoigtCourt((d) => ({ cible, ms: TUTO.doigtNouveauMs, n: (d?.n ?? 0) + 1 }));
    }
  };

  // Étape caméra : le premier vrai geste sur la scène la termine ; « OK » vient après un moment.
  const etapeCamera = premiersPas?.id === 'camera' && !couvert;
  useGesteCamera(etapeCamera, () => faire({ type: 'tutoSuivant' }));
  const [okCamera, setOkCamera] = useState<{ etape: string; ok: boolean }>({
    etape: '',
    ok: false,
  });
  const delaiOk = premiersPas?.boutonApresMs;
  useEffect(() => {
    if (!etapeCamera || delaiOk === undefined) return;
    const id = window.setTimeout(() => setOkCamera({ etape: 'camera', ok: true }), delaiOk);
    return () => window.clearTimeout(id);
  }, [etapeCamera, delaiOk]);
  const boutonCamera =
    premiersPas?.bouton && okCamera.ok && okCamera.etape === premiersPas.id
      ? { texte: premiersPas.bouton, onClick: () => faire({ type: 'tutoSuivant' }) }
      : null;
  if (okCamera.ok && premiersPas?.id !== 'camera') setOkCamera({ etape: '', ok: false });

  // Fin des premiers pas (dernière étape faite) : Piquou le dit ; les cartes « Nouveau ! » attendent.
  const etapeAvant = useRef(tuto.etape);
  useEffect(() => {
    const avant = etapeAvant.current;
    etapeAvant.current = tuto.etape;
    if (tuto.etape !== 'fini' || avant === 'fini' || avant === 'propose') return;
    derniereNouveau.current = Date.now();
    if (!tutoPasse.current && avant !== 'bienvenue') dire(TEXTES_TUTO.fin);
    tutoPasse.current = false;
  }, [tuto.etape, dire]);

  // Cartes « Nouveau ! » : une à la fois, jamais par-dessus un menu, un jeu ou une visite, et
  // espacées de TUTO.ecartNouveautesMs.
  const dues = sansTuto || tuto.etape !== 'fini' ? [] : nouveautesAMontrer(ferme, { maintenant });
  const premiereDue = dues[0]?.id ?? null;
  /** L'icône de la bulle au-dessus de Piquou (étoile > bébé > livre), ou rien. */
  const iconeDuNeuf = iconeBulle({
    recompense: queteATerminer(ferme) || queteDuJourATerminer(ferme),
    journal,
    nouveauteDue: premiereDue !== null,
  });
  // Jamais par-dessus un menu, un jeu, une visite, l'autre île ou les premiers pas.
  const bulleScene =
    iconeDuNeuf !== null &&
    !menuOuvert &&
    !premiersPas &&
    !enVisite &&
    !horsFerme &&
    !enCacheCache &&
    !defi &&
    !course &&
    !aventure &&
    voyage === null
      ? iconeDuNeuf
      : null;
  const libreNouveau =
    premiereDue !== null &&
    !menuOuvert &&
    !defi &&
    !course &&
    !aventure &&
    !enVisite &&
    !horsFerme &&
    voyage === null &&
    !dialogue &&
    !confirmation &&
    !achatOuvert &&
    bilan === null &&
    annonce === null;
  useEffect(() => {
    if (!libreNouveau || premiereDue === null) return;
    const depuis = derniereNouveau.current ?? debutNouveautes - TUTO.ecartNouveautesMs;
    const attente = Math.max(DUREE_ANNONCE_MS, depuis + TUTO.ecartNouveautesMs - Date.now());
    const id = window.setTimeout(() => setNouveau({ id: premiereDue, avantJeu: false }), attente);
    return () => window.clearTimeout(id);
  }, [libreNouveau, premiereDue, debutNouveautes]);

  // L'album d'autocollants, comme ces cartes : jamais par-dessus autre chose, ni un jeu.
  const libreAutocollants =
    !sansTuto && tuto.etape === 'fini' && !menuOuvert && !occupe && !horsFerme && annonce === null;
  useAutocollants(stockage, compte.joueur?.id ?? null, ferme, libreAutocollants);

  // Le doigt court (après une carte ou « Montre ») s'en va seul.
  const nDoigt = doigtCourt?.n;
  const msDoigt = doigtCourt?.ms;
  useEffect(() => {
    if (nDoigt === undefined || msDoigt === undefined) return;
    const id = window.setTimeout(() => setDoigtCourt(null), msDoigt);
    return () => window.clearTimeout(id);
  }, [nDoigt, msDoigt]);

  // La scène montre le cochon d'Inde qui a une envie (cible `cochonEnvie`).
  const cochonEnvie = enScene.find((c) => c.envie !== null)?.id ?? null;
  useEffect(() => reperesTuto.definirCochonEnvie(cochonEnvie), [cochonEnvie]);

  /** Toucher l'arche de départ : l'écran de la course (Courir, meilleure place, prix du jour). */
  const toucherCourse = () => {
    dernierEmplacement.current = performance.now();
    fermerMenu();
    setSalue(false);
    setCourse({ graine: graineAuHasard() });
  };

  /** Popcorn a passé la ligne : game-core calcule le prix (pièces et XP des premières du jour). */
  const arriveeCourse = (place: number) => {
    const r = faire({ type: 'finirCourse', place });
    return { pieces: r.ferme.pieces - ferme.pieces, xp: r.ferme.xp - ferme.xp };
  };

  /** Toucher le Courrier (coin ou boîte aux lettres) : ses lettres (ou, sans compte, la petite carte). */
  const toucherBoite = () => {
    // Le toucher court garde son rôle (le courrier) : l'astuce du déplacement attend.
    dernierEmplacement.current = performance.now();
    fermerMenu();
    setSalue(false);
    if (!compte.joueur) {
      setSansCompte(true);
      return;
    }
    // La carte « Quelle ferme garder ? » passe d'abord.
    if (compte.choix) return;
    setCourrier(VUE_LETTRES);
    void relever();
  };

  // Une notification d'un ami mène ici.
  useAncre(
    [ANCRES_NOTIFICATIONS.courrier],
    !accueil && bilan === null && compte.joueur !== null && compte.choix === null,
    toucherBoite,
  );
  // « Tom te défie ! », sur la page des jeux ou en notification, mène aux défis de la course.
  useAncre(
    [ANCRES_NOTIFICATIONS.defis],
    !accueil && bilan === null && compte.joueur !== null && compte.choix === null,
    () => {
      fermerMenu();
      defis.current?.ouvrir();
    },
  );

  /** Ouvrir un cadeau : le serveur l'ajoute à ma ferme, qui remplace celle de l'appareil. */
  const ouvrirCadeau = async (c: CadeauRecu): Promise<CodeErreur | null> => {
    const r = await compte.echanger((revision) => compte.api.ouvrirCadeau(c.id, revision));
    if (!r.ok) return r.erreur;
    setCourrier(null);
    setSalue(false);
    // game-core n'annonce pas un bébé reçu comme une naissance : on le dit ici.
    const recu = r.apres.cochons.find(
      (x) => x.offertPar && !r.avant.cochons.some((a) => a.id === x.id),
    );
    dire(
      recu
        ? remplir(TEXTES_AMIS.boite.ouvert, { nom: recu.nom })
        : remplir(TEXTES_AMIS.boite.ouvertChampignon, { pseudo: c.dePseudo }),
    );
    annoncer(evenementsEntre(r.avant, r.apres));
    void relever();
    return null;
  };

  /** Offrir (après le « Oui ») : le serveur retire le bébé ou le champignon de ma ferme. */
  const offrir = async (contenu: ContenuCadeau): Promise<CodeErreur | null> => {
    if (!offrirA) return null;
    const ami = offrirA;
    const nom =
      contenu.type === 'cochon'
        ? ferme.cochons.find((x) => x.id === contenu.cochonId)?.nom
        : undefined;
    const r = await compte.echanger((revision) =>
      compte.api.offrirCadeau(ami.id, contenu, revision),
    );
    void relever();
    if (!r.ok) return r.erreur;
    setOffrirA(null);
    setCourrier(null);
    setSelectionId(null);
    setSalue(false);
    dire(
      contenu.type === 'cochon'
        ? remplir(TEXTES_AMIS.offrir.parti, { nom, pseudo: ami.pseudo })
        : remplir(TEXTES_AMIS.offrir.partiChampignon, { pseudo: ami.pseudo }),
    );
    return null;
  };

  /** Visiter : la scène montre la ferme du copain (lecture seule), mes coins se cachent. */
  const visiter = async (ami: AmiChoisi) => {
    fermerMenu();
    setReaction(null);
    const t = heureDeLAppui();
    setVisite({ id: ami.id, pseudo: ami.pseudo, ferme: null, t });
    const r = await chargerVisite(compte.api, ami.id, t);
    setVisite((v) =>
      !v || v.id !== ami.id || v.t !== t
        ? v
        : r.ok
          ? { ...v, pseudo: r.pseudo, ferme: r.ferme }
          : null,
    );
    if (r.ok) setRecentrer((x) => x + 1);
    else dire(texteErreurAmis(r.erreur));
  };

  /** En visite, toucher un cochon d'Inde du copain dit juste son nom. */
  const toucherCochonVisite = (id: string | null) => {
    const c = id && visite?.ferme ? visite.ferme.cochons.find((x) => x.id === id) : undefined;
    if (c && visite)
      reagir(remplir(TEXTES_AMIS.visite.nomCochon, { nom: c.nom, pseudo: visite.pseudo }));
  };

  /** Un dessin pour le copain qu'on visite. */
  const emojiVisite = async (e: EmojiAmiId) => {
    if (!visite || envoiEmoji) return;
    setEnvoiEmoji(true);
    const r = await compte.api.envoyerEmoji(visite.id, e);
    setEnvoiEmoji(false);
    reagir(
      r.ok
        ? remplir(TEXTES_AMIS.visite.motLaisse, { pseudo: visite.pseudo })
        : texteErreurAmis(r.erreur),
    );
  };

  /* ---------- J7 : voyage par la porte de glace ---------- */

  /** Arrivée sur l'autre île : la vue de départ, un mot de départ ou de retour, Piquou au besoin. */
  const arriver = (vers: Lieu) => {
    setLieu(vers);
    setRecentrer((r) => r + 1);
    if (estMondeAventure(vers)) {
      adoptesVisite.current = [];
      reagir(texteDe(messagePortail(ferme, vers)));
      return;
    }
    if (vers === 'montGivre') {
      adoptesVisite.current = [];
      reagir(texteDe(messagePorte(ferme)));
      // Piquou souhaite la bienvenue une seule fois sur cet appareil (il parle peu).
      if (lireStockage(stockage, CLE_ARRIVEE_NEIGE) === null) {
        try {
          stockage.setItem(CLE_ARRIVEE_NEIGE, '1');
        } catch {
          // Stockage refusé : Piquou le redira, rien de grave.
        }
        dire(TEXTES_NEIGE.piquou.arrivee, TEXTES_NEIGE.piquou.conseil);
      }
      return;
    }
    reagir((estMondeAventure(lieu) ? TEXTES_MONDES[lieu] : TEXTES_NEIGE).porte.retour);
    const fete = annonceRetour(adoptesVisite.current);
    adoptesVisite.current = [];
    if (fete) dire(fete);
  };

  /** Le monde d'après la Neige d'un voyage : celui où on va, ou celui qu'on quitte. */
  const mondeDuVoyage = (vers: Lieu): MondeAventureId | null =>
    estMondeAventure(vers) ? vers : vers === 'ferme' ? mondeIci : null;

  /** « Partir » ou « Rentrer » : un voile de neige passe, l'autre île apparaît derrière. */
  const voyager = (vers: Lieu) => {
    fermerMenu();
    setSalue(false);
    setBilan(null);
    setDeplacement(null);
    if (mouvementReduit) {
      arriver(vers);
      return;
    }
    const n = (voyage?.n ?? 0) + 1;
    setVoyage({ vers, n, monde: mondeDuVoyage(vers) });
    window.setTimeout(() => arriver(vers), DUREE_VOYAGE_MS / 2);
    window.setTimeout(() => setVoyage((v) => (v?.n === n ? null : v)), DUREE_VOYAGE_MS);
  };

  /**
   * Toucher un portail vers `vers`. Depuis la ferme, portail fermé : le niveau qu'il faut ; ouvert :
   * le bouton « Partir ». Dans un autre monde : « Rentrer ». Un second toucher ferme le menu.
   */
  const toucherPortail = (vers: Lieu) => {
    if (voyage) return;
    if (menuPorte) {
      setMenuPorte(null);
      return;
    }
    fermerMenu();
    setSalue(false);
    if (vers === 'montGivre' && !neigeOuverte(ferme)) {
      reagir(texteDe(messagePorte(ferme)));
      return;
    }
    if (estMondeAventure(vers) && !etatMonde(ferme, vers, maintenant).ouvert) {
      reagir(texteDe(messagePortail(ferme, vers)));
      return;
    }
    setMenuPorte({ point: dernierAppui.current, vers });
  };
  const pointPorte = menuPorte?.point ?? null;
  const poserMenuPorte = useMemo(
    () =>
      refAvecSortie((el) => {
        placerMenuPorte(el, pointPorte);
      }),
    [pointPorte],
  );

  /* ---------- J7 : apprivoiser les Givre et Poupi ---------- */

  /**
   * Après une action de la Neige : la réaction au geste sur la ligne du bas, la suite (adoption,
   * attente, grotte qui s'ouvre) par Piquou, et la petite fête si quelqu'un vient à la ferme.
   */
  const apresNeige = (r: Resultat) => {
    setSalue(false);
    const { tete, suite } = decouperMessage(r.message);
    reagir(texteDe(tete));
    const adopte = r.neige?.adopte ?? r.monde?.adopte;
    if (r.monde?.pouvoir) {
      // Il vit déjà à la ferme : sa carte dit le pouvoir qu'il gagne.
      setFete((f) => ({ n: (f?.n ?? 0) + 1, point: null }));
      setCarteHeros(r.monde.monde);
      return;
    }
    if (adopte) {
      const c = r.ferme.cochons.find((x) => x.id === adopte);
      if (c) adoptesVisite.current.push({ id: c.id, nom: c.nom });
      setFete((f) => ({ n: (f?.n ?? 0) + 1, point: null }));
      // Poupi : sa carte plein écran dit tout, Piquou se tait.
      if (adopte === CIBLE_POUPI) {
        setCartePoupi(true);
        return;
      }
      if (r.monde && adopte === MONDES[r.monde.monde].heros.type) {
        setCarteHeros(r.monde.monde);
        return;
      }
    }
    // Le nom du nouveau venu d'abord, puis « Ton premier Givre ! » la première fois.
    const pages = r.evenements.map(annonceNeige).filter((t): t is string => t !== null);
    const textes = suite ? [texteDe(suite), ...pages] : pages;
    if (textes.length > 0) dire(...textes);
  };

  /** Un Givre (ou Poupi) prêt vient à la ferme. */
  const adopter = (cible: string) => {
    apresNeige(faire({ type: 'adopterNeige', cible }));
  };

  /** Toucher un Givre sauvage (ou son jeton clavier) : il file dans la forêt, l'aventure commence. */
  const toucherGivre = (id: string) => {
    const givre = vueNeige.givre.find((g) => g.id === id);
    const quoi = toucherGivreVue(givre);
    // Déjà parti en forêt (deuxième appui sur Entrée derrière l'écran plein) : rien.
    if (!givre || quoi === 'rien' || aventure) return;
    fermerMenu();
    setSalue(false);
    if (quoi === 'aventure') {
      suiteAventure.current = null;
      setAventure({
        genre: 'givre',
        graine: graineAuHasard(),
        givre,
        niveau: niveauAventure(ferme.neige?.givreAdoptes ?? 0),
      });
    } else if (quoi === 'adopter') adopter(id);
    else {
      const m = messageGivre(ferme, id, heureDeLAppui());
      if (m) reagir(texteDe(m));
    }
  };

  /** Toucher Poupi (grotte ouverte) : il lance son défi, la glissade. */
  const toucherPoupi = () => {
    const quoi = toucherPoupiVue(vueNeige.poupi);
    if (quoi === 'rien' || aventure) return;
    fermerMenu();
    setSalue(false);
    if (quoi === 'aventure') {
      suiteAventure.current = null;
      setAventure({ genre: 'glissade', graine: graineAuHasard() });
    } else if (quoi === 'adopter') adopter(CIBLE_POUPI);
    else reagir(TEXTES_NEIGE.poupi.fermePleine);
  };

  /**
   * Un flocon (ou un champignon) dans l'aventure : game-core compte, et rend la confiance ; `null`
   * s'il refuse. Le Givre n'est plus sur l'île (ferme changée sur un autre appareil) : on rentre.
   */
  const flocon = (action: Extract<Action, { type: 'momentNeige' | 'gesteNeige' }>) => {
    const r = faire(action);
    if (!r.ok) {
      if (!r.ferme.neige?.givre.some((g) => g.id === action.cible)) {
        setAventure(null);
        reagir(TEXTES_NEIGE.reactions.parti);
      }
      return null;
    }
    suiteAventure.current = r;
    // Adopté (il n'est plus sur l'île) ou jauge pleine : tous ses flocons.
    return r.ferme.neige?.givre.find((g) => g.id === action.cible)?.confiance ?? NEIGE.flocons;
  };

  /** L'aventure se ferme : si quelqu'un vient (ou attend), Piquou l'annonce maintenant. */
  const fermerAventure = () => {
    setAventure(null);
    const r = suiteAventure.current;
    suiteAventure.current = null;
    const m = r?.monde;
    if (r && (r.neige?.adopte || r.neige?.attente || m?.adopte || m?.attente || m?.pouvoir))
      apresNeige(r);
  };
  // Le bouton Retour du téléphone sort du jeu comme « Quitter », puis du monde comme « Rentrer ».
  useRetour(lieu !== 'ferme' && !enVisite, () => {
    if (!voyage) voyager('ferme');
  });
  useRetour(aventure !== null, fermerAventure);

  /** Fin de la glissade : battu, Poupi vient ; sinon rien ne change, on peut rejouer. */
  const arriveeGlissade = (place: number) => {
    if (place !== 1) return { pieces: 0, xp: 0 };
    const r = faire({ type: 'glissadePoupi' });
    suiteAventure.current = r;
    // Ferme pleine : la victoire compte, il viendra dès qu'il y aura une place.
    return {
      pieces: 0,
      xp: 0,
      texte: r.neige?.adopte ? undefined : TEXTES_NEIGE.poupi.fermePleine,
    };
  };

  /** Toucher la grotte de glace : fermée (combien de Givre il manque), ouverte, ou vide. */
  const toucherGrotte = () => {
    fermerMenu();
    setSalue(false);
    reagir(texteDe(messageGrotte(ferme)));
  };

  /* ---------- Les mondes d'après la Neige (Mont Braise…) ---------- */

  /** Toucher un sauvage : il file et l'aventure commence ; prêt, il vient (ou il attend). */
  const toucherSauvageMonde = (id: string) => {
    if (!mondeIci || !vueMonde || aventure) return;
    const sauvage = vueMonde.sauvages.find((x) => x.id === id);
    const quoi = toucherSauvage(sauvage, vueMonde, cochons.length >= capaciteCabane(ferme));
    if (!sauvage || quoi === 'rien') return;
    fermerMenu();
    setSalue(false);
    if (quoi !== 'aventure') {
      // Prêt ou en attente : game-core l'adopte, ou dit gentiment pourquoi il attend.
      apresNeige(faire({ type: 'adopterMonde', monde: mondeIci, cible: id }));
      return;
    }
    suiteAventure.current = null;
    setAventure({
      genre: 'sauvage',
      monde: mondeIci,
      graine: graineAuHasard(),
      sauvage: { id, confiance: sauvage.confiance },
      niveau: vueMonde.adoptes,
    });
  };

  /** Toucher le héros : son défi ; déjà battu mais ferme pleine : il vient dès qu'il y a une place. */
  const toucherHeros = () => {
    if (!mondeIci || !vueMonde || aventure) return;
    fermerMenu();
    setSalue(false);
    if (vueMonde.heros === 'attend') {
      apresNeige(faire({ type: 'herosMonde', monde: mondeIci }));
    } else if (vueMonde.heros === 'defi') {
      suiteAventure.current = null;
      setAventure({ genre: 'heros', monde: mondeIci, graine: graineAuHasard() });
    }
  };
  const toucherRepaire = () => {
    if (!mondeIci) return;
    // Le repaire allumé se touche comme le héros qui attend devant : le défi commence.
    if (vueMonde?.heros === 'defi') return toucherHeros();
    fermerMenu();
    setSalue(false);
    reagir(texteDe(messageRepaire(ferme, mondeIci)));
  };

  /** Un moment réussi (ou un champignon) : rend la nouvelle confiance, `null` si refusé. */
  const momentMonde = (
    type: 'momentMonde' | 'champignonMonde',
    monde: MondeAventureId,
    cible: string,
  ) => {
    const r = faire({ type, monde, cible });
    const encoreLa = mondeDe(r.ferme, monde).sauvages.find((x) => x.id === cible);
    if (!r.ok) {
      if (!encoreLa) {
        setAventure(null);
        reagir(TEXTES_MONDES[monde].reactions.parti);
      }
      return null;
    }
    suiteAventure.current = r;
    return encoreLa?.confiance ?? MONDES[monde].confiance;
  };
  /** Le héros est battu : compté tout de suite, annoncé quand son défi se ferme. */
  const gagnerHeros = (monde: MondeAventureId) => {
    suiteAventure.current = faire({ type: 'herosMonde', monde });
  };
  const jeuMonde =
    aventure?.genre === 'sauvage' || aventure?.genre === 'heros'
      ? JEUX_MONDES[aventure.monde]
      : null;

  /** J4 : ouvre une carte du compte depuis Réglages (le panneau se replie derrière elle). */
  const ouvrirCarteCompte = (carte: 'compte' | 'avis') => {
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
        // J5 : chez un copain, mes coins se cachent ; le bandeau « Chez Lulu » prend le haut.
        enVisite ? 'en-visite' : '',
        // Premiers pas : coins effacés (sauf celui que l'étape montre), bandeau en haut.
        premiersPas ? 'tuto-actif' : '',
        garde ? `tuto-garde-${garde}` : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onPointerDownCapture={retenirAppui}
      // Pour les tests : l'objet déplacé, la case visée, sa rotation et si la pose va.
      // Pour les tests : le mode construction (étage, sorte, coin du fantôme, verdict).
      data-construction={
        construction
          ? `${construction.etage} ${construction.sorte ?? '-'} ${construction.coin ? `${construction.coin.i},${construction.coin.j}` : '-'} ${verdict?.ok ? 'valide' : 'refuse'}`
          : undefined
      }
      data-deplacement={
        deplacementScene
          ? `${deplacementScene.objet} ${deplacementScene.coin ? `${deplacementScene.coin.i},${deplacementScene.coin.j}` : 'hors'} ${deplacementScene.rotation} ${deplacementScene.valide ? 'valide' : 'refuse'}`
          : undefined
      }
    >
      <Canvas
        className="scene"
        shadows="percentage"
        // Pas d'anticrénelage sur le canvas lui-même : la scène est lissée dans la passe maquette
        // (RenduMaquette), le canvas ne reçoit qu'un quad plein écran et les barres. Avec
        // l'anticrénelage, chaque image écrivait 4 échantillons par pixel puis les fusionnait
        // (coûteux sur les cartes graphiques d'ordinateur portable).
        gl={{ antialias: false }}
        // Jeu léger : le carnet et les mini-défis couvrent toute la ferme, la 3D se met en pause
        // derrière eux (dernière image gardée, redessinée seulement si l'écran change de taille).
        frameloop={
          carnet || defi || catalogue || course || defisActifs || aventure ? 'demand' : 'always'
        }
        camera={{ position: [10, 10, 10], fov: FOV_PRAIRIE, near: 1, far: 400 }}
        role="img"
        aria-label={TI.scene}
        onPointerMissed={fermerMenu}
      >
        <Cadrage />
        <ReperesTuto />
        {mondeIci && vueMonde ? (
          <SceneMonde
            key={mondeIci}
            monde={mondeIci}
            sauvages={vueMonde.sauvages}
            heros={vueMonde.heros}
            onToucherSauvage={toucherSauvageMonde}
            onToucherHeros={toucherHeros}
            onToucherRepaire={toucherRepaire}
            onToucherPortail={() => toucherPortail('ferme')}
            onAutre={fermerMenu}
            recentrer={recentrer}
            mouvementReduit={mouvementReduit}
          />
        ) : auMontGivre ? (
          <MontGivre
            givres={vueNeige.givre}
            poupi={vueNeige.poupi}
            onToucherGivre={toucherGivre}
            onToucherPoupi={toucherPoupi}
            onToucherGrotte={toucherGrotte}
            onToucherPorte={() => toucherPortail('ferme')}
            onAutre={fermerMenu}
            recentrer={recentrer}
            mouvementReduit={mouvementReduit}
          />
        ) : (
          <AvecCacheCache suivi={suiviCacheCache}>
            {(partieEnScene) => (
              <Prairie
                cochons={enScene}
                sale={fermeVue.proprete < SOINS.seuilSale}
                propreteCabane={fermeVue.proprete}
                selectionId={enVisite ? null : selectionId}
                onSelection={
                  enVisite ? toucherCochonVisite : enModeConstruction ? rienDuTout : surSelection
                }
                onCabane={enVisite ? undefined : toucherCabane}
                etageVu={enVisite ? null : etageVuScene}
                fantomeModule={
                  viseeFantome && !enVisite ? { ...viseeFantome, ok: verdict?.ok ?? false } : null
                }
                placesModule={construction?.sorte && !enVisite ? placesBrillent : undefined}
                immobileId={enVisite || enCacheCache ? null : selectionId}
                onPositionEcran={surPosition}
                recentrer={recentrer}
                mouvementReduit={mouvementReduit}
                nid={nid}
                nidsEnPlus={nidsEnPlus}
                onToucherNid={enVisite || enModeConstruction ? undefined : toucherNid}
                onToucherTerrain={enVisite || enModeConstruction ? undefined : toucherTerrain}
                onToucherParcelle={enVisite || enModeConstruction ? undefined : toucherParcelle}
                onToucherArbre={enVisite || enModeConstruction ? undefined : toucherArbre}
                onToucherPot={enVisite || enModeConstruction ? undefined : toucherPot}
                onToucherGardeManger={
                  enVisite || enModeConstruction ? undefined : toucherGardeManger
                }
                marche={marcheVue}
                departs={enVisite ? [] : departs}
                onToucherVillageois={enVisite || enModeConstruction ? undefined : toucherVillageois}
                onToucherEmplacement={
                  enVisite || enModeConstruction ? undefined : toucherEmplacement
                }
                boite={{ drapeau: !enVisite && amis.drapeau }}
                onToucherBoite={enVisite || enModeConstruction ? undefined : toucherBoite}
                onToucherPiquou={enVisite || enModeConstruction ? undefined : ouvrirAide}
                course
                onToucherCourse={enVisite || enModeConstruction ? undefined : toucherCourse}
                deplacement={enVisite || enCacheCache ? null : deplacementScene}
                cacheCache={enVisite ? null : partieEnScene}
                porteGlace={
                  enVisite ? null : { ouverte: vueNeige.ouvert, niveau: NEIGE.niveauDeblocage }
                }
                aventures={glisseAventure?.colonnes ?? colonnesPosees}
                pieceSoulevee={glisseAventure?.piece ?? null}
                onToucherPorteGlace={
                  enVisite || enCacheCache || enModeConstruction
                    ? undefined
                    : () => toucherPortail('montGivre')
                }
                fleursDe={aSonPouvoir(fermeVue, 'chocolat') ? CHOCOLAT : null}
                voleDe={aSonPouvoir(fermeVue, 'popcorn') ? 'popcorn' : null}
                portailsMondes={enVisite ? null : portailsMondes}
                onToucherPortailMonde={
                  enVisite || enCacheCache || enModeConstruction ? undefined : toucherPortail
                }
              />
            )}
          </AvecCacheCache>
        )}
        <GesteAventures
          actif={gesteActif && !enVisite && !horsFerme && deplacement === null}
          onSoulever={souleverAventure}
          onViser={viserAventure}
          onLacher={lacherAventure}
          onAnnuler={() => setGlisseAventure(null)}
        />
        <GestePlacement
          actif={gesteActif && !enVisite && !horsFerme}
          presents={presents}
          disposition={ferme.disposition}
          taille={tailleGrille(ferme)}
          cases={rectangleFerme(ferme)}
          choisi={deplacement?.ajuste ? deplacement.objet : null}
          retenu={(objet) => texteRetenu(ferme, objet)}
          onRetenu={reagir}
          onSoulever={soulever}
          onViser={viser}
          onLacher={lacher}
          onAnnuler={annulerGlisse}
          onToucherCourt={toucherObjet}
          onToucherAilleurs={anneau ? fermerAnneau : validerDeplacement}
          boutons={refBarre}
          centreBoutons={centreBarre}
          anneau={anneau?.objet ?? null}
          aUnAnneau={(objet) => boutonsAnneau(ferme, objet).length > 0}
          onLever={ouvrirAnneau}
          boutonsAnneau={refAnneau}
          centreAnneau={centreAnneau}
        />
        <GesteModule
          actif={construction !== null && rangerId === null && !enVisite && !horsFerme}
          sorte={construction?.sorte ?? null}
          etage={etageCible}
          coin={construction?.coin ?? null}
          onPrendre={prendreFantome}
          onViser={viserFantome}
          onLacher={lacherFantome}
          onToucher={toucherConstruction}
          barre={refBarreFantome}
          tiroir={refTiroir}
        />
      </Canvas>

      {/* Titre pour les lecteurs d'écran : à l'œil, la ferme suffit. */}
      <h1 className="masque">{TI.titre}</h1>

      <div className={coin(false, 'haut-gauche')}>
        {/* Une seule ligne fine et discrète en haut (demande de Fabio) : niveau, XP, pièces. */}
        <div className="barre-progres" data-testid="barre-progres" data-evite-menu="">
          <BarreNiveau niveau={niveauDe(ferme.xp)} />
          <CompteurCochons nombre={cochons.length} places={capaciteCabane(ferme)} />
          {auMontGivre && <PastilleAdoptions stock={vueNeige.adoptions.stock} />}
          {mondeIci && vueMonde && (
            <PastilleAdoptions stock={vueMonde.adoptions.stock} monde={mondeIci} />
          )}
          <PastillePieces pieces={ferme.pieces} mouvementReduit={mouvementReduit} />
        </div>
      </div>

      <div className={coin(false, 'haut-droite')}>
        <BoutonReglages
          ouvert={reglagesOuverts}
          onOuvrir={() => {
            setReglagesOuverts(true);
            setPlusOuvert(false);
            setAideOuverte(false);
            setMenuNid(null);
            setMenuCulture(null);
            setMenuCabane(null);
            setConfier(null);
          }}
        />
      </div>

      <div className="zone zone-jetons" hidden={!auMontGivre}>
        <MontGivreClavier
          givres={vueNeige.givre.map((g) => g.id)}
          poupi={vueNeige.poupi.etat === 'grotteOuverte'}
          onGivre={toucherGivre}
          onPoupi={toucherPoupi}
          onGrotte={toucherGrotte}
          onPorte={() => {
            dernierAppui.current = null;
            toucherPortail('ferme');
          }}
        />
      </div>

      {mondeIci && vueMonde && (
        <div className="zone zone-jetons">
          <MondeClavier
            monde={mondeIci}
            sauvages={vueMonde.sauvages.map((x) => x.id)}
            heros={vueMonde.heros === 'defi' || vueMonde.heros === 'attend'}
            onSauvage={toucherSauvageMonde}
            onHeros={toucherHeros}
            onRepaire={toucherRepaire}
            onRentrer={() => {
              dernierAppui.current = null;
              toucherPortail('ferme');
            }}
          />
        </div>
      )}

      <div className="zone zone-jetons" hidden={enVisite || horsFerme || enCacheCache}>
        <PorteClavier
          onToucher={(vers) => {
            dernierAppui.current = null;
            toucherPortail(vers);
          }}
        />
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
          onConstruire={ouvrirConstruction}
        />
        <NidClavier ouvert={nidOuvert} onToucher={() => ouvrirNid(null)} />
        <BoiteClavier drapeau={amis.drapeau} onToucher={toucherBoite} />
        <PiquouClavier ouverte={aideOuverte} onToucher={ouvrirAide} />
        <CourseClavier onToucher={toucherCourse} />
        <VillageoisClavier
          villageois={villageois}
          actifId={confier}
          onToucher={toucherVillageois}
        />
        <EmplacementsClavier
          onToucher={toucherEmplacement}
          installes={ACHATS_EMPLACEMENT.filter((a) => presents.includes(a))}
        />
        <TerrainsClavier cotes={marcheVue.terrains?.cotes ?? []} onToucher={toucherTerrain} />
        <CulturesClavier
          pots={potsPresents(ferme).map((p) => POTS.indexOf(p))}
          parcelles={ferme.potager.length}
          arbres={ferme.verger.length}
          ouvert={menuCulture}
          onPot={potAuClavier}
          onParcelle={parcelleAuClavier}
          onArbre={arbreAuClavier}
          gardeManger={TEXTES_CULTURES.gardeManger.titre}
          onGardeManger={toucherGardeManger}
          onSerre={presents.includes('serre') ? cueillirLaSerre : undefined}
        />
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
      {visite && (
        <BandeauVisite
          pseudo={visite.pseudo}
          chargement={visite.ferme === null}
          onRetour={quitterVisite}
          onEmoji={(e) => void emojiVisite(e)}
          envoi={envoiEmoji}
        />
      )}

      <div className="zone zone-messages">
        {premiersPas && vue && (
          <BandeauTuto vue={vue} onPasser={tutoPasser} bouton={boutonCamera} />
        )}
        {bilan && !aideOuverte && !enVisite && (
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
            (annonce !== null || (bulle.ouverte && !villageoisActif && !premiersPas)) &&
            !aideOuverte &&
            !bilan &&
            !enVisite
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

      {/* Bulle à icône au-dessus de Piquou dans la ferme : il y a du neuf (rendu COUR-B-icone). */}
      {bulleScene && (
        <BulleScenePiquou
          icone={bulleScene}
          mouvementReduit={mouvementReduit}
          onToucher={ouvrirAide}
        />
      )}

      <div className={coin(false, 'bas-gauche')}>
        {/* Le courrier dans le coin (rendu COUR-B-icone) : copains, cadeaux et dessins. */}
        <BoutonCourrier
          nombre={nombreALire(amis.nouvelles)}
          ouvert={courrier !== null || sansCompte}
          onToucher={toucherBoite}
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
          entrees={horsFerme ? ENTREES_HORS_FERME : undefined}
          onBasculer={() => {
            setPlusOuvert((o) => !o);
            setReglagesOuverts(false);
            setAideOuverte(false);
            setMenuNid(null);
            setMenuCulture(null);
            setMenuCabane(null);
            setConfier(null);
          }}
          onEntree={(entree) => {
            setPlusOuvert(false);
            if (entree === 'carnet') {
              // Étape « carnet » des premiers pas : ouvrir le carnet la termine.
              const finCarnet = actionOuvertureCarnet(ferme);
              if (finCarnet) faire(finCarnet);
              setSelectionId(null);
              setAideOuverte(false);
              setCarnet(pagesNouvelles(ferme, lireVues(lireStockage(stockage, CLE_CARNET_VU))));
              return;
            }
            setAideOuverte(false);
            setSelectionId(null);
            setCatalogue(true);
          }}
        />
      </div>

      {anneau && boutonsDeLAnneau.length > 0 && (
        <AnneauObjet
          ref={refAnneau}
          objet={anneau.objet}
          boutons={boutonsDeLAnneau}
          confirmeVente={anneau.confirmeVente}
          focus={anneau.clavier}
          onBouton={boutonAnneau}
        />
      )}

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
          onDonner={donner}
          onJouer={peutJouerCacheCache(ferme, cochon.id) ? lancerCacheCache : undefined}
          onGarder={(garde) =>
            lancer({ type: 'garder', cochonId: cochon.id, garde }, TI.animations.calin)
          }
          onNourrir={nourrir}
          onVide={stockVide}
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

      {menuPorte && (
        <MenuPorte
          ref={poserMenuPorte}
          sens={menuPorte.vers === 'ferme' ? 'rentrer' : 'partir'}
          monde={mondeDuVoyage(menuPorte.vers)}
          onAller={() => voyager(menuPorte.vers)}
        />
      )}

      {fete && <FeteNeige key={`fete-${fete.n}`} point={fete.point} monde={mondeIci} />}
      {voyage && <VoyageNeige key={`voyage-${voyage.n}`} monde={voyage.monde} />}
      {cartePoupi && <CartePoupi onFermer={() => setCartePoupi(false)} />}
      {carteHeros && <CarteHeros monde={carteHeros} onFermer={() => setCarteHeros(null)} />}

      {nidOuvert && actionsDuNid.length > 0 && !defi && (
        <MenuNid
          ref={poserMenuNid}
          actions={actionsDuNid}
          apparence={apparenceNid(ferme, nidDuMenu)}
          onAction={actionNid}
        />
      )}

      {menuCulture && (
        <MenuCulture
          key={`${menuCulture.genre}-${menuCulture.n}`}
          ref={poserMenuCulture}
          genre={menuCulture.genre}
          n={menuCulture.n}
          ferme={ferme}
          onChoisir={planterCulture}
        />
      )}

      {gardeMangerOuvert && (
        <CarteGardeManger
          ferme={ferme}
          onAcheterGranules={acheterGranules}
          onAgrandir={setAchatOuvert}
          onFermer={() => setGardeMangerOuvert(false)}
        />
      )}

      {amelioration && (
        <CarteAmelioration
          ferme={ferme}
          objet={amelioration}
          onAcheter={ameliorer}
          onFermer={() => setAmelioration(null)}
        />
      )}

      {cabaneOuverte && (
        <MenuCabane
          ref={poserMenuCabane}
          actions={actionsDeLaCabane}
          agrandir={evolution}
          nettoyerConseille={boutonDuConseil === 'nettoyer'}
          onAction={actionCabane}
          nomRanger={moduleTouche ? nomModule(moduleTouche) : undefined}
          etages={etagesMaison}
          etageVu={etageVu}
          onEtage={choisirEtageVu}
        />
      )}

      {construction && (
        <TiroirMaison
          ref={refTiroir}
          cartes={cartesTiroir(ferme)}
          etages={etagesTiroir(ferme)}
          etage={construction.etage}
          sorte={construction.sorte}
          onSorte={choisirSorte}
          onEtage={choisirEtageCible}
          onFermer={fermerConstruction}
        />
      )}

      {viseeFantome && (
        <BarreFantome
          ref={refBarreFantome}
          valide={verdict?.ok ?? false}
          refus={verdict && !verdict.ok ? verdict.texte : null}
          glisse={construction?.glisse ?? false}
          nom={remplir(TM.menu.fantome, {
            nom: modeleModuleNom(viseeFantome.sorte),
            etage: viseeFantome.etage,
          })}
          onPoser={poserFantome}
          onAnnuler={annulerFantome}
        />
      )}

      {moduleARanger && (
        <Dialogue
          titre={nomModule(moduleARanger)}
          onAnnuler={() => setRangerId(null)}
          classe="dialogue-ranger"
        >
          <Illustration emoji={ICONES_MAISON[moduleARanger.sorte]} classe="dialogue-illustration" />
          <div className="dialogue-boutons">
            <button
              type="button"
              className="bouton dialogue-bouton secondaire"
              data-focus-depart=""
              onClick={() => setRangerId(null)}
            >
              {TM.menu.annuler}
            </button>
            <button
              type="button"
              className="bouton dialogue-bouton principal"
              data-testid="confirmer-ranger"
              onClick={rangerModule}
            >
              {TM.menu.ranger}
            </button>
          </div>
        </Dialogue>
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

      {catalogue && (
        <Catalogue
          ferme={ferme}
          onChoisir={(id) => {
            // Un terrain : la carte dit de quel côté, comme le panneau de la scène.
            const terrains = estExtension(id) ? marcheEnScene(ferme).terrains : null;
            setCoteAchat(terrains?.cotes[0] ?? null);
            setAchatOuvert(id);
          }}
          onSortir={sortirDeLaReserve}
          onFermer={() => setCatalogue(false)}
        />
      )}

      {achatOuvert && (
        <CarteAchat
          achat={ACHATS.find((a) => a.id === achatOuvert) ?? ACHATS[0]!}
          etat={etatAchat(ferme, achatOuvert)}
          confortPlein={confortFerme(ferme) >= CONFORT.max}
          sousTitre={
            coteAchat && estExtension(achatOuvert)
              ? TEXTES_MARCHE.extensions.cotes[coteAchat]
              : undefined
          }
          onAcheter={acheterOuvert}
          onRetour={
            catalogue || gardeMangerOuvert
              ? () => {
                  setAchatOuvert(null);
                  setCoteAchat(null);
                }
              : undefined
          }
          onFermer={() => {
            setAchatOuvert(null);
            setCoteAchat(null);
            setCatalogue(false);
            setGardeMangerOuvert(false);
          }}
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

      {reglagesOuverts && (
        <Reglages
          onFermer={() => setReglagesOuverts(false)}
          mouvementReduit={mouvementReduit}
          imposeParSysteme={systemeReduit}
          onMouvementReduit={(oui) => changerReglage({ mouvementReduit: oui })}
          effets={reglages.effets}
          effetsAvant={reglages.effetsAvant}
          onEffets={(effets, effetsAvant) => changerReglage({ effets, effetsAvant })}
          volumeMusique={reglages.volumeMusique}
          volumeMusiqueAvant={reglages.volumeMusiqueAvant}
          onVolumeMusique={(volumeMusique, volumeMusiqueAvant) =>
            changerReglage({ volumeMusique, volumeMusiqueAvant })
          }
          musique={reglages.musique}
          onMusique={(m) => changerReglage({ musique: m })}
          joueur={compte.joueur}
          sauvegarde={compte.etat}
          onCompte={() => ouvrirCarteCompte('compte')}
          onAvis={() => ouvrirCarteCompte('avis')}
          onJeux={() => void apres(compte.finir(), () => location.assign(ADRESSE_PORTAIL))}
          onTuto={tutoRevoir}
        />
      )}
      {carteCompte === 'compte' && (
        <Compte
          api={compte.api}
          fermeLocale={compte.fermePourNouveauCompte}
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
      {compte.choix && (
        <ChoixFerme
          locale={ferme}
          serveur={compte.choix.serveur}
          maintenant={maintenant}
          onChoisir={(g) => void compte.choisir(g)}
        />
      )}

      {/* « Quelle ferme garder ? » attend : pas de cadeau avant (la ferme n'est pas rattachée). */}
      {courrier && !offrirA && !compte.choix && (
        <Courrier
          api={compte.api}
          nouvelles={amis.nouvelles}
          vue={courrier}
          onVue={setCourrier}
          onFermer={fermerCourrier}
          onAjouter={() =>
            void apres(compte.finir(), () =>
              location.assign(`${ADRESSE_PORTAIL}${ANCRES_NOTIFICATIONS.amis}`),
            )
          }
          onVisiter={(ami) => void visiter(ami)}
          onOffrir={setOffrirA}
          onOuvrir={ouvrirCadeau}
          onRelever={() => void relever()}
        />
      )}
      {offrirA && !compte.choix && (
        <Offrir
          ami={offrirA}
          ferme={ferme}
          maintenant={maintenant}
          onOffrir={offrir}
          onRetour={() => {
            // La flèche : retour à la fiche de cet ami.
            setCourrier({ vue: 'ami', id: offrirA.id });
            setOffrirA(null);
          }}
          onFermer={fermerCourrier}
        />
      )}
      {sansCompte && (
        <CarteSansCompte
          onCompte={() => ouvrirCarteCompte('compte')}
          onFermer={() => setSansCompte(false)}
        />
      )}
      {departVersJeux && !accueil && <div className="page-accueil" aria-hidden="true" />}
      {accueil && (
        <EcranAccueil onPret={entrerDansLaFerme} sauvegarde={compte.lue} effets={reglages.effets} />
      )}

      {carnet && (
        <Carnet ferme={ferme} maintenant={maintenant} nouvelles={carnet} onFermer={fermerCarnet} />
      )}

      {course && (
        <Course
          key={course.graine}
          graine={course.graine}
          restantes={coursesPayeesRestantes(ferme, maintenant)}
          meilleure={etatCourse(ferme).meilleure}
          onArrivee={arriveeCourse}
          onFermer={() => setCourse(null)}
          mouvementReduit={mouvementReduit}
          defis={
            compte.joueur
              ? {
                  attendent: defisAttendent,
                  ouvrir: () => {
                    setCourse(null);
                    defis.current?.ouvrir();
                  },
                }
              : undefined
          }
        />
      )}
      {compte.joueur && !accueil && (
        <DefisFerme
          key={compte.joueur.id}
          ref={defis}
          api={compte.api}
          joueurId={compte.joueur.id}
          avatar={avatarDe(compte.joueur)}
          stockage={stockage}
          cochons={ferme.cochons}
          mouvementReduit={mouvementReduit}
          calme={libreAutocollants}
          debutant={!sansTuto && tuto.etape !== 'fini' && tuto.etape !== 'propose'}
          fini={temps.fini}
          onActif={setDefisActifs}
          onAttendent={setDefisAttendent}
          onEssayer={essayerAmeliorations}
        />
      )}

      {aventure?.genre === 'givre' && (
        <Aventure
          key={aventure.graine}
          graine={aventure.graine}
          givre={aventure.givre}
          niveau={aventure.niveau}
          champignons={ferme.champignons}
          onFlocon={() => flocon({ type: 'momentNeige', cible: aventure.givre.id })}
          onChampignon={() =>
            flocon({
              type: 'gesteNeige',
              cible: aventure.givre.id,
              geste: 'offrir',
              nourriture: 'champignons-exotiques',
            })
          }
          onGagne={fermerAventure}
          onFermer={fermerAventure}
          mouvementReduit={mouvementReduit}
        />
      )}
      {aventure?.genre === 'glissade' && (
        <Course
          key={aventure.graine}
          variante="glissade"
          graine={aventure.graine}
          restantes={0}
          meilleure={null}
          onArrivee={arriveeGlissade}
          onFermer={fermerAventure}
          mouvementReduit={mouvementReduit}
        />
      )}

      {aventure?.genre === 'sauvage' && jeuMonde && (
        <jeuMonde.Aventure
          key={aventure.graine}
          graine={aventure.graine}
          sauvage={aventure.sauvage}
          niveau={aventure.niveau}
          champignons={ferme.champignons}
          onMoment={() => momentMonde('momentMonde', aventure.monde, aventure.sauvage.id)}
          onChampignon={() => momentMonde('champignonMonde', aventure.monde, aventure.sauvage.id)}
          onGagne={fermerAventure}
          onFermer={fermerAventure}
          mouvementReduit={mouvementReduit}
        />
      )}
      {aventure?.genre === 'heros' && jeuMonde && (
        <jeuMonde.DefiHeros
          key={aventure.graine}
          graine={aventure.graine}
          onGagne={() => gagnerHeros(aventure.monde)}
          onFermer={fermerAventure}
          mouvementReduit={mouvementReduit}
        />
      )}

      {cacheCache && (
        <PartieCacheCache
          lancee={cacheCache}
          suivi={suiviCacheCache}
          fin={finCacheCache.fin}
          onFini={finirCacheCache}
          onRejouer={lancerCacheCache}
          onFermer={fermerCacheCache}
          mouvementReduit={mouvementReduit}
        />
      )}

      {premiersPas && vue?.cible && !couvert && (
        <DoigtGuide
          key={`tuto-${premiersPas.id}`}
          cible={vue.cible}
          voile={vue.cible.genre !== 'geste'}
          mouvementReduit={mouvementReduit}
        />
      )}
      {!premiersPas && doigtCourt && !couvert && (
        <DoigtGuide
          key={`court-${doigtCourt.n}`}
          cible={doigtCourt.cible}
          voile={false}
          mouvementReduit={mouvementReduit}
        />
      )}
      {(carteBienvenue || carteProposition) && (
        <CarteAccueilTuto
          genre={carteBienvenue ? 'bienvenue' : 'proposition'}
          onGo={carteBienvenue ? tutoGo : tutoAccepter}
          onNon={carteBienvenue ? tutoPasser : tutoRefuser}
        />
      )}
      {nouveau && (
        <CarteNouveau
          id={nouveau.id}
          onBouton={() => fermerNouveau(true)}
          onFermer={() => fermerNouveau(false)}
        />
      )}
      {aideOuverte && (
        <CartePiquou
          onFermer={() => setAideOuverte(false)}
          conseil={texteDuCactus(ferme, false)}
          niveau={niveauDe(ferme.xp)}
          quete={queteEnCours(ferme)}
          quetesDuJour={quetesDuJourEnCours(ferme)}
          journal={journal}
          onRecompense={recompenseQuete}
          onRecompenseDuJour={recompenseQueteDuJour}
          onGuide={() => {
            setAideOuverte(false);
            setGuideOuvert(true);
          }}
        />
      )}
      {guideOuvert && (
        <GuidePiquou
          niveau={niveauDe(ferme.xp).niveau}
          onFermer={() => setGuideOuvert(false)}
          onMontre={montrer}
          onRevoir={tutoRevoir}
        />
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
