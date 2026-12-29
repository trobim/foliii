/**
 * Page de démonstration de la scène (serveur de développement : `/src/scene/galerie.html`),
 * pour regarder et capturer les modèles sans l'interface :
 * - `?vue=types` (défaut) : la galerie de toutes les races, les héros et un bébé ;
 * - `?vue=ferme` : la Prairie avec 8 cochons d'Inde (dont des bébés) et le duo en sieste au nid ;
 *   `&nid=plat|prepare|dore|occupe` choisit l'apparence du nid (`&dore=1` : sieste dans un nid doré) ;
 *   toucher le nid passe à l'apparence suivante ;
 * - `?vue=naissance` : la Prairie, puis un bébé (Doré) qui apparaît avec un ressort (`?delai=` ms).
 * - `?vue=villageois` (J3) : les 4 villageois de près, avec chacune des bulles de commande et
 *   d'envie, la mangeoire et l'abreuvoir.
 * - `?vue=marche` (J3) : la Prairie avec 3 villageois à la barrière, une envie (Popcorn veut du
 *   foin) et les emplacements ; `&achats=mangeoire,abreuvoir,cabane,cabaneEtage,cabaneManoir`
 *   les installe (niveau de cabane 1 à 4, ou `&cabane=3` ; `&evolue=1` : la cabane monte d'un
 *   niveau après `?delai=` ms, avec son pop),
 *   `&niveau=1` met un cadenas sur l'abreuvoir. Après `?delai=` ms : saut de joie de Popcorn,
 *   Marius arrive, et Mamie Rose part avec le bébé Abyssin (`&depart=0` pour ne pas le faire).
 *   `&deplacer=foin&vers=4,5` montre un déplacement en cours (cases possibles en vert, objet
 *   soulevé sur la case visée, en rouge doux si elle est refusée, chemin tel qu'il serait si la
 *   pose est acceptée) ; aussi `deplacer=cabane` (`&deplacer=cabane&vers=3,3&rotation=1`), `nid`,
 *   `piquou` ou `boite`. `&poser=nid:5,5;piquou:6,1:2;cabane:4,4:2` pose des objets ailleurs
 *   (coin i,j et rotation facultative, sans vérification ; le chemin est recalculé) ;
 *   `&nid=occupe` y met le duo en sieste. Tout marche aux 4 niveaux (`&cabane=1..4`).
 *   `&cochons=0` : sans cochons d'Inde (pour bien voir la cabane et le chemin).
 * - Extensions (vue `marche`) : `&ext=gauche` (ou `arriere`, `droite`, `avant`) achète le Jardin
 *   des copains de ce côté (ferme agrandie, une seule clôture, la route recule devant, 2e nid
 *   dans la bande ; `&nid2=plat|prepare|dore|occupe` son apparence) ;
 *   `&ext=gauche:copains,arriere:potager,droite:verger` achète chaque extension de son côté
 *   (`&nid3=`, `&nid4=` : apparence du nid du potager et du verger) ; `&terrain=disponible`
 *   (ou `pasAssez`, `niveau`) montre le terrain à vendre de l'extension suivante sur le premier
 *   côté libre (`&cote=` en choisit un autre ; toucher le terrain l'achète dans la vitrine).
 * - Potager et verger (vue `marche`, avec `&ext=…:potager` ou `…:verger`) : `&etapes=toutes`
 *   (défaut : toutes les étapes à la fois), `pret` (tout est prêt) ou `vide` ; ou, parcelle par
 *   parcelle, `&potager=vide,carotte:graine,salade:pousse,pissenlit:moitie,carotte:pret,salade:pret`
 *   et `&verger=pommier:adulte:3,poirier:jeuneArbre,cerisier:pousse` (étape `vide`, `pousse`,
 *   `jeuneArbre` ou `adulte:fruits`). Toucher une parcelle ou un arbre le fait pousser d'une étape.
 * - `?vue=cultures` : parcelles du potager et arbres du verger à toutes les étapes, de près.
 * - `?vue=plantations` : les petits pots à toutes les étapes (carotte, salade, pissenlit), le
 *   garde-manger plein et vide, et un cochon d'Inde pour l'échelle. Toucher un pot le fait
 *   pousser d'une étape, toucher un garde-manger le vide ou le remplit.
 * - J6 : `&constructions=1` (vue `marche`) pose les 9 constructions (avec `&cabane=4` : 14 × 14) ;
 *   `&constructions=fontaine,serre` : celles-là. `?vue=objet&id=fontaine|grandeRoue|serre` : un grand
 *   objet seul, fond transparent (`&prets=0..3` : champignons de la serre).
 * - `?vue=ameliorations` : les 5 allures du garde-manger, de l'abreuvoir et de la mangeoire ;
 *   `?vue=objet&id=mangeoire&allure=4&haut=2` : une seule, fond transparent.
 * - J5 : `&boite=0|1` (vues `ferme` et `marche`) pose la boîte aux lettres, drapeau baissé ou
 *   levé ; la toucher lève ou baisse le drapeau. `?vue=boite` : les deux boîtes de près.
 * - Coin des aventures (vue `marche`) : la place des cristaux et la piste de la course, au fond.
 * - J7 : `&glace=0|1` (vues `ferme` et `marche`) : cristal Neige terne et pancarte, ou allumé ;
 *   (avant le 19 décembre 2026 : la porte de glace au bord gauche), fermée
 *   (pancarte « cadenas 10 ») ou ouverte (tourbillon, brume) ; la toucher l'ouvre ou la ferme.
 *   `?vue=montgivre` : l'île du Mont Givre avec 4 Givre (timide, curieux, gourmand, et un à la
 *   jauge pleine) ; `&poupi=cache|ouverte|retrouve` (défaut : ouverte) ; toucher un Givre ou
 *   Poupi le choisit (la vue le centre) et lui donne un flocon, toucher la grotte fermée l'ouvre,
 *   toucher ailleurs ferme le choix. `?vue=neige` : les objets de la Neige de près.
 * - Mondes d'après la Neige : `?vue=monde&monde=volcan` (`&heros=ferme|defi|attend|parti`).
 *   `?vue=jeu&monde=volcan` : son aventure, `&jeu=heros` : le défi du héros (`&niveau=`, `&graine=`).
 * - Cache-cache : `?vue=cachecache` lance une partie avec Chocolat dans la ferme (par défaut avec
 *   la cachette maison, la cachette en foin et le tunnel ; `&constructions=` comme la vue
 *   `marche`, `&graine=` tire une autre partie). Toucher les cachettes pendant la recherche.
 *   `&carotte=ms` : une carotte à ce moment (le petit bout de Chocolat dépasse) ; `&fouiller=ms`
 *   : deux mauvaises cachettes touchées à ce moment ; `&trouver=ms` : la bonne touchée ;
 *   `&fermer=ms` : la partie s'arrête ce temps après la fin (le vrai Chocolat revient).
 *   `&debut=ms` : la partie commence après ce délai. Les moments se lisent à l'horloge de la
 *   partie (démo comprise) ; `body[data-cache-cache]` donne « phase:ms » pour les captures.
 *   Le bandeau du mini-jeu (CacheCacheHud) est affiché par-dessus ; `&premiere=1` : première
 *   partie guidée (doigt au début de la recherche, carotte guidée).
 * - Maison en modules (vue `marche`) : `&maison=demo` pose une maison complète sur 3 étages
 *   (chambres, cuisines, salles de jeu, tunnels ; à voir avec `&cabane=4`), posée par les
 *   règles de game-core (`poserModule`). `&etage=1|2|3` : la vue découverte de cet étage.
 *   `&fantome=manger:1,-1:1` : un module à poser (vert si game-core l'accepte, rouge doux sinon),
 *   `&maison=coin` : deux modules et un tunnel en coude dans le coin rentrant entre eux.
 *   `&places=1` : ses places possibles. Toucher la maison passe à l'étage suivant (tout, 1, 2, 3).
 * - `&mesure=1` : `body[data-appels]` donne les appels de dessin et les triangles de l'image.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ACHATS,
  ARBRES,
  CABANE_NIVEAUX,
  COTES_FERME,
  EXTENSIONS_ACHETABLES,
  LEGUMES,
  VERGER,
  VILLAGEOIS,
  type AchatId,
  type ArbreId,
  type CoteFerme,
  type ExtensionId,
  type LegumeId,
  type EtageMaison,
  type SorteModule,
  type NidId,
  type ObjetId,
  type PotId,
  type TypeId,
  type VillageoisId,
  MONDES,
  OBJETS_DEPLACABLES,
  estMondeAventure,
} from '@foliii/content';
import {
  poserModule,
  posesPossibles,
  verifierModule,
  voisinsMaison,
  bandesParCote,
  cachettesCacheCache,
  caseApparition,
  etatArbre,
  etatParcelle,
  casesPossibles,
  cheminCabane,
  cotesLibres,
  creerFerme,
  dispositionDepart,
  estRotation,
  objetsPresents,
  reparerCultures,
  verifierPose,
  type ArbrePlante,
  type Ferme as FermeJeu,
  type Semis,
} from '@foliii/game-core';
import { Cadrage } from '../ui/Cadrage';
import { useCacheCache } from '../minigames/useCacheCache';
import { ObjetAmeliore } from './Ameliorations3D';
import { GrandObjet } from './GrandsObjets3D';
import { GRANDS_OBJETS } from './constructionsScene';
import { CacheCacheHud } from '../minigames/CacheCacheHud';
import { JEUX_MONDES } from '../minigames/mondes';
import { FOV_PRAIRIE } from './CameraLibre';
import { Galerie } from './Galerie';
import { VillageoisMeshy } from './Villageois';
import { Abreuvoir, Mangeoire } from './Achats3D';
import { BoiteAuxLettres } from './BoiteAuxLettres';
import { BOITE } from './plan';
import { textureCommande, textureEnvie } from './iconesMarche';
import { SceneMonde, type SceneMondeProps } from './mondes/SceneMonde';
import { PALETTES } from './palettes';
import { OmbreDouce } from './partage';
import { Maison } from './Maison';
import { Prairie, type CochonEnScene } from './Prairie';
import type { NidEnScene } from './nidScene';
import { Cultures } from './Cultures';
import { CochonModele } from './CochonModele';
import { ECHELLE_COCHON } from './CochonPromeneur';
import type { ContenuGardeManger } from './culturesPlan';
import {
  culturesEnScene,
  type CulturesEnScene,
  type DepartEnScene,
  type MarcheEnScene,
  type TerrainsEnScene,
  type VillageoisEnScene,
} from './marcheScene';
import { bandesDeFerme } from './formeScene';
import type { DeplacementEnScene, PlacementEnScene } from './placementScene';
import { tailleDeNiveau } from './cabaneScene';
import { ID_POUPI, MontGivre, type GivreEnScene, type PoupiEnScene } from './MontGivre';
import { PlaceRetour } from './CoinAventures';
import { GrotteNeige, IglooNeige, RocherNeige, SapinNeige } from './DecorNeige';
import '@fontsource-variable/nunito';

const params = new URLSearchParams(location.search);
const vue = params.get('vue') ?? 'types';
/** `?races=peruvien,sheltie` : seulement ces races, vues de plus près (`&seul`, `&colonnes=3`). */
/** `?delai=…` (ms) : moment où le bébé de `?vue=naissance` arrive. */
const delai = Number(params.get('delai') ?? 1000);
const races = params.get('races')?.split(',') as TypeId[] | undefined;
const APPARENCES = ['plat', 'prepare', 'dore', 'occupe'] as const;
type Apparence = (typeof APPARENCES)[number];
const nidDemande = params.get('nid') as Apparence | null;
const sieste = (progression: number): NidEnScene => ({
  apparence: 'occupe',
  parents: ['popcorn', 'chocolat'],
  progression,
  dore: params.get('dore') === '1',
});

