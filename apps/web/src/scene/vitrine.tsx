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
 *   dans la bande ; `&nid2=plat|prepare|dore|occupe` son apparence) ; `&terrain=disponible`
 *   (ou `pasAssez`, `niveau`) montre le terrain à vendre sur le premier côté libre (`&cote=` en
 *   choisit un autre ; toucher le terrain l'achète dans la vitrine).
 * - J6 : `&constructions=1` (vue `marche`) pose les 6 constructions (avec `&cabane=3` : 12 × 12).
 * - J5 : `&boite=0|1` (vues `ferme` et `marche`) pose la boîte aux lettres, drapeau baissé ou
 *   levé ; la toucher lève ou baisse le drapeau. `?vue=boite` : les deux boîtes de près.
 * - J7 : `&glace=0|1` (vues `ferme` et `marche`) pose la porte de glace au bord gauche, fermée
 *   (pancarte « cadenas 10 ») ou ouverte (tourbillon, brume) ; la toucher l'ouvre ou la ferme.
 *   `?vue=montgivre` : l'île du Mont Givre avec 4 Givre (timide, curieux, gourmand, et un à la
 *   jauge pleine) ; `&poupi=cache|ouverte|retrouve` (défaut : ouverte) ; toucher un Givre ou
 *   Poupi le choisit (la vue le centre) et lui donne un flocon, toucher la grotte fermée l'ouvre,
 *   toucher ailleurs ferme le choix. `?vue=neige` : les objets de la Neige de près.
 * - Cache-cache : `?vue=cachecache` lance une partie avec Chocolat dans la ferme (par défaut avec
 *   la cachette maison, la cachette en foin et le tunnel ; `&constructions=` comme la vue
 *   `marche`, `&graine=` tire une autre partie). Toucher les cachettes pendant la recherche.
 *   `&carotte=ms` : une carotte à ce moment (le petit bout de Chocolat dépasse) ; `&fouiller=ms`
 *   : deux mauvaises cachettes touchées à ce moment ; `&trouver=ms` : la bonne touchée ;
 *   `&fermer=ms` : la partie s'arrête ce temps après la fin (le vrai Chocolat revient).
 *   `&debut=ms` : la partie commence après ce délai. Les moments se lisent à l'horloge de la
 *   partie (démo comprise) ; `body[data-cache-cache]` donne « phase:ms » pour les captures.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import {
  ACHATS,
  CABANE_NIVEAUX,
  COTES_FERME,
  VILLAGEOIS,
  type AchatId,
  type CoteFerme,
  type ObjetId,
  type TypeId,
  type VillageoisId,
} from '@foliii/content';
import {
  bandesParCote,
  cachettesCacheCache,
  caseApparition,
  casesPossibles,
  cheminCabane,
  cotesLibres,
  creerFerme,
  dispositionDepart,
  estRotation,
  objetsPresents,
  verifierPose,
  type Ferme as FermeJeu,
} from '@foliii/game-core';
import { Cadrage } from '../ui/Cadrage';
import { useCacheCache } from '../minigames/useCacheCache';
import { FOV_PRAIRIE } from './CameraLibre';
import { Galerie } from './Galerie';
import { VillageoisMeshy } from './Villageois';
import { Abreuvoir, Mangeoire } from './Achats3D';
import { BoiteAuxLettres } from './BoiteAuxLettres';
import { BOITE } from './plan';
import { textureCommande, textureEnvie } from './iconesMarche';
import { PALETTES } from './palettes';
import { OmbreDouce } from './partage';
import { Prairie, type CochonEnScene } from './Prairie';
import type { NidEnScene } from './nidScene';
import type {
  DepartEnScene,
  MarcheEnScene,
  TerrainsEnScene,
  VillageoisEnScene,
} from './marcheScene';
import type { DeplacementEnScene, PlacementEnScene } from './placementScene';
import { tailleDeNiveau } from './cabaneScene';
import { ID_POUPI, MontGivre, type GivreEnScene, type PoupiEnScene } from './MontGivre';
import { PorteGlace } from './PorteGlace';
import { GrotteNeige, IglooNeige, RocherNeige, SapinNeige } from './DecorNeige';
import '@fontsource-variable/nunito';

const params = new URLSearchParams(location.search);
const vue = params.get('vue') ?? 'types';
/** `?races=peruvien,sheltie` : seulement ces races, vues de plus près. */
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

/** J7 : `&glace=0|1` pose la porte de glace (fermée ou ouverte) ; la toucher l'ouvre ou la ferme. */
const glaceDemandee = params.get('glace');
function useGlace() {
  const [ouverte, setOuverte] = useState(glaceDemandee === '1');
  return {
    porteGlace: glaceDemandee === null ? null : { ouverte, niveau: 10 },
    onToucherPorteGlace: () => setOuverte((o) => !o),
  };
}

