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
 *   soulevé sur la case visée, en rouge doux si elle est refusée) ; aussi `deplacer=nid`,
 *   `piquou` ou `boite`. `&poser=nid:5,5;piquou:6,1:2` pose des objets ailleurs (coin i,j et
 *   rotation facultative, sans vérification) ; `&nid=occupe` y met le duo en sieste.
 * - J6 : `&constructions=1` (vue `marche`) pose les 7 constructions (avec `&cabane=3` : 12 × 12).
 *   `&copains=1` met Popcorn et Chocolat dans l'enclos des copains ; `&copains=entrent` : ils y
 *   entrent (par le portillon) après `?delai=` ms ; `&copains=sortent` : ils en sortent.
 *   `&suivre=popcorn` : la caméra suit ce cochon d'Inde (il s'arrête, comme menu ouvert), pour
 *   zoomer sur lui à la molette.
 * - J5 : `&boite=0|1` (vues `ferme` et `marche`) pose la boîte aux lettres, drapeau baissé ou
 *   levé ; la toucher lève ou baisse le drapeau. `?vue=boite` : les deux boîtes de près.
 */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import {
  VILLAGEOIS,
  type AchatId,
  type ObjetId,
  type TypeId,
  type VillageoisId,
} from '@foliii/content';
import {
  casesPossibles,
  creerFerme,
  estRotation,
  objetsPresents,
  tailleGrille,
  verifierPose,
  type Ferme,
} from '@foliii/game-core';
import { Cadrage } from '../ui/Cadrage';
import { FOV_PRAIRIE } from './CameraLibre';
import { Galerie } from './Galerie';
import { VillageoisModele } from './Villageois';
import { Abreuvoir, Mangeoire } from './Achats3D';
import { BoiteAuxLettres } from './BoiteAuxLettres';
import { BOITE } from './plan';
import { textureCommande, textureEnvie } from './iconesMarche';
import { PALETTES } from './palettes';
import { OmbreDouce } from './partage';
import { Prairie, type CochonEnScene } from './Prairie';
import type { NidEnScene } from './nidScene';
import type { DepartEnScene, MarcheEnScene, VillageoisEnScene } from './marcheScene';
import { placementDepart, type DeplacementEnScene, type PlacementEnScene } from './placementScene';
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
 * `&deplacer=…&vers=i,j&rotation=r` : un déplacement en cours, calculé sur une ferme neuve (avec
 * `achats`). Sans `rotation`, celle où l'objet est posé.
 */
function deplacementDemande(): DeplacementEnScene | null {
  const objet = params.get('deplacer') as ObjetId | null;
  if (!objet) return null;
  const ferme = { ...creerFerme(0), achats };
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

/**
 * J6 : `&constructions=1` (vue `marche`) achète et pose les 7 constructions, chacune sur la case
 * possible la plus proche de sa place d'exemple (`casesPossibles` de game-core, rotation 0), dans
 * la ferme de la cabane demandée (`&cabane=3` : 12 × 12). `&constructions=tunnel,enclos` : celles-là.
 */
const PLACES_CONSTRUCTIONS: ReadonlyArray<[ObjetId, number, number]> = [
  ['enclos', -2, 5],
  ['solDoux', 2, 7],
  ['aireJeu', 6, 6],
  ['tunnel', 2, 4],
  ['cachetteMaison', 0, 2],
  ['cachetteFoin', 5, 3],
  ['jouets', -1, 4],
];
function fermeConstructions(): Ferme | null {
  const demande = params.get('constructions');
  if (!demande) return null;
  const voulues = demande === '1' ? null : demande.split(',');
  const cabanes = (['cabane', 'cabaneEtage', 'cabaneManoir'] as const).slice(
    0,
    niveauDeVitrine - 1,
  );
  let ferme: Ferme = { ...creerFerme(0), achats: [...achats, ...cabanes] };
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

/** J6 : `&copains=1|entrent|sortent` (vue `marche`, avec l'enclos posé). */
const copainsDemandes = params.get('copains');
const COPAINS = ['popcorn', 'chocolat'];
const avecCopains = (cs: CochonEnScene[], dedans: boolean) =>
  cs.map((c) => (c.id !== undefined && COPAINS.includes(c.id) ? { ...c, enclos: dedans } : c));

/**
 * `&poser=nid:5,5;piquou:6,1:2` : les objets posés ailleurs que sur leur case de départ (coin i,j
 * et rotation facultative), sans vérification. `undefined` sans `poser`.
 */
function placementDemande(
  emplacements: MarcheEnScene['emplacements'],
): PlacementEnScene | undefined {
  const poser = params.get('poser');
  if (!poser) return undefined;
  const depart = placementDepart(emplacements);
  const disposition = { ...depart.disposition };
  for (const morceau of poser.split(';')) {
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
  return { ...depart, disposition };
}

/** Démonstration du marché du village (J3). */
function Marche() {
  const [cochons, setCochons] = useState<CochonEnScene[]>(() =>
    avecCopains(
      FERME.slice(0, 6).map((c) => (c.id === 'popcorn' ? { ...c, envie: 'foin' } : c)),
      copainsDemandes === '1' || copainsDemandes === 'sortent',
    ),
  );
  useEffect(() => {
    if (copainsDemandes !== 'entrent' && copainsDemandes !== 'sortent') return;
    const t = setTimeout(
      () => setCochons((cs) => avecCopains(cs, copainsDemandes === 'entrent')),
      delai,
    );
    return () => clearTimeout(t);
  }, []);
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
  const emplacements: MarcheEnScene['emplacements'] = {
    mangeoire: etatAchat('mangeoire'),
    abreuvoir: etatAchat('abreuvoir'),
  };
  const marche: MarcheEnScene = {
    villageois,
    emplacements,
    niveauCabane,
    ...(FERME_CONSTRUCTIONS && { tailleGrille: tailleGrille(FERME_CONSTRUCTIONS) }),
    placement: FERME_CONSTRUCTIONS
      ? {
          disposition: FERME_CONSTRUCTIONS.disposition,
          presents: objetsPresents(FERME_CONSTRUCTIONS),
        }
      : placementDemande(emplacements),
  };
  const apparence = nidDemande && APPARENCES.includes(nidDemande) ? nidDemande : 'plat';
  return (
    <Prairie
      cochons={cochons}
      sale={false}
      propreteCabane={80}
      selectionId={null}
      onSelection={() => {}}
      immobileId={params.get('suivre')}
      marche={marche}
      departs={departs}
      deplacement={deplacementDemande()}
      nid={apparence === 'occupe' ? sieste(0.62) : { apparence }}
      {...boite}
    />
  );
}

function Ferme() {
  const naissance = vue === 'naissance';
  const boite = useBoite();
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
          <VillageoisModele v={{ id, visuel: visuel(id), icone: 'coeur' }} palette={p} />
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

function Vitrine() {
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
      {vue === 'marche' ? <Marche /> : <Ferme />}
    </Canvas>
  );
}

createRoot(document.getElementById('racine')!).render(<Vitrine />);