const bebe = (n: number, type: TypeId, taille: number, sante = 85): CochonEnScene => ({
  id: `bebe-${n}`,
  type,
  taille,
  sante,
});

const FERME: CochonEnScene[] = [
  { id: 'popcorn', type: 'popcorn', sante: 90 },
  { id: 'chocolat', type: 'chocolat', sante: 80 },
  bebe(1, 'couronne', 1, 70),
  bebe(2, 'americain', 0.8),
  bebe(3, 'abyssin', 0.55),
  bebe(4, 'teddy', 1, 50),
  bebe(5, 'peruvien', 1),
  bebe(6, 'skinny', 0.7),
];

/** J5 : `&boite=0|1` pose la boîte aux lettres ; la toucher lève ou baisse son drapeau. */
const boiteDemandee = params.get('boite');
function useBoite() {
  const [drapeau, setDrapeau] = useState(boiteDemandee === '1');
  return {
    boite: boiteDemandee === null ? null : { drapeau },
    onToucherBoite: () => setDrapeau((d) => !d),
  };
}

/**
 * Extensions (vue `marche`) : `&ext=gauche` achète le Jardin des copains de ce côté ;
 * `&ext=gauche:copains,arriere:potager,droite:verger` achète chaque extension de son côté (genre
 * `copains`, `potager` ou `verger`, dans n'importe quel ordre de côtés : la scène suit le vrai
 * côté de chacune).
 */
const GENRES_VITRINE: Record<string, ExtensionId> = {
  copains: 'enclos',
  potager: 'potager',
  verger: 'verger',
};
function extensionsDemandees(): Partial<Record<ExtensionId, CoteFerme>> {
  const res: Partial<Record<ExtensionId, CoteFerme>> = {};
  for (const morceau of (params.get('ext') ?? '').split(',')) {
    const [cote, genre = 'copains'] = morceau.split(':') as [CoteFerme, string | undefined];
    const id = GENRES_VITRINE[genre];
    if (!COTES_FERME.includes(cote) || !id) continue;
    if (Object.values(res).includes(cote)) continue;
    res[id] = cote;
  }
  return res;
}

/** J7 : `&glace=0|1` pose la porte de glace (fermée ou ouverte) ; la toucher l'ouvre ou la ferme. */
const glaceDemandee = params.get('glace');
function useGlace() {
  const [ouverte, setOuverte] = useState(glaceDemandee === '1');
  return {
    porteGlace: glaceDemandee === null ? null : { ouverte, niveau: 10 },
    onToucherPorteGlace: () => setOuverte((o) => !o),
  };
}

/** `&terrain=disponible|pasAssez|niveau` : les terrains à acheter sur les côtés libres. */
const TERRAIN_DEMANDE = params.get('terrain');
const nid2Demande = params.get('nid2') as Apparence | null;

/** Le terrain à acheter de la vitrine : la première extension pas achetée (aucun sans `&terrain=`). */
function terrainsVitrine(ferme: FermeJeu): TerrainsEnScene | null {
  const etat = TERRAIN_DEMANDE;
  if (etat !== 'disponible' && etat !== 'pasAssez' && etat !== 'niveau') return null;
  const ext = EXTENSIONS_ACHETABLES.find((e) => !ferme.achats.includes(e.id));
  if (!ext) return null;
  const achat = ACHATS.find((a) => a.id === ext.id)!;
  // Un seul terrain : `&cote=` s'il est libre, sinon le premier côté libre (comme le jeu).
  const libres = cotesLibres(ferme);
  const demande = params.get('cote') as CoteFerme | null;
  const cote = demande && libres.includes(demande) ? demande : libres[0];
  if (!cote) return null;
  return { achat: ext.id, etat, prix: achat.prix, niveau: achat.niveau, cotes: [cote] };
}

/** La ferme avec l'extension `id` achetée du côté `cote` (ses objets posés dans sa bande). */
function avecExtension(ferme: FermeJeu, id: ExtensionId, cote: CoteFerme): FermeJeu {
  const f: FermeJeu = reparerCultures({
    ...ferme,
    achats: [...ferme.achats.filter((a) => a !== id), id],
    extensions: { ...ferme.extensions, [id]: { cote } },
  });
  // Ses objets (grands pots du verger, puis son nid), posés dans l'ordre comme à l'achat.
  const objets = OBJETS_DEPLACABLES.filter((o) => o.achat === id).map((o) => o.id);
  const restent = new Set(objets);
  let g = f;
  for (const o of objets) {
    restent.delete(o);
    g = { ...g, disposition: { ...g.disposition, [o]: caseApparition(g, o, restent) } };
  }
  return g;
}