/** Extensions : `&ext=gauche` achète le Jardin des copains de ce côté (vue `marche`). */
const COTE_DEMANDE = params.get('ext') as CoteFerme | null;
const coteVitrine = (): CoteFerme | null =>
  COTE_DEMANDE && COTES_FERME.includes(COTE_DEMANDE) ? COTE_DEMANDE : null;
/** `&terrain=disponible|pasAssez|niveau` : les terrains à acheter sur les côtés libres. */
const TERRAIN_DEMANDE = params.get('terrain');
const nid2Demande = params.get('nid2') as Apparence | null;

/** Les terrains à acheter de la vitrine (aucun sans `&terrain=` ou si le jardin est acheté). */
function terrainsVitrine(ferme: FermeJeu): TerrainsEnScene | null {
  const etat = TERRAIN_DEMANDE;
  if (etat !== 'disponible' && etat !== 'pasAssez' && etat !== 'niveau') return null;
  if (ferme.achats.includes('enclos')) return null;
  const achat = ACHATS.find((a) => a.id === 'enclos')!;
  // Un seul terrain : `&cote=` s'il est libre, sinon le premier côté libre (comme le jeu).
  const libres = cotesLibres(ferme);
  const demande = params.get('cote') as CoteFerme | null;
  const cote = demande && libres.includes(demande) ? demande : libres[0];
  if (!cote) return null;
  return { achat: 'enclos', etat, prix: achat.prix, niveau: achat.niveau, cotes: [cote] };
}

/** La ferme avec le Jardin des copains acheté du côté `cote` (2e nid au milieu de la bande). */
function avecJardin(ferme: FermeJeu, cote: CoteFerme): FermeJeu {
  const f: FermeJeu = {
    ...ferme,
    achats: [...ferme.achats.filter((a) => a !== 'enclos'), 'enclos'],
    extensions: { ...ferme.extensions, enclos: { cote } },
  };
  return { ...f, disposition: { ...f.disposition, nid2: caseApparition(f, 'nid2') } };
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
  // Extensions : le jardin acheté au départ (`&ext=`), ou en touchant un terrain à acheter.
  const [cote, setCote] = useState<CoteFerme | null>(coteVitrine);
  const base = FERME_CONSTRUCTIONS ?? fermeVitrine(niveauCabane);
  const ferme = cote ? avecJardin(base, cote) : base;
  const marche: MarcheEnScene = {
    villageois,
    emplacements,
    niveauCabane,
    tailleGrille: tailleDeNiveau(niveauCabane),
    placement: placementVitrine(ferme),
    bandes: bandesParCote(ferme),
    terrains: terrainsVitrine(ferme),
  };
  const apparence = nidDemande && APPARENCES.includes(nidDemande) ? nidDemande : 'plat';
  const apparence2 = nid2Demande && APPARENCES.includes(nid2Demande) ? nid2Demande : 'plat';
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
      ]}
      onToucherTerrain={setCote}
      {...boite}
      {...glace}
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

function CacheCache({ ferme }: { ferme: FermeJeu }) {
  const partie = useMemo(() => cachettesCacheCache(ferme, GRAINE_CACHE_CACHE), [ferme]);
  // `&debut=ms` : la partie commence après ce délai (le temps que les modèles se chargent).
  const debut = Number(params.get('debut') ?? 0);
  const [lance, setLance] = useState(debut <= 0);
  const { etat, toucher, utiliserIndice } = useCacheCache(
    partie,
    lance ? GRAINE_CACHE_CACHE : GRAINE_CACHE_CACHE + 1,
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
      <PorteGlace pose={{ x: -2.2, z: -2.2, angle: 0 }} palette={p} ouverte />
      <PorteGlace pose={{ x: 1.2, z: -3.2, angle: 0 }} palette={p} ouverte={false} />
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

function Vitrine() {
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
        <Galerie filtre={races} colonnes={races ? 4 : undefined} />
      </Canvas>
    );
  }
  return (
    <Canvas
      shadows="percentage"
      camera={{ position: [10, 10, 10], fov: FOV_PRAIRIE, near: 1, far: 400 }}
    >
      <Cadrage />
      {vue === 'montgivre' ? (
        <MontGivreVitrine />
      ) : FERME_CACHE_CACHE ? (
        <CacheCache ferme={FERME_CACHE_CACHE} />
      ) : vue === 'marche' ? (
        <Marche />
      ) : (
        <Ferme />
      )}
    </Canvas>
  );
}

createRoot(document.getElementById('racine')!).render(<Vitrine />);
