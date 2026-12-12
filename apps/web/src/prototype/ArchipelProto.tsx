/**
 * PROTOTYPE (fil « Explorer un autre rendu pour un monde plus grand ») : l'archipel avec un
 * zoom en trois niveaux (monde → île → enclos). Ouvrir avec `?proto=archipel`.
 * Pas branché sur le jeu : seulement pour essayer la navigation et mesurer les perfs.
 *
 * - Un doigt glisse la vue (pas de rotation à un doigt), deux doigts zooment et tournent.
 * - Dézoomé (« Monde ») : les cochons des îles disparaissent, chaque île montre une pastille.
 * - Toucher une île y fait voler la caméra ; les pastilles du bas sautent d'île en île.
 */
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, MapControls, RoundedBox } from '@react-three/drei';
import {
  CanvasTexture,
  Color,
  ConeGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  BoxGeometry,
  Vector3,
  type Group,
} from 'three';
import { CochonModele } from '../scene/CochonModele';
import { Modele, ModeleInstancie, type Placement } from '../scene/Modele';
import { OmbreDouce } from '../scene/partage';
import { PALETTES } from '../scene/palettes';
import '@fontsource-variable/nunito';

const palette = PALETTES.prairie;
const FOV = 20;
const TAN = Math.tan((FOV * Math.PI) / 360);

type Genre = 'maison' | 'potager' | 'foin' | 'jeux' | 'village' | 'brume';
interface Ile {
  id: string;
  nom: string;
  emoji: string;
  x: number;
  z: number;
  cote: number;
  genre: Genre;
  cochons: number;
}

/** L'archipel de la Prairie : la maison (14 cases, cabane au niveau 4) et ses îles voisines. */
const ILES: readonly Ile[] = [
  { id: 'maison', nom: 'La cabane', emoji: '🏠', x: 0, z: 0, cote: 14, genre: 'maison', cochons: 8 },
  { id: 'potager', nom: 'Le potager', emoji: '🥕', x: 13.5, z: -1, cote: 8, genre: 'potager', cochons: 2 },
  { id: 'foin', nom: 'Le champ de foin', emoji: '🌾', x: -1, z: -13.5, cote: 8, genre: 'foin', cochons: 2 },
  { id: 'jeux', nom: 'Le parc de jeux', emoji: '🎈', x: 12, z: -12, cote: 7, genre: 'jeux', cochons: 3 },
  { id: 'village', nom: 'Le village', emoji: '🚪', x: -1, z: 13, cote: 7, genre: 'village', cochons: 0 },
  { id: 'brume', nom: 'Île dans la brume', emoji: '🔒', x: -13.5, z: 1, cote: 8, genre: 'brume', cochons: 0 },
];
const PONTS: ReadonlyArray<readonly [string, string]> = [
  ['maison', 'potager'],
  ['maison', 'foin'],
  ['potager', 'jeux'],
  ['maison', 'village'],
  ['maison', 'brume'],
];
const ile = (id: string) => ILES.find((i) => i.id === id)!;

/** Largeur de sol visible (unités) en dessous de laquelle on passe au niveau suivant. */
const SEUIL_ENCLOS = 10;
const SEUIL_ILE = 24;
const LARGEUR_MIN = 5;
const LARGEUR_MAX = 50;
type Niveau = 'monde' | 'ile' | 'enclos';
const NOMS_NIVEAU: Record<Niveau, string> = { monde: 'Monde', ile: 'Île', enclos: 'Enclos' };

// Géométries partagées (créées une fois : un nouvel objet à chaque rendu recréerait les maillages).
const GEO_PLANCHE = new BoxGeometry(1.5, 0.2, 0.45);
const GEO_CAROTTE = new ConeGeometry(0.16, 0.5, 8);
const GEO_SALADE = new SphereGeometry(0.2, 10, 8);
const GEO_NUAGE = new SphereGeometry(1, 14, 10);

const distancePour = (largeur: number, aspect: number) => largeur / (2 * TAN * aspect);

/** Dessus d'herbe en cases (damier doux), répété une fois par case. */
function textureCases(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = palette.sol.herbe[0]!;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = palette.sol.joint;
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 61, 61);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}