/*
 * Cultures de la vitrine (potager et verger achetés), lues par game-core à l'heure HEURE_VITRINE :
 * - `&potager=vide,carotte:graine,salade:pousse,pissenlit:moitie,carotte:pret,salade:pret`
 *   (une valeur par parcelle, dans l'ordre ; `vide` ou `légume:étape`) ;
 * - `&verger=vide,pommier:pousse,cerisier:adulte:3` (`arbre:étape`, et les fruits d'un adulte) ;
 * - `&etapes=toutes` (défaut) : toutes les étapes à la fois ; `pret` : tout est prêt ; `vide` :
 *   rien de planté.
 * Toucher une parcelle ou un arbre le fait passer à l'étape suivante.
 */
const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const HEURE_VITRINE = 1000 * HEURE;
const ETAPES_DEMANDEES = params.get('etapes') ?? 'toutes';
const POTAGER_PAR_ETAPES: Record<string, string> = {
  toutes: 'vide,carotte:graine,salade:pousse,pissenlit:moitie,carotte:pret,salade:pret',
  pret: 'carotte:pret,salade:pret,pissenlit:pret,carotte:pret,pissenlit:pret,salade:pret',
  vide: 'vide,vide,vide,vide,vide,vide',
};
const VERGER_PAR_ETAPES: Record<string, string> = {
  toutes: 'pommier:adulte:3,poirier:jeuneArbre,cerisier:pousse',
  pret: 'pommier:adulte:3,poirier:adulte:2,cerisier:adulte:3',
  vide: 'vide,vide,vide',
};
/** Part de la pousse écoulée pour montrer chaque étape (ETAPES_POTAGER, ETAPES_ARBRE). */
const PART_ETAPE: Record<string, number> = {
  graine: 0.1,
  pousse: 0.3,
  moitie: 0.7,
  pret: 1,
  jeuneArbre: 0.7,
  adulte: 1,
};
const SUITE_POTAGER = ['vide', 'graine', 'pousse', 'moitie', 'pret'];
const SUITE_VERGER = [
  'vide',
  'pousse',
  'jeuneArbre',
  'adulte:0',
  'adulte:1',
  'adulte:2',
  'adulte:3',
];
const LEGUMES_VITRINE: LegumeId[] = ['carotte', 'salade', 'pissenlit'];
const ARBRES_VITRINE: ArbreId[] = ['pommier', 'poirier', 'cerisier'];

const listeCultures = (param: string, defaut: Record<string, string>) =>
  (params.get(param) ?? defaut[ETAPES_DEMANDEES] ?? defaut.toutes!).split(',');

/** Une parcelle de la vitrine (`légume:étape` ou `vide`) en semis de game-core. */
function semisVitrine(spec: string | undefined): Semis | null {
  const [legume, etape = 'pret'] = (spec ?? 'vide').split(':') as [LegumeId, string];
  const l = LEGUMES.find((x) => x.id === legume);
  if (!l) return null;
  const duree = l.pousseMinutes * MINUTE;
  return { legume: l.id, planteLe: HEURE_VITRINE - (PART_ETAPE[etape] ?? 1) * duree };
}

/** Un arbre de la vitrine (`arbre:étape[:fruits]` ou `vide`) en arbre planté de game-core. */
function arbreVitrine(spec: string | undefined): ArbrePlante | null {
  const [arbre, etape = 'adulte', f = '0'] = (spec ?? 'vide').split(':') as [
    ArbreId,
    string,
    string,
  ];
  if (!ARBRES.some((a) => a.id === arbre)) return null;
  const croissance = VERGER.croissanceHeures * HEURE;
  const fruits = Math.min(VERGER.fruitsMaxParArbre, Math.max(0, Number(f) || 0));
  const planteLe =
    etape === 'adulte'
      ? HEURE_VITRINE - croissance - (fruits + 0.5) * VERGER.fruitToutesLesHeures * HEURE
      : HEURE_VITRINE - (PART_ETAPE[etape] ?? 0.3) * croissance;
  return { arbre, planteLe, fruitsDepuis: planteLe + croissance };
}

/** L'étape suivante d'une parcelle ou d'un arbre de la vitrine (on la touche). */
function suivante(spec: string, suite: readonly string[], especes: readonly string[], n: number) {
  const [espece, ...reste] = spec.split(':');
  const etape = spec === 'vide' ? 'vide' : reste.join(':') || suite[suite.length - 1]!;
  const k = suite.indexOf(etape);
  const prochaine = suite[(k + 1) % suite.length]!;
  if (prochaine === 'vide') return 'vide';
  return `${spec === 'vide' ? especes[n % especes.length] : espece}:${prochaine}`;
}

/** La ferme avec les cultures demandées (`specs`) dans le potager et le verger achetés. */
function avecCultures(ferme: FermeJeu, potager: readonly string[], verger: readonly string[]) {
  return {
    ...ferme,
    majLe: HEURE_VITRINE,
    potager: ferme.potager.map((_, n) => semisVitrine(potager[n])),
    verger: ferme.verger.map((_, n) => arbreVitrine(verger[n])),
  };
}

const visuel = (id: VillageoisId) => VILLAGEOIS.find((v) => v.id === id)!.visuel;
const achats = (params.get('achats')?.split(',') ?? []) as AchatId[];
/** Niveau de la cabane : `&cabane=1..4`, sinon d'après les achats (`cabane,cabaneEtage,cabaneManoir`). */
const niveauDeVitrine = params.has('cabane')
  ? Number(params.get('cabane'))
  : 1 +
    (['cabane', 'cabaneEtage', 'cabaneManoir'] as const).filter((id) => achats.includes(id)).length;
const DEBUT_MARCHE: VillageoisEnScene[] = [
  { id: 'mamie-rose', visuel: visuel('mamie-rose'), icone: 'race', race: 'abyssin' },
  { id: 'ines', visuel: visuel('ines'), icone: 'biberon' },
  { id: 'tao', visuel: visuel('tao'), icone: 'etoile' },
];
const MARIUS: VillageoisEnScene = { id: 'marius', visuel: visuel('marius'), icone: 'coeur' };
const etatAchat = (id: 'mangeoire' | 'abreuvoir') =>
  achats.includes(id)
    ? 'achete'
    : id === 'abreuvoir' && params.get('niveau') === '1'
      ? 'niveau'
      : 'disponible';

/**
 * La ferme de la vitrine au niveau de cabane `niveau` : les achats demandés (`&achats=`) et les
 * évolutions de la cabane jusqu'à ce niveau, chaque objet à sa pose de départ dans la ferme de
 * cette taille, puis `&poser=nid:5,5;piquou:6,1:2;cabane:4,4:2` (coin i,j et rotation
 * facultative, sans vérification).
 */
function fermeVitrine(niveau: number): FermeJeu {
  const n = Math.min(Math.max(Math.round(niveau), 1), 4);
  const evolutions = CABANE_NIVEAUX.slice(0, n - 1);
  const ferme = {
    ...creerFerme(0),
    achats: [...evolutions, ...achats.filter((a) => !CABANE_NIVEAUX.includes(a))],
  };
  const disposition = dispositionDepart(tailleDeNiveau(n));
  for (const morceau of (params.get('poser') ?? '').split(';')) {
    const [objet, coin, r] = morceau.split(':') as [
      ObjetId,
      string | undefined,
      string | undefined,
    ];
    const [i, j] = (coin ?? '').split(',').map(Number);
    if (!(objet in disposition) || !Number.isInteger(i) || !Number.isInteger(j)) continue;
    const rotation = Number(r ?? 0);
    disposition[objet] = { i: i!, j: j!, rotation: estRotation(rotation) ? rotation : 0 };
  }
  return { ...ferme, disposition };
}

/** Où sont les objets de la vitrine, et le chemin de la porte de la cabane au portillon. */
function placementVitrine(ferme: FermeJeu): PlacementEnScene {
  return {
    disposition: ferme.disposition,
    presents: objetsPresents(ferme),
    chemin: cheminCabane(ferme),
  };
}

/**
 * `&deplacer=…&vers=i,j&rotation=r` : un déplacement en cours sur la ferme de la vitrine. Sans
 * `rotation`, celle où l'objet est posé.
 */
function deplacementDemande(ferme: FermeJeu): DeplacementEnScene | null {
  const objet = params.get('deplacer') as ObjetId | null;
  if (!objet || !(objet in ferme.disposition)) return null;
  const [i, j] = (params.get('vers') ?? '').split(',').map(Number);
  const coin = Number.isInteger(i) && Number.isInteger(j) ? { i: i!, j: j! } : null;
  const r = Number(params.get('rotation') ?? ferme.disposition[objet].rotation);
  const rotation = estRotation(r) ? r : 0;
  return {
    objet,
    rotation,
    coin,
    valide: coin !== null && verifierPose(ferme, objet, coin, rotation).ok,
    possibles: casesPossibles(ferme, objet, rotation),
  };
}

/** `&cochons=n` (vue `marche`) : seulement les n premiers cochons d'Inde (6 par défaut, 0 : aucun). */
const NB_COCHONS_MARCHE = Math.min(Math.max(Number(params.get('cochons') ?? 6) || 0, 0), 6);

/**
 * J6 : `&constructions=1` (vue `marche`) achète et pose les 6 constructions, chacune sur la case
 * possible la plus proche de sa place d'exemple (`casesPossibles` de game-core, rotation 0), dans
 * la ferme de la cabane demandée (`&cabane=3` : 12 × 12). `&constructions=tunnel,jouets` : celles-là.
 */
const PLACES_CONSTRUCTIONS: ReadonlyArray<[ObjetId, number, number]> = [
  ['solDoux', 2, 7],
  ['aireJeu', 6, 6],
  ['tunnel', 2, 4],
  ['cachetteMaison', 0, 2],
  ['cachetteFoin', 5, 3],
  ['jouets', -1, 4],
  ['fontaine', 3, 5],
  ['grandeRoue', 0, 6],
  ['serre', 6, 3],
];
function fermeConstructions(demande: string | null = params.get('constructions')): FermeJeu | null {
  if (!demande) return null;
  const voulues = demande === '1' ? null : demande.split(',');
  let ferme: FermeJeu = fermeVitrine(niveauDeVitrine);
  for (const [id, i, j] of PLACES_CONSTRUCTIONS) {
    if (voulues && !voulues.includes(id)) continue;
    const essai = { ...ferme, achats: [...ferme.achats, id as AchatId] };
    const possibles = casesPossibles(essai, id, 0);
    const coin = possibles.sort(
      (a, b) => Math.hypot(a.i - i, a.j - j) - Math.hypot(b.i - i, b.j - j),
    )[0];
    if (!coin) continue;
    ferme = { ...essai, disposition: { ...essai.disposition, [id]: { ...coin, rotation: 0 } } };
  }
  return ferme;
}
const FERME_CONSTRUCTIONS = fermeConstructions();

/**
 * Maison de démonstration (`&maison=demo`), coins relatifs à la cabane (repère des poses) :
 * étage 1 en L autour de la cabane (porte libre devant), deux étages au-dessus et un tunnel en L.
 */
const MAISON_DEMO: ReadonlyArray<[SorteModule, number, number, EtageMaison]> = [
  ['dormir', 2, 0, 1],
  ['manger', 4, 0, 1],
  ['jouer', 2, 2, 1],
  ['tunnel', 6, 0, 1],
  ['tunnel', 6, 1, 1],
  ['tunnel', 7, 1, 1],
  ['jouer', 0, 0, 2],
  ['dormir', 2, 0, 2],
  ['manger', 2, 2, 2],
  ['dormir', 0, 0, 3],
  ['jouer', 2, 0, 3],
];

/**
 * Maison « coin » (`&maison=coin`) : deux modules collés à la cabane et un tunnel dans le coin
 * rentrant entre eux, un bras vers chacun (le coude de la capture de Fabio, 19 décembre 2026).
 */
const MAISON_COIN: ReadonlyArray<[SorteModule, number, number, EtageMaison]> = [
  ['dormir', 2, 0, 1],
  ['tunnel', 4, 1, 1],
  ['jouer', 4, 2, 1],
];

/** La ferme avec la maison de démonstration, posée par game-core (refus signalés en console). */
function avecMaisonDemo(ferme: FermeJeu): FermeJeu {
  const choix = params.get('maison');
  const maison = choix === 'demo' ? MAISON_DEMO : choix === 'coin' ? MAISON_COIN : null;
  if (!maison) return ferme;
  const c = ferme.disposition.cabane;
  let f: FermeJeu = { ...ferme, xp: 1e7, pieces: 1e6 };
  for (const [sorte, di, dj, etage] of maison) {
    const r = poserModule(f, { sorte, i: c.i + di, j: c.j + dj, etage });
    if (r.ok) f = r.ferme;
    else console.warn('maison démo : refus', sorte, di, dj, etage, r.message.cle);
  }
  return f;
}

/** `&etage=1|2|3` : la vue découverte de cet étage. */
const etageDemande = Number(params.get('etage'));
const ETAGE_VITRINE = ([1, 2, 3] as const).find((e) => e === etageDemande) ?? null;

/** `&fantome=manger:1,-1:1` (coin relatif à la cabane) : le module à poser, et `&places=1`. */
function fantomeVitrine(ferme: FermeJeu) {
  const spec = params.get('fantome');
  if (!spec) return { fantome: null, places: undefined };
  const [sorte, coin = '0,0', e = '1'] = spec.split(':') as [SorteModule, string, string];
  const [di, dj] = coin.split(',').map(Number) as [number, number];
  const etage = (Number(e) || 1) as EtageMaison;
  const c = ferme.disposition.cabane;
  const pose = { sorte, i: c.i + di, j: c.j + dj, etage };
  return {
    fantome: { ...pose, ok: verifierModule(ferme, pose).ok },
    places: params.get('places') === '1' ? posesPossibles(ferme, sorte, etage) : undefined,
  };
}

/** `&mesure=1` : appels de dessin et triangles de la dernière image, dans `body[data-appels]`. */
function Mesure() {
  const gl = useThree((s) => s.gl);
  useFrame(() => {
    const r = gl.info.render;
    document.body.dataset.appels = `${r.calls} appels, ${r.triangles} triangles`;
  });
  return null;
}