function Sol({ i, onToucher }: { i: Ile; onToucher: (e: ThreeEvent<MouseEvent>) => void }) {
  const mat = useMemo(() => {
    const t = textureCases();
    t.repeat.set(i.cote, i.cote);
    return new MeshStandardMaterial({ map: t, roughness: 0.95, color: i.genre === 'brume' ? '#d9e4dc' : '#ffffff' });
  }, [i]);
  return (
    <group onClick={onToucher}>
      <RoundedBox args={[i.cote + 0.2, 1.4, i.cote + 0.2]} radius={0.35} position={[0, -0.75, 0]}>
        <meshStandardMaterial color={palette.sol.terre} roughness={1} />
      </RoundedBox>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]} material={mat}>
        <planeGeometry args={[i.cote, i.cote]} />
      </mesh>
    </group>
  );
}

/** Toutes les planches de tous les ponts : un seul maillage instancié (un appel de dessin). */
function Ponts() {
  const ref = useRef<InstancedMesh>(null);
  const places = useMemo(() => {
    const p: { x: number; z: number; r: number }[] = [];
    for (const [a, b] of PONTS) {
      const A = ile(a);
      const B = ile(b);
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const long = Math.hypot(dx, dz);
      const r = Math.atan2(dx, dz);
      // Du bord de A au bord de B (approximation par le demi-côté).
      const debut = A.cote / 2 - 0.4;
      const fin = long - B.cote / 2 + 0.4;
      for (let d = debut; d <= fin; d += 0.55) p.push({ x: A.x + (dx * d) / long, z: A.z + (dz * d) / long, r });
    }
    return p;
  }, []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    places.forEach((p, k) => {
      o.position.set(p.x, -0.08, p.z);
      o.rotation.set(0, p.r, (k % 2 ? 1 : -1) * 0.03);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
      m.setColorAt(k, new Color(k % 3 ? '#c99a6e' : '#b8875c'));
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [places]);
  return (
    <instancedMesh ref={ref} args={[GEO_PLANCHE, undefined, places.length]}>
      <meshStandardMaterial roughness={1} />
    </instancedMesh>
  );
}

/** Rangées de carottes et salades : deux maillages instanciés pour tout le potager. */
function Potager({ cote }: { cote: number }) {
  const carottes = useRef<InstancedMesh>(null);
  const salades = useRef<InstancedMesh>(null);
  const n = (cote - 2) * (cote - 2);
  useEffect(() => {
    const o = new Object3D();
    let k = 0;
    for (let x = 0; x < cote - 2; x++)
      for (let z = 0; z < cote - 2; z++) {
        o.position.set(x - (cote - 3) / 2, 0.25, z - (cote - 3) / 2);
        o.scale.setScalar(0.8 + ((x * 7 + z * 3) % 5) * 0.06);
        o.updateMatrix();
        carottes.current?.setMatrixAt(k, o.matrix);
        o.position.y = 0.55;
        o.updateMatrix();
        salades.current?.setMatrixAt(k, o.matrix);
        k++;
      }
    for (const m of [carottes.current, salades.current]) if (m) m.instanceMatrix.needsUpdate = true;
  }, [cote]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
        <planeGeometry args={[cote - 1.4, cote - 1.4]} />
        <meshStandardMaterial color={palette.sol.terreFoncee} roughness={1} />
      </mesh>
      <instancedMesh ref={carottes} args={[GEO_CAROTTE, undefined, n]}>
        <meshStandardMaterial color={palette.repas.carotte} roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={salades} args={[GEO_SALADE, undefined, n]}>
        <meshStandardMaterial color={palette.repas.salade} roughness={0.9} />
      </instancedMesh>
    </>
  );
}

const placementsGrille = (cote: number, pas: number, y = 0): Placement[] => {
  const p: Placement[] = [];
  for (let x = -cote / 2 + pas; x < cote / 2; x += pas)
    for (let z = -cote / 2 + pas; z < cote / 2; z += pas) p.push({ p: [x, y, z], r: (x * z) % 3 });
  return p;
};

/** Clôture autour d'une île : un seul modèle instancié. */
const placementsCloture = (cote: number): Placement[] => {
  const p: Placement[] = [];
  const b = cote / 2 - 0.35;
  for (let t = -b + 1; t <= b - 1; t += 2) {
    p.push({ p: [t, 0, -b], r: 0 }, { p: [t, 0, b], r: 0 });
    p.push({ p: [-b, 0, t], r: Math.PI / 2 }, { p: [b, 0, t], r: Math.PI / 2 });
  }
  return p;
};

function Brume({ cote }: { cote: number }) {
  const ref = useRef<InstancedMesh>(null);
  const n = 14;
  useEffect(() => {
    const o = new Object3D();
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const r = (cote / 2.6) * (0.4 + (k % 3) * 0.3);
      o.position.set(Math.cos(a) * r, 0.6 + (k % 2) * 0.5, Math.sin(a) * r);
      o.scale.setScalar(1.2 + (k % 4) * 0.35);
      o.updateMatrix();
      ref.current?.setMatrixAt(k, o.matrix);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [cote]);
  return (
    <instancedMesh ref={ref} args={[GEO_NUAGE, undefined, n]}>
      <meshStandardMaterial color="#ffffff" transparent opacity={0.85} roughness={1} />
    </instancedMesh>
  );
}

/** Un cochon d'Inde qui se promène sur son île (marche très simple, pour le prototype). */
function Promeneur({
  graine,
  cote,
  depart,
  choisi,
  onChoisir,
}: {
  graine: string;
  cote: number;
  depart: number;
  choisi: boolean;
  onChoisir: () => void;
}) {
  const g = useRef<Group>(null);
  const etat = useRef({ but: new Vector3(), pause: depart });
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    const e = etat.current;
    if (choisi) return;
    e.pause -= dt;
    if (e.pause > 0) return;
    const d = e.but.clone().sub(o.position);
    d.y = 0;
    if (d.length() < 0.1) {
      const b = cote / 2 - 1.5;
      e.but.set((Math.random() * 2 - 1) * b, 0, (Math.random() * 2 - 1) * b);
      e.pause = 1 + Math.random() * 3;
      return;
    }
    d.normalize();
    o.position.addScaledVector(d, Math.min(dt, 0.1) * 0.9);
    o.rotation.y = Math.atan2(d.x, d.z);
  });
  const b = cote / 2 - 1.5;
  const a = depart * 2.39996;
  const r = b * Math.sqrt(depart / 9);
  const x0 = Math.cos(a) * r;
  const z0 = Math.sin(a) * r;
  return (
    <group
      ref={g}
      position={[x0, 0, z0]}
      onClick={(e) => {
        e.stopPropagation();
        onChoisir();
      }}
    >
      <CochonModele graine={graine} palette={palette} />
      <OmbreDouce c={palette.lumiere.ombre} s={[1.1, 0.9]} />
      {choisi && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.62, 0.78, 32]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      )}
    </group>
  );
}