/** Démonstration du marché du village (J3). */
function Marche() {
  const [cochons, setCochons] = useState<CochonEnScene[]>(
    FERME.slice(0, NB_COCHONS_MARCHE).map((c) =>
      c.id === 'popcorn' ? { ...c, envie: 'foin' } : c,
    ),
  );
  const [villageois, setVillageois] = useState(DEBUT_MARCHE);
  const [departs, setDeparts] = useState<DepartEnScene[]>([]);
  const [niveauCabane, setNiveauCabane] = useState(niveauDeVitrine);
  useEffect(() => {
    if (params.get('evolue') !== '1') return;
    const t = setTimeout(() => setNiveauCabane((n) => Math.min(4, n + 1)), delai);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      setCochons((cs) =>
        cs
          .filter((c) => params.get('depart') === '0' || c.id !== 'bebe-3')
          .map((c) => (c.id === 'popcorn' ? { ...c, envie: null, joie: 1 } : c)),
      );
      if (params.get('depart') !== '0') {
        setVillageois((vs) => vs.filter((v) => v.id !== 'mamie-rose').concat(MARIUS));
        setDeparts([
          { cochonId: 'bebe-3', type: 'abyssin', villageoisId: 'mamie-rose', taille: 0.55 },
        ]);
      } else setVillageois((vs) => vs.concat(MARIUS));
    }, delai);
    return () => clearTimeout(t);
  }, []);
  const boite = useBoite();
  const glace = useGlace();
  const emplacements: MarcheEnScene['emplacements'] = {
    mangeoire: etatAchat('mangeoire'),
    abreuvoir: etatAchat('abreuvoir'),
  };
  // Extensions : celles de `&ext=` au départ, puis la suivante en touchant un terrain à acheter.
  const [extensions, setExtensions] = useState(extensionsDemandees);
  const [potager, setPotager] = useState(() => listeCultures('potager', POTAGER_PAR_ETAPES));
  const [verger, setVerger] = useState(() => listeCultures('verger', VERGER_PAR_ETAPES));
  const base = avecMaisonDemo(FERME_CONSTRUCTIONS ?? fermeVitrine(niveauCabane));
  const [etageVu, setEtageVu] = useState<1 | 2 | 3 | null>(ETAGE_VITRINE);
  const ferme = avecCultures(
    EXTENSIONS_ACHETABLES.reduce((f, e) => {
      const cote = extensions[e.id];
      return cote ? avecExtension(f, e.id, cote) : f;
    }, base),
    potager,
    verger,
  );
  const acheter = (cote: CoteFerme) => {
    const ext = EXTENSIONS_ACHETABLES.find((e) => !extensions[e.id]);
    if (ext) setExtensions((x) => ({ ...x, [ext.id]: cote }));
  };
  const marche: MarcheEnScene = {
    villageois,
    emplacements,
    niveauCabane,
    tailleGrille: tailleDeNiveau(niveauCabane),
    placement: placementVitrine(ferme),
    bandes: bandesDeFerme(ferme),
    terrains: terrainsVitrine(ferme),
    cultures: culturesEnScene(ferme, HEURE_VITRINE),
    serre: { prets: Number(params.get('prets') ?? 2), pousse: 0.6 },
    maison: voisinsMaison(ferme),
  };
  const { fantome, places } = fantomeVitrine(ferme);
  const apparence = nidDemande && APPARENCES.includes(nidDemande) ? nidDemande : 'plat';
  const apparence2 = nid2Demande && APPARENCES.includes(nid2Demande) ? nid2Demande : 'plat';
  /** `&nid3=` et `&nid4=` : l'apparence du nid du potager et du verger (comme `&nid2=`). */
  const apparenceDe = (id: NidId): NidEnScene => {
    const a = params.get(id) as Apparence | null;
    return a && APPARENCES.includes(a) && a !== 'occupe' ? { apparence: a } : { apparence: 'plat' };
  };
  return (
    <Prairie
      cochons={cochons}
      sale={false}
      propreteCabane={80}
      selectionId={null}
      onSelection={() => {}}
      marche={marche}
      departs={departs}
      deplacement={deplacementDemande(ferme)}
      nid={apparence === 'occupe' ? sieste(0.62) : { apparence }}
      nidsEnPlus={[
        {
          id: 'nid2',
          nid:
            apparence2 === 'occupe'
              ? { apparence: 'occupe', parents: ['bebe-1', 'bebe-4'], progression: 0.3 }
              : { apparence: apparence2 },
        },
        { id: 'nid3', nid: apparenceDe('nid3') },
        { id: 'nid4', nid: apparenceDe('nid4') },
      ]}
      onToucherTerrain={acheter}
      etageVu={etageVu}
      fantomeModule={fantome}
      placesModule={places}
      onCabane={(id) => {
        document.body.dataset.module = id;
        setEtageVu((e) => (e === null ? 1 : e === 3 ? null : ((e + 1) as 2 | 3)));
      }}
      onToucherParcelle={(n) =>
        setPotager((l) =>
          l.map((x, k) => (k === n ? suivante(x, SUITE_POTAGER, LEGUMES_VITRINE, n) : x)),
        )
      }
      onToucherArbre={(n) =>
        setVerger((l) =>
          l.map((x, k) => (k === n ? suivante(x, SUITE_VERGER, ARBRES_VITRINE, n) : x)),
        )
      }
      {...boite}
      {...glace}
      course
    />
  );
}

function Ferme() {
  const naissance = vue === 'naissance';
  const boite = useBoite();
  const glace = useGlace();
  const [cochons, setCochons] = useState(naissance ? FERME.slice(0, 6) : FERME);
  const [apparence, setApparence] = useState<Apparence>(
    nidDemande && APPARENCES.includes(nidDemande) ? nidDemande : naissance ? 'plat' : 'occupe',
  );
  useEffect(() => {
    if (!naissance) return;
    const t = setTimeout(() => setCochons(FERME.slice(0, 6).concat(bebe(7, 'dore', 0.55))), delai);
    return () => clearTimeout(t);
  }, [naissance]);
  return (
    <Prairie
      cochons={cochons}
      sale={false}
      propreteCabane={80}
      selectionId={null}
      onSelection={() => {}}
      nid={apparence === 'occupe' ? sieste(0.62) : { apparence }}
      onToucherNid={() =>
        setApparence((a) => APPARENCES[(APPARENCES.indexOf(a) + 1) % APPARENCES.length]!)
      }
      {...boite}
      {...glace}
    />
  );
}

/** Cache-cache avec Chocolat dans la ferme (`?vue=cachecache`). */
const FERME_CACHE_CACHE =
  vue === 'cachecache'
    ? (fermeConstructions(params.get('constructions') ?? 'cachetteMaison,cachetteFoin,tunnel') ??
      fermeVitrine(niveauDeVitrine))
    : null;
const GRAINE_CACHE_CACHE = Number(params.get('graine') ?? 7);

function CacheCache({ ferme, children }: { ferme: FermeJeu; children: ReactNode }) {
  const partie = useMemo(() => cachettesCacheCache(ferme, GRAINE_CACHE_CACHE), [ferme]);
  // `&debut=ms` : la partie commence après ce délai (le temps que les modèles se chargent).
  const debut = Number(params.get('debut') ?? 0);
  const [lance, setLance] = useState(debut <= 0);
  const { etat, toucher, utiliserIndice } = useCacheCache(
    partie,
    lance ? GRAINE_CACHE_CACHE : GRAINE_CACHE_CACHE + 1,
    undefined,
    { premiere: params.get('premiere') === '1' },
  );
  const [joue, setJoue] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => {
      setLance(true);
      // Repère pour les captures (début de la partie).
      console.info('CC-debut');
    }, debut);
    return () => window.clearTimeout(t);
  }, [debut]);
  // Gestes de démonstration, à l'horloge de la partie (elle ralentit si les images sont lentes).
  const faits = useRef(new Set<string>());
  const { tempsMs, phase, fouillees } = etat;
  useEffect(() => {
    if (!lance) return;
    const quand = (cle: string, decalage: number, f: () => void) => {
      const nom = `${cle}+${decalage}`;
      if (!params.has(cle) || faits.current.has(nom)) return;
      if (tempsMs < Number(params.get(cle)) + decalage) return;
      faits.current.add(nom);
      f();
    };
    const autres = partie.cachettes.map((_, i) => i).filter((i) => i !== partie.bonne);
    quand('carotte', 0, utiliserIndice);
    quand('fouiller', 0, () => toucher(autres[0]!));
    quand('fouiller', 700, () => toucher(autres[1]!));
    quand('trouver', 0, () => toucher(partie.bonne));
    // Repère pour les captures : phase et horloge de la partie.
    document.body.dataset.cacheCache = `${phase}:${Math.round(tempsMs)}:${fouillees.join(',')}`;
  }, [lance, tempsMs, phase, fouillees, partie, toucher, utiliserIndice]);
  useEffect(() => {
    if (!params.has('fermer') || (phase !== 'trouvee' && phase !== 'ratee')) return;
    const t = window.setTimeout(() => setJoue(false), Number(params.get('fermer')));
    return () => window.clearTimeout(t);
  }, [phase]);
  const marche: MarcheEnScene = {
    villageois: DEBUT_MARCHE,
    emplacements: { mangeoire: 'disponible', abreuvoir: 'disponible' },
    niveauCabane: niveauDeVitrine,
    tailleGrille: tailleDeNiveau(niveauDeVitrine),
    placement: placementVitrine(ferme),
    bandes: bandesParCote(ferme),
    terrains: null,
  };
  return (
    <>
      <Canvas
        shadows="percentage"
        camera={{ position: [10, 10, 10], fov: FOV_PRAIRIE, near: 1, far: 400 }}
      >
        {children}
        <Prairie
          cochons={FERME.slice(0, 6)}
          sale={false}
          propreteCabane={80}
          selectionId={null}
          onSelection={() => {}}
          marche={marche}
          nid={{ apparence: 'plat' }}
          cacheCache={lance && joue ? { partie, etat, onToucher: toucher } : null}
        />
      </Canvas>
      {lance && joue && (
        <CacheCacheHud
          etat={etat}
          onCarotte={utiliserIndice}
          pieces={15}
          onRejouer={() => {}}
          onFermer={() => setJoue(false)}
        />
      )}
    </>
  );
}

/** En portrait, la caméra de la galerie recule pour que toute la largeur tienne. */
const recul = (races ? 6.5 : 10) * Math.max(1, (1.25 * innerHeight) / innerWidth);

const BULLES = [
  textureCommande('race', 'abyssin', PALETTES.prairie),
  textureCommande('biberon', undefined, PALETTES.prairie),
  textureCommande('coeur', undefined, PALETTES.prairie),
  textureCommande('etoile', undefined, PALETTES.prairie),
  textureEnvie('foin', PALETTES.prairie),
  textureEnvie('legumes', PALETTES.prairie),
  textureEnvie('granules', PALETTES.prairie),
  textureEnvie('champignons-exotiques', PALETTES.prairie),
];

/** Les villageois de près (J3), tournés vers la caméra, et les bulles dessinées. */
function Villageois() {
  const p = PALETTES.prairie;
  const ids: VillageoisId[] = ['mamie-rose', 'ines', 'tao', 'marius'];
  return (
    <group rotation={[0, Math.PI / 4, 0]}>
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.4]} />
      <directionalLight position={[-4, 10, 6]} intensity={2} color={p.lumiere.soleil} />
      {ids.map((id, k) => (
        <group key={id} position={[(k - 1.5) * 1.1, 0, 0]}>
          <OmbreDouce c={p.lumiere.ombre} s={[0.85, 0.75]} />
          <VillageoisMeshy v={{ id, visuel: visuel(id), icone: 'coeur' }} palette={p} />
        </group>
      ))}
      {BULLES.map((map, k) => (
        <sprite key={k} position={[(k - 3.5) * 0.62, 2.1, 0]} scale={[0.58, 0.58, 1]}>
          <spriteMaterial map={map} transparent toneMapped={false} />
        </sprite>
      ))}
      <group position={[-1.2, 0, 1.4]}>
        <Mangeoire palette={p} />
      </group>
      <group position={[1.2, 0, 1.4]}>
        <Abreuvoir palette={p} />
      </group>
    </group>
  );
}

/**
 * Gros plan des objets achetés (`vue=objets`), vus sous l'angle du jeu (depuis +x, +z) : la
 * mangeoire et l'abreuvoir à la rotation 0, puis la mangeoire tournée d'un quart de tour.
 */
function Objets() {
  const p = PALETTES.prairie;
  const ombre = p.lumiere.ombre;
  return (
    <>
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.5]} />
      <directionalLight position={[-4, 10, 6]} intensity={2.5} color={p.lumiere.soleil} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color={p.sol.herbeBord} roughness={0.95} />
      </mesh>
      <group position={[-1.3, 0, -1.3]}>
        <OmbreDouce c={ombre} s={[2.05, 1.1]} opacite={0.4} />
        <Mangeoire palette={p} />
      </group>
      <group position={[1.3, 0, 1.3]} rotation={[0, -Math.PI / 2, 0]}>
        <OmbreDouce c={ombre} s={[2.05, 1.1]} opacite={0.4} />
        <Mangeoire palette={p} />
      </group>
      <group position={[0, 0, 0]}>
        <OmbreDouce c={ombre} s={[1, 1]} opacite={0.4} />
        <Abreuvoir palette={p} />
      </group>
    </>
  );
}

/**
 * `?vue=cultures` : toutes les étapes de près. Trois rangées de parcelles (carotte, salade,
 * pissenlit : vide, graine, pousse, moitié, prêt), puis les arbres (pommier, poirier, cerisier :
 * vide, jeune pousse, jeune arbre, adulte sans fruit, adulte avec 3 fruits). Lu par game-core
 * comme dans le jeu (`etatParcelle`, `etatArbre`).
 */
function CulturesDePres() {
  const p = PALETTES.prairie;
  const t = HEURE_VITRINE;
  const parcelles: CulturesEnScene['parcelles'] = LEGUMES_VITRINE.flatMap((l, ligne) =>
    ['vide', 'graine', 'pousse', 'moitie', 'pret'].map((etape, col) => {
      const semis = semisVitrine(etape === 'vide' ? 'vide' : `${l}:${etape}`);
      const ferme = { ...creerFerme(0), potager: [semis] } as FermeJeu;
      return {
        index: ligne * 5 + col,
        case: { i: col * 1.15 + 1.2, j: ligne * 1.15 + 5.5 },
        etat: etatParcelle(ferme, 0, t),
      };
    }),
  );
  const arbres: CulturesEnScene['arbres'] = ARBRES_VITRINE.flatMap((a, ligne) =>
    ['vide', 'pousse', 'jeuneArbre', 'adulte:0', 'adulte:3'].map((etape, col) => {
      const arbre = arbreVitrine(etape === 'vide' ? 'vide' : `${a}:${etape}`);
      const ferme = { ...creerFerme(0), verger: [arbre] } as FermeJeu;
      return {
        index: ligne * 5 + col,
        case: { i: col * 1.9 - 0.3, j: ligne * 2 - 1 },
        etat: etatArbre(ferme, 0, t),
      };
    }),
  );
  return (
    <>
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.4]} />
      <directionalLight position={[-4, 10, 6]} intensity={2} color={p.lumiere.soleil} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color={p.sol.herbeBord} roughness={0.95} />
      </mesh>
      <Cultures palette={p} cultures={{ parcelles, arbres }} caches={new Set()} />
    </>
  );
}

/** Garde-manger plein (tout ce qu'il peut montrer) et vide (la botte de foin seule). */
const PLEIN: ContenuGardeManger = {
  granules: true,
  legumes: ['carotte', 'salade', 'pissenlit'],
  fruits: ['pomme', 'poire', 'cerise'],
};
const VIDE: ContenuGardeManger = { granules: false, legumes: [], fruits: [] };

/**
 * `?vue=plantations` : les petits pots (une rangée par légume : vide, graine, pousse, moitié,
 * prêt), lus par game-core comme dans le jeu (`etatParcelle`), puis le garde-manger plein et
 * vide, et un cochon d'Inde à côté pour l'échelle. Toucher un pot : étape suivante ; toucher un
 * garde-manger : plein ↔ vide.
 */
function Plantations() {
  const p = PALETTES.prairie;
  const t = HEURE_VITRINE;
  const [etapes, setEtapes] = useState(() =>
    LEGUMES_VITRINE.flatMap((l) => SUITE_POTAGER.map((e) => (e === 'vide' ? 'vide' : `${l}:${e}`))),
  );
  const [plein, setPlein] = useState(true);
  const pots = etapes.map((spec, n) => {
    const ferme = { ...creerFerme(0), potager: [semisVitrine(spec)] } as FermeJeu;
    return {
      // Les PotId ne servent qu'à la clé : la vitrine en montre plus de six.
      pot: `pot${n + 1}` as PotId,
      case: { i: (n % 5) * 1.1 + 0.5, j: Math.floor(n / 5) * 1.25 + 3.2 },
      etat: etatParcelle(ferme, 0, t),
    };
  });
  const suivante = (n: number) =>
    setEtapes((es) =>
      es.map((spec, k) => {
        if (k !== n) return spec;
        const l = LEGUMES_VITRINE[Math.floor(n / 5)] ?? 'carotte';
        const e = spec === 'vide' ? 'vide' : (spec.split(':')[1] ?? 'pret');
        const apres = SUITE_POTAGER[(SUITE_POTAGER.indexOf(e) + 1) % SUITE_POTAGER.length]!;
        return apres === 'vide' ? 'vide' : `${l}:${apres}`;
      }),
    );
  return (
    <>
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.4]} />
      <directionalLight position={[-4, 10, 6]} intensity={2} color={p.lumiere.soleil} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color={p.sol.herbeBord} roughness={0.95} />
      </mesh>
      <Cultures
        palette={p}
        cultures={{
          parcelles: [],
          arbres: [],
          pots,
          gardeManger: {
            pose: { i: 1.5, j: 1.2, rotation: 0 },
            contenu: plein ? PLEIN : VIDE,
          },
        }}
        caches={new Set()}
        onToucherPot={(pot) => suivante(Number(pot.slice(3)) - 1)}
        onToucherGardeManger={() => setPlein((x) => !x)}
      />
      <Cultures
        palette={p}
        cultures={{
          parcelles: [],
          arbres: [],
          gardeManger: { pose: { i: 4.6, j: 1.2, rotation: 0 }, contenu: plein ? VIDE : PLEIN },
        }}
        caches={new Set()}
      />
      <group position={[3.4, 0, 3.1]} rotation={[0, -0.5, 0]} scale={ECHELLE_COCHON}>
        <CochonModele graine="mimou" type="abyssin" palette={p} />
      </group>
    </>
  );
}