function ContenuIle({ i, montrerCochons, choisi, onChoisir }: {
  i: Ile;
  montrerCochons: boolean;
  choisi: string | null;
  onChoisir: (id: string) => void;
}) {
  return (
    <>
      {i.genre === 'maison' && (
        <>
          <group position={[-3.5, 0, -3.5]}>
            <Modele nom="cabane4" taille={5.5} secours={null} />
          </group>
          <ModeleInstancie nom="cloture" taille={2} axe="x" placements={placementsCloture(i.cote)} secours={null} />
        </>
      )}
      {i.genre === 'potager' && <Potager cote={i.cote} />}
      {i.genre === 'foin' && (
        <ModeleInstancie nom="foin" taille={1.1} placements={placementsGrille(i.cote, 2)} secours={null} />
      )}
      {i.genre === 'jeux' && (
        <>
          {[-1.5, 1.5].map((x) => (
            <mesh key={x} position={[x, 0.45, 0]} rotation-z={Math.PI / 2}>
              <torusGeometry args={[0.7, 0.3, 12, 24, Math.PI]} />
              <meshStandardMaterial color={x < 0 ? '#f6b4c8' : '#b9d8f5'} roughness={0.9} />
            </mesh>
          ))}
        </>
      )}
      {i.genre === 'village' && (
        <Modele nom="porte" taille={3} axe="y" secours={null} />
      )}
      {i.genre === 'brume' && <Brume cote={i.cote} />}
      {montrerCochons &&
        Array.from({ length: i.cochons }, (_, k) => {
          const id = `${i.id}-${k}`;
          return (
            <Promeneur
              key={id}
              graine={k === 0 && i.id === 'maison' ? 'popcorn' : k === 1 && i.id === 'maison' ? 'chocolat' : id}
              cote={i.cote}
              depart={k + 1}
              choisi={choisi === id}
              onChoisir={() => onChoisir(id)}
            />
          );
        })}
    </>
  );
}