/** En portrait, la caméra de la vue `boite` recule aussi pour garder les deux boîtes. */
const reculBoite = Math.max(1, (0.75 * innerHeight) / innerWidth);

/** J5 : la boîte aux lettres de près, drapeau baissé (à gauche) et levé (à droite). */
function Boites() {
  const p = PALETTES.prairie;
  const [leve, setLeve] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLeve(true), delai);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.4]} />
      <directionalLight position={[-4, 10, 6]} intensity={2} color={p.lumiere.soleil} />
      {[false, true].map((d, k) => (
        // Vue de trois quarts comme dans la Prairie (porte et drapeau visibles) ; BoiteAuxLettres
        // est tournée de BOITE.angle : on la ramène de face.
        <group
          key={k}
          position={[(k - 0.5) * 1.5, 0, 0]}
          rotation={[0, -Math.PI / 4 - BOITE.angle, 0]}
        >
          <BoiteAuxLettres palette={p} drapeau={d && leve} onToucher={() => setLeve((l) => !l)} />
        </group>
      ))}
    </>
  );
}

/** J7 : les Givre de la vitrine, un par caractère, et un à la jauge pleine. */
const GIVRES_VITRINE: GivreEnScene[] = [
  { id: 'givre-glacon', humeur: 'timide', confiance: 0, flocons: 5, pleine: false },
  { id: 'givre-frimas', humeur: 'curieux', confiance: 2, flocons: 5, pleine: false },
  { id: 'givre-sorbet', humeur: 'gourmand', confiance: 1, flocons: 5, pleine: false },
  { id: 'givre-cristal', humeur: 'curieux', confiance: 5, flocons: 5, pleine: true },
];
const POUPI_DEMANDE = params.get('poupi');
const POUPI_VITRINE: PoupiEnScene['etat'] =
  POUPI_DEMANDE === 'cache' ? 'cache' : POUPI_DEMANDE === 'retrouve' ? 'retrouve' : 'grotteOuverte';

/** Un monde d'après la Neige (`?vue=monde&monde=volcan&heros=ferme|defi|attend|parti`). */
function MondeVitrine() {
  const id = params.get('monde') ?? 'volcan';
  if (!estMondeAventure(id)) return null;
  const heros = (params.get('heros') ?? 'defi') as SceneMondeProps['heros'];
  const { typeSauvage, confiance } = MONDES[id];
  return (
    <SceneMonde
      monde={id}
      heros={heros}
      sauvages={[0, 3, 0, confiance].map((n, k) => ({
        id: `${typeSauvage}-${k + 1}`,
        confiance: n,
        max: confiance,
        pleine: n >= confiance,
      }))}
    />
  );
}

/** Les jeux d'un monde (`?vue=jeu&monde=volcan`, `&jeu=heros`) : la confiance monte toute seule. */
function JeuMondeVitrine() {
  const id = params.get('monde') ?? 'volcan';
  const confiance = useRef(1);
  const [partie, setPartie] = useState(0);
  if (!estMondeAventure(id)) return null;
  const { Aventure, DefiHeros } = JEUX_MONDES[id];
  const graine = Number(params.get('graine') ?? 7) + partie;
  const encore = () => {
    confiance.current = 1;
    setPartie((n) => n + 1);
  };
  const gagner = (n: number) => () => (confiance.current += n);
  return params.get('jeu') === 'heros' ? (
    <DefiHeros key={partie} graine={graine} onGagne={encore} onFermer={encore} />
  ) : (
    <Aventure
      key={partie}
      graine={graine}
      sauvage={{ id: `${MONDES[id].typeSauvage}-1`, confiance: 1 }}
      niveau={Number(params.get('niveau') ?? 0)}
      champignons={2}
      onMoment={gagner(1)}
      onChampignon={gagner(MONDES[id].champignon)}
      onGagne={encore}
      onFermer={encore}
    />
  );
}

/** J7 : le Mont Givre (`?vue=montgivre`). */
function MontGivreVitrine() {
  const [givres, setGivres] = useState(GIVRES_VITRINE);
  const [poupi, setPoupi] = useState<PoupiEnScene>({
    etat: POUPI_VITRINE,
    confiance: 0,
    flocons: 7,
  });
  const [choix, setChoix] = useState<string | null>(params.get('choix'));
  const un = (n: number, max: number) => Math.min(max, n + 1);
  return (
    <MontGivre
      givres={givres}
      poupi={poupi}
      selectionId={choix}
      immobileId={choix}
      onToucherGivre={(id) => {
        setChoix(id);
        setGivres((gs) =>
          gs.map((g) =>
            g.id === id
              ? {
                  ...g,
                  confiance: un(g.confiance, g.flocons),
                  pleine: g.confiance + 1 >= g.flocons,
                }
              : g,
          ),
        );
      }}
      onToucherPoupi={() => {
        setChoix(ID_POUPI);
        setPoupi((p) => ({ ...p, confiance: un(p.confiance ?? 0, p.flocons ?? 7) }));
      }}
      onToucherGrotte={() =>
        setPoupi((p) => (p.etat === 'cache' ? { ...p, etat: 'grotteOuverte' } : p))
      }
      onToucherPorte={() => setChoix(null)}
      onAutre={() => setChoix(null)}
    />
  );
}

/** J7 : les objets de la Neige de près (`?vue=neige`), sous l'angle du jeu. */
function ObjetsNeige() {
  const p = PALETTES.neige;
  return (
    <>
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.5]} />
      <directionalLight position={[-4, 10, 6]} intensity={2.2} color={p.lumiere.soleil} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial color={p.neige.neige} roughness={0.95} />
      </mesh>
      <PlaceRetour palette={p} x={-1.6} z={-2.6} mouvementReduit={false} />
      <group position={[-3.4, 0, 1.2]}>
        <SapinNeige palette={p} />
      </group>
      <group position={[0.2, 0, 0.6]}>
        <IglooNeige palette={p} />
      </group>
      <group position={[3.2, 0, -0.4]}>
        <GrotteNeige palette={p} ouverte />
      </group>
      <group position={[2.2, 0, 2.8]}>
        <GrotteNeige palette={p} ouverte={false} />
      </group>
      <group position={[-1.6, 0, 3.2]}>
        <RocherNeige palette={p} />
      </group>
    </>
  );
}

/**
 * `?vue=maison&maison=coin|demo` : la maison en modules de près, seule sur un carré d'herbe
 * (`&angle=` en degrés : la caméra tourne autour, pour voir les jonctions de tous les côtés).
 */
function MaisonDePres() {
  const p = PALETTES.prairie;
  const noeuds = useMemo(() => voisinsMaison(avecMaisonDemo(fermeVitrine(4))), []);
  return (
    <>
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.5]} />
      <directionalLight position={[-4, 10, 6]} intensity={2.5} color={p.lumiere.soleil} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial color={p.sol.herbeBord} roughness={0.95} />
      </mesh>
      <Maison palette={p} noeuds={noeuds} />
    </>
  );
}

const p = PALETTES.prairie;
const LISTE_ALLURES = [1, 2, 3, 4, 5] as const;

/** Un objet qui s'améliore, à une allure, centré sur ses cases. */
function Allure({ objet, allure }: { objet: string; allure: (typeof LISTE_ALLURES)[number] }) {
  if (objet === 'gardeManger') {
    return (
      <group position={[2.5, 0, 3]}>
        <Cultures
          palette={p}
          cultures={{
            parcelles: [],
            arbres: [],
            gardeManger: { pose: { i: 0.5, j: 0.5, rotation: 0 }, contenu: PLEIN, allure },
          }}
          caches={new Set()}
        />
      </group>
    );
  }
  if (allure < 3)
    return objet === 'mangeoire' ? <Mangeoire palette={p} /> : <Abreuvoir palette={p} />;
  return (
    <ObjetAmeliore
      objet={objet === 'mangeoire' ? 'mangeoire' : 'abreuvoir'}
      allure={allure as 3 | 4 | 5}
      palette={p}
      immobile
    />
  );
}

/** `?vue=ameliorations` : les 5 allures du garde-manger, de l'abreuvoir et de la mangeoire. */
function Allures() {
  return (
    <>
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.4]} />
      <directionalLight position={[-4, 10, 6]} intensity={2} color={p.lumiere.soleil} />
      <group rotation={[0, (Number(params.get('angle') ?? 0) * Math.PI) / 180, 0]}>
        {(params.get('objets') ?? 'gardeManger,abreuvoir,mangeoire').split(',').map((objet, j) =>
          LISTE_ALLURES.map((allure, k) => (
            <group key={`${objet}${allure}`} position={[(k - 2) * 2.7, -1, (j - 1) * 3.6]}>
              <Allure objet={objet} allure={allure} />
            </group>
          )),
        )}
      </group>
    </>
  );
}

/** `?vue=objet&id=gardeManger&allure=4` : une allure seule, fond transparent (les images des cartes). */
function AllureSeule() {
  const h = Number(params.get('haut') ?? 2);
  const d = h * 3.4;
  return (
    <Canvas
      camera={{ position: [d * 0.42, h * 0.5 + d * 0.5, d * 0.86], fov: 21 }}
      gl={{ alpha: true }}
    >
      <hemisphereLight args={[p.lumiere.ciel, p.lumiere.sol, 1.4]} />
      <directionalLight position={[-4, 7, 5]} intensity={2.4} color={p.lumiere.soleil} />
      <group position={[0, -h / 2, 0]}>
        <Allure
          objet={params.get('id') ?? 'gardeManger'}
          allure={Number(params.get('allure')) as (typeof LISTE_ALLURES)[number]}
        />
      </group>
    </Canvas>
  );
}

function Vitrine() {
  if (vue === 'maison') {
    const a = (Number(params.get('angle') ?? 45) * Math.PI) / 180;
    const d = Number(params.get('recul') ?? 8) * Math.max(1, (0.6 * innerHeight) / innerWidth);
    const [cx, cz] = (params.get('centre') ?? '1.5,1').split(',').map(Number);
    return (
      <Canvas
        camera={{ position: [cx! + d * Math.sin(a), d * 0.8, cz! + d * Math.cos(a)], fov: 30 }}
        onCreated={({ camera }) => camera.lookAt(cx!, 0.3, cz!)}
      >
        <color attach="background" args={['#e4ecef']} />
        <MaisonDePres />
      </Canvas>
    );
  }
  if (vue === 'jeu') return <JeuMondeVitrine />;
  if (vue === 'neige') {
    const d = 13 * Math.max(1, (0.75 * innerHeight) / innerWidth);
    return (
      <Canvas camera={{ position: [d, d * 0.85, d], fov: 30 }}>
        <color attach="background" args={['#ece4f2']} />
        <ObjetsNeige />
      </Canvas>
    );
  }
  if (vue === 'objets') {
    const d = 4.8 * Math.max(1, (0.55 * innerHeight) / innerWidth);
    return (
      <Canvas camera={{ position: [d, d * 0.9, d], fov: 30 }}>
        <color attach="background" args={['#e4ecef']} />
        <Objets />
      </Canvas>
    );
  }
  if (vue === 'cultures') {
    const d = 11 * Math.max(1, (0.8 * innerHeight) / innerWidth);
    return (
      <Canvas camera={{ position: [d, d * 0.9, d], fov: 30 }}>
        <color attach="background" args={['#e4ecef']} />
        <group position={[-2.6, 0, -0.8]}>
          <CulturesDePres />
        </group>
      </Canvas>
    );
  }
  if (vue === 'plantations') {
    const d = 10 * Math.max(1, (0.8 * innerHeight) / innerWidth);
    return (
      <Canvas camera={{ position: [d, d * 0.9, d], fov: 30 }}>
        <color attach="background" args={['#e4ecef']} />
        <group position={[-1.2, 0, -0.6]}>
          <Plantations />
        </group>
      </Canvas>
    );
  }
  if (vue === 'ameliorations') {
    const d = Number(params.get('recul') ?? 15) * Math.max(1, (0.8 * innerHeight) / innerWidth);
    return (
      <Canvas camera={{ position: [0, d * 0.5, d * 0.87], fov: 30 }}>
        <color attach="background" args={['#9dc866']} />
        <Allures />
      </Canvas>
    );
  }
  if (vue === 'objet' && params.has('allure')) return <AllureSeule />;
  if (vue === 'objet') {
    return (
      <Canvas camera={{ position: [3.4, 4.6, 7.4], fov: 21 }} gl={{ alpha: true }}>
        <hemisphereLight
          args={[PALETTES.prairie.lumiere.ciel, PALETTES.prairie.lumiere.sol, 1.4]}
        />
        <directionalLight
          position={[-4, 7, 5]}
          intensity={2.4}
          color={PALETTES.prairie.lumiere.soleil}
        />
        <group position={[0, -1.15, 0]}>
          <GrandObjet
            id={GRANDS_OBJETS.find((o) => o === params.get('id')) ?? 'fontaine'}
            palette={PALETTES.prairie}
            immobile
            bulle={params.get('bulle') !== '0'}
            serre={{ prets: Number(params.get('prets') ?? 3), pousse: 0 }}
          />
        </group>
      </Canvas>
    );
  }
  if (vue === 'boite') {
    return (
      <Canvas
        shadows="percentage"
        camera={{ position: [0, 2.4 * reculBoite, 6 * reculBoite], fov: 30 }}
      >
        <color attach="background" args={['#e4ecef']} />
        <group position={[0, -0.6, 0]}>
          <Boites />
        </group>
      </Canvas>
    );
  }
  if (vue === 'villageois') {
    return (
      <Canvas shadows="percentage" camera={{ position: [0, 3.2, 9], fov: 30 }}>
        <color attach="background" args={['#e4ecef']} />
        <group position={[0, -1.1, 0]} rotation={[0, -Math.PI / 4, 0]}>
          <Villageois />
        </group>
      </Canvas>
    );
  }
  if (vue === 'types') {
    return (
      <Canvas shadows="percentage" camera={{ position: [recul, recul, recul], fov: 30 }}>
        <color attach="background" args={['#e4ecef']} />
        <Galerie
          filtre={races}
          colonnes={Number(params.get('colonnes')) || (races ? 4 : undefined)}
          parRace={params.has('seul') ? 1 : undefined}
        />
      </Canvas>
    );
  }
  if (FERME_CACHE_CACHE) {
    return (
      <CacheCache ferme={FERME_CACHE_CACHE}>
        <Cadrage />
      </CacheCache>
    );
  }
  return (
    <Canvas
      shadows="percentage"
      camera={{ position: [10, 10, 10], fov: FOV_PRAIRIE, near: 1, far: 400 }}
    >
      <Cadrage />
      {params.get('mesure') === '1' && <Mesure />}
      {vue === 'monde' ? (
        <MondeVitrine />
      ) : vue === 'montgivre' ? (
        <MontGivreVitrine />
      ) : vue === 'marche' ? (
        <Marche />
      ) : (
        <Ferme />
      )}
    </Canvas>
  );
}

createRoot(document.getElementById('racine')!).render(<Vitrine />);