interface Vol {
  cible: Vector3;
  largeur: number;
}

function Monde({
  vol,
  setVol,
  niveau,
  setNiveau,
  setIleVue,
  setStats,
}: {
  vol: Vol | null;
  setVol: (v: Vol | null) => void;
  niveau: Niveau;
  setNiveau: (n: Niveau) => void;
  setIleVue: (id: string | null) => void;
  setStats: (s: string) => void;
}) {
  const controles = useRef<React.ComponentRef<typeof MapControls>>(null);
  const { camera, size, gl } = useThree();
  const [choisi, setChoisi] = useState<string | null>(null);
  const aspect = size.width / size.height;
  const mesure = useRef({ t: 0, images: 0 });

  useEffect(() => {
    const c = controles.current;
    if (!c) return;
    c.minDistance = distancePour(LARGEUR_MIN, Math.min(aspect, 1));
    c.maxDistance = distancePour(LARGEUR_MAX, Math.min(aspect, 1));
  }, [aspect]);

  useFrame((_, dt) => {
    const c = controles.current;
    if (!c) return;
    // Vol doux vers une île (cible et distance amorties).
    if (vol) {
      const k = 1 - Math.exp(-dt * 4);
      const ecart = camera.position.clone().sub(c.target);
      const dVoulue = distancePour(vol.largeur, Math.min(aspect, 1));
      const d = ecart.length() + (dVoulue - ecart.length()) * k;
      c.target.lerp(vol.cible, k);
      camera.position.copy(c.target).add(ecart.setLength(d));
      c.update();
      if (c.target.distanceTo(vol.cible) < 0.05 && Math.abs(d - dVoulue) < 0.5) setVol(null);
    }
    // Garde la vue au-dessus de l'archipel.
    const t = c.target;
    const borne = 20;
    if (Math.abs(t.x) > borne || Math.abs(t.z - 0) > borne) {
      const avant = t.clone();
      t.x = Math.max(-borne, Math.min(borne, t.x));
      t.z = Math.max(-borne, Math.min(borne, t.z));
      camera.position.add(t.clone().sub(avant));
    }
    // Niveau de zoom (largeur de sol visible au centre), avec un peu d'hystérésis.
    const largeur = 2 * camera.position.distanceTo(t) * TAN * Math.min(aspect, 1);
    const n: Niveau = largeur < SEUIL_ENCLOS ? 'enclos' : largeur < SEUIL_ILE ? 'ile' : 'monde';
    if (n !== niveau) setNiveau(n);
    let proche: Ile | null = null;
    let dMin = Infinity;
    for (const i of ILES) {
      const d = Math.hypot(i.x - t.x, i.z - t.z);
      if (d < i.cote * 0.75 && d < dMin) {
        dMin = d;
        proche = i;
      }
    }
    setIleVue(n === 'monde' ? null : (proche?.id ?? null));
    // Mesures : images par seconde, appels de dessin, triangles.
    const m = mesure.current;
    m.t += dt;
    m.images++;
    if (m.t > 0.5) {
      const info = gl.info.render;
      setStats(`${Math.round(m.images / m.t)} i/s · ${info.calls} dessins · ${Math.round(info.triangles / 1000)} k tri`);
      m.t = 0;
      m.images = 0;
    }
  });

  const montrerCochons = niveau !== 'monde';
  return (
    <>
      <MapControls
        ref={controles}
        makeDefault
        enableDamping
        dampingFactor={0.12}
        screenSpacePanning={false}
        // Pas de rotation (choix de Fabio) : angle fixe, le zoom va vers l'endroit pincé.
        enableRotate={false}
        zoomToCursor
        onStart={() => setVol(null)}
      />
      <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.5]} />
      <directionalLight position={[-6, 12, 8]} intensity={1.8} color={palette.lumiere.soleil} />
      <Ponts />
      {ILES.map((i) => (
        <group key={i.id} position={[i.x, 0, i.z]}>
          <Sol
            i={i}
            onToucher={(e) => {
              e.stopPropagation();
              setChoisi(null);
              setVol({ cible: new Vector3(i.x, 0, i.z), largeur: i.cote * 1.2 });
            }}
          />
          <ContenuIle
            i={i}
            montrerCochons={montrerCochons}
            choisi={choisi}
            onChoisir={(id) => {
              setChoisi(id);
              setVol({ cible: new Vector3(i.x, 0, i.z), largeur: 8 });
            }}
          />
          {niveau === 'monde' && (
            <Html position={[0, 1.5, 0]} center zIndexRange={[10, 0]}>
              <button
                type="button"
                className="proto-pastille"
                onClick={() => setVol({ cible: new Vector3(i.x, 0, i.z), largeur: i.cote * 1.2 })}
              >
                <span>{i.emoji}</span>
                {i.cochons > 0 && <small>{i.cochons} 🐹</small>}
                {i.genre === 'brume' && <small>150 🪙</small>}
              </button>
            </Html>
          )}
        </group>
      ))}
    </>
  );
}

const CSS = `
html,body,#root{margin:0;height:100%;overflow:hidden;font-family:'Nunito Variable',sans-serif;
  background:linear-gradient(#bfdcf0,#e9eef0 55%,#f7e3d2);touch-action:none}
.proto-haut{position:fixed;top:10px;left:10px;right:10px;display:flex;justify-content:space-between;gap:8px;pointer-events:none}
.proto-carte{background:#fffaf0;border-radius:18px;padding:8px 14px;box-shadow:0 3px 0 #e8d9bf;font-weight:800;color:#5b4636;font-size:15px}
.proto-carte small{display:block;font-weight:600;font-size:11px;opacity:.7}
.proto-bas{position:fixed;left:0;right:0;bottom:max(12px,env(safe-area-inset-bottom));display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:0 8px}
.proto-bas button,.proto-pastille{border:0;background:#fffaf0;border-radius:999px;padding:9px 13px;font:inherit;font-weight:800;color:#5b4636;
  box-shadow:0 3px 0 #e8d9bf;font-size:14px;min-height:44px;cursor:pointer}
.proto-bas button.actif{background:#f08a3c;color:#fff;box-shadow:0 3px 0 #c76a25}
.proto-pastille{display:flex;align-items:center;gap:4px;padding:4px 10px;min-height:40px;white-space:nowrap;line-height:1}
.proto-pastille span{font-size:20px}.proto-pastille small{font-weight:700;opacity:.75}
`;

function ArchipelProto(): JSX.Element {
  const [vol, setVol] = useState<Vol | null>(null);
  const [niveau, setNiveau] = useState<Niveau>('ile');
  const [ileVue, setIleVue] = useState<string | null>('maison');
  const [stats, setStats] = useState('');
  const aspect = innerWidth / innerHeight;
  const d0 = distancePour(ile('maison').cote * 1.2, Math.min(aspect, 1));
  const p0 = new Vector3(1, 1.15, 1).setLength(d0);
  const titre = ileVue ? ile(ileVue).nom : 'La Prairie';
  return (
    <>
      <style>{CSS}</style>
      <Canvas
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        camera={{ fov: FOV, position: [p0.x, p0.y, p0.z], near: 1, far: 2000 }}
      >
        <Monde
          vol={vol}
          setVol={setVol}
          niveau={niveau}
          setNiveau={setNiveau}
          setIleVue={setIleVue}
          setStats={setStats}
        />
      </Canvas>
      <div className="proto-haut">
        <div className="proto-carte">
          {titre}
          <small>Zoom : {NOMS_NIVEAU[niveau]}</small>
        </div>
        <div className="proto-carte">
          <small>Prototype</small>
          <small>{stats}</small>
        </div>
      </div>
      <div className="proto-bas">
        <button
          type="button"
          className={niveau === 'monde' ? 'actif' : ''}
          onClick={() => setVol({ cible: new Vector3(1.5, 0, -1.5), largeur: 40 })}
        >
          🗺️ Carte
        </button>
        {ILES.filter((i) => i.genre !== 'brume').map((i) => (
          <button
            key={i.id}
            type="button"
            className={ileVue === i.id ? 'actif' : ''}
            onClick={() => setVol({ cible: new Vector3(i.x, 0, i.z), largeur: i.cote * 1.2 })}
          >
            {i.emoji}
          </button>
        ))}
      </div>
    </>
  );
}

export function lancerPrototype(racine: HTMLElement): void {
  createRoot(racine).render(<ArchipelProto />);
}
