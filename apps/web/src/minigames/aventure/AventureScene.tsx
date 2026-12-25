/**
 * La scène de l'aventure du Mont Givre (rendus AVENTURE-1, 2A et 3 choisis par Fabio) : une
 * clairière dans la même forêt de sapins sans fin que le Mont Givre. Trois tableaux au même
 * endroit : les pistes, l'approche de sapin en sapin (le Givre au fond), le bon moment (la caméra
 * s'approche de lui). Les règles sont dans `logique.ts` ; ici on ne fait que montrer et toucher.
 */
import { useEffect, useMemo, useRef, useState, type JSX, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  CircleGeometry,
  DoubleSide,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
  type Mesh,
  type PerspectiveCamera,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AVENTURE_NEIGE, auNiveau, type GenrePiste } from '@foliii/content';
import { Ciel } from '../../scene/Ciel';
import { CochonModele } from '../../scene/CochonModele';
import { ECHELLE_COCHON, poseJoie } from '../../scene/CochonPromeneur';
import { SapinNeige } from '../../scene/DecorNeige';
import { Fige } from '../../scene/Fige';
import { Foret } from '../../scene/Foret';
import { PreSansFin } from '../../scene/Horizon';
import { Flocons } from '../../scene/MontGivre';
import { GEO, MAT_INVISIBLE, OmbreDouce, mat, matLumineux, matPelage } from '../../scene/partage';
import { PALETTES } from '../../scene/palettes';
import { ileSimple } from '../../scene/plan';
import { Soleil } from '../../scene/Prairie';
import { GestionQualite } from '../../scene/Qualite';
import { RenduMaquette } from '../../scene/RenduMaquette';
import {
  GIVRE,
  POSITION_GIVRE,
  ciblesPossibles,
  dansLeRegard,
  regardA,
  type EtatApproche,
  type EtatMoment,
} from './logique';
import { COUPURE, empreintes, pisteTouchee, sapinsDesPistes, surPiste } from './traces';

export type Tableau = 'pistes' | 'approche' | 'moment';

const PALETTE = PALETTES.neige;
/** Milieu de la clairière, et sa taille (la forêt commence environ 5,6 cases plus loin). */
const CENTRE = { x: 0, z: -6 };
const ILE = ileSimple({ xMin: -2.4, xMax: 2.4, zMin: -8.4, zMax: -3.6 });
/** Ce que couvre la carte d'ombre du soleil. */
const ILE_OMBRES = ileSimple({ xMin: -8, xMax: 8, zMin: -14, zMax: 2 });

/** Couleurs propres à l'aventure (rendus 1, 2A et 3). */
const TEINTES = {
  trace: '#6fa9e6',
  regard: '#ffdf7a',
  alerte: '#ff9a6b',
  halo: '#ffe694',
  anneau: '#fff6e2',
  vert: '#3cc47e',
  touffe: '#6d9fdc',
} as const;

const plat = (couleur: string, opacite: number) =>
  new MeshBasicMaterial({
    color: couleur,
    transparent: true,
    opacity: opacite,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
/** Un disque à plat sur la neige (rayons en x et z). */
const disque = (x: number, z: number, rx: number, rz = rx) =>
  new CircleGeometry(1, 14)
    .rotateX(-Math.PI / 2)
    .scale(rx, 1, rz)
    .translate(x, 0, z);

/** Une patte à plat : le coussinet et quatre doigts vers +z. */
const patte = () =>
  mergeGeometries([
    disque(0, -0.04, 0.13, 0.11),
    disque(-0.13, 0.1, 0.045, 0.06),
    disque(-0.045, 0.15, 0.045, 0.065),
    disque(0.045, 0.15, 0.045, 0.065),
    disque(0.13, 0.1, 0.045, 0.06),
  ]);

/** Libère une géométrie construite pour une manche quand elle change. */
function useLiberer(g: BufferGeometry) {
  useEffect(() => () => g.dispose(), [g]);
}

/* ------------------------------------------------------------------ caméra */

/** Point visé, inclinaison (rad), et ce qui doit tenir à l'écran (largeur, profondeur au sol). */
const VUES: Record<Tableau, { vise: Vector3; angle: number; l: number; p: number }> = {
  pistes: { vise: new Vector3(0, 0, -5.9), angle: 0.72, l: 8.2, p: 17.5 },
  approche: { vise: new Vector3(0, 0, -6.2), angle: 0.86, l: 9.6, p: 18 },
  moment: { vise: new Vector3(0, 0.5, POSITION_GIVRE.z + 0.2), angle: 0.62, l: 6.2, p: 12 },
};

function Camera({ tableau, sansMouvement }: { tableau: Tableau; sansMouvement: boolean }): null {
  const etat = useRef<{ vise: Vector3; angle: number; d: number } | null>(null);
  useFrame(({ camera, size }, dt) => {
    const v = VUES[tableau];
    const demi = Math.tan((((camera as PerspectiveCamera).fov / 2) * Math.PI) / 180);
    const aspect = size.width / Math.max(1, size.height);
    const d = Math.max(v.l / (2 * demi * aspect), (v.p * Math.sin(v.angle)) / (2 * demi));
    const e = (etat.current ??= { vise: v.vise.clone(), angle: v.angle, d });
    const k = sansMouvement ? 1 : 1 - Math.exp(-dt * 3.5);
    e.vise.lerp(v.vise, k);
    e.angle += (v.angle - e.angle) * k;
    e.d += (d - e.d) * k;
    camera.position.set(
      e.vise.x,
      e.vise.y + Math.sin(e.angle) * e.d,
      e.vise.z + Math.cos(e.angle) * e.d,
    );
    camera.lookAt(e.vise);
  });
  return null;
}

/* ------------------------------------------------------------------ 1. les pistes */

/** La marche de Popcorn sur la piste choisie : `t` de 0 à 1. */
export interface Marche {
  piste: number;
  t: number;
}

function Pistes({
  pistes,
  graine,
  niveau,
  choisie,
  onPiste,
  sansMouvement,
}: {
  pistes: readonly GenrePiste[];
  graine: number;
  niveau: number;
  choisie: number | null;
  onPiste: (k: number) => void;
  sansMouvement: boolean;
}): JSX.Element {
  const n = PALETTE.neige;
  const sapins = useMemo(() => sapinsDesPistes(graine), [graine]);
  const bonne = pistes.indexOf('fraiche');
  const A = AVENTURE_NEIGE.pistes;
  const toucher = (ev: ThreeEvent<PointerEvent>) => {
    if (choisie === null) onPiste(pisteTouchee(ev.point));
  };
  return (
    <group>
      <Fige key={graine}>
        <group>
          {sapins.map((s, k) => (
            <group key={k} position={[s.x, 0, s.z]} rotation={[0, k * 1.3, 0]}>
              <SapinNeige palette={PALETTE} taille={s.taille} />
            </group>
          ))}
        </group>
      </Fige>
      {pistes.map((genre, k) => (
        <Traces key={`${graine}-${k}`} k={k} genre={genre} graine={graine} niveau={niveau} />
      ))}
      {pistes.map((genre, k) => {
        if (genre !== 'coupee') return null;
        const p = surPiste(k, COUPURE);
        return (
          <group key={k} position={[p.x, 0, p.z]}>
            <mesh
              geometry={GEO.boule}
              material={matPelage(n.neige, '#ffffff')}
              position={[0, 0.18, 0]}
              scale={[1.15, 0.85, 0.95]}
            />
            <mesh
              geometry={GEO.boule}
              material={matPelage(n.neigeOmbre, n.neige)}
              position={[0.5, 0.06, 0.2]}
              scale={[0.55, 0.45, 0.5]}
            />
            <OmbreDouce c={PALETTE.lumiere.ombre} s={[1.7, 1.3]} opacite={0.35} />
          </group>
        );
      })}
      {niveau < A.touffeAvant && bonne >= 0 && <Touffe k={bonne} />}
      {niveau < A.scintilleAvant && bonne >= 0 && <Scintille k={bonne} immobile={sansMouvement} />}
      <mesh
        geometry={GEO.plan}
        material={MAT_INVISIBLE}
        position={[0, 0.02, -8.5]}
        scale={[40, 1, 17]}
        onPointerDown={toucher}
      />
    </group>
  );
}

function Traces({
  k,
  genre,
  graine,
  niveau,
}: {
  k: number;
  genre: GenrePiste;
  graine: number;
  niveau: number;
}): JSX.Element {
  const geo = useMemo(
    () =>
      mergeGeometries(
        empreintes(k, genre, graine).map((p) =>
          patte().scale(1.15, 1, 1.15).rotateY(p.cap).translate(p.x, 0, p.z),
        ),
      ),
    [k, genre, graine],
  );
  useLiberer(geo);
  const nette = genre === 'vieille' ? auNiveau(AVENTURE_NEIGE.pistes.netteteVieille, niveau) : 1;
  const matiere = useMemo(() => plat(TEINTES.trace, 0.9 * nette), [nette]);
  useEffect(() => () => matiere.dispose(), [matiere]);
  return <mesh geometry={geo} material={matiere} position={[0, 0.02, 0]} />;
}

/** Une touffe de poils bleus accrochée à un sapin, près de la bonne piste. */
function Touffe({ k }: { k: number }): JSX.Element {
  const p = surPiste(k, 0.5);
  const x = p.x + (k === 0 ? -0.75 : 0.75);
  return (
    <group position={[x, 0, p.z]}>
      <mesh
        geometry={GEO.cylindre}
        material={mat(PALETTE.neige.tronc)}
        position={[0, 0.25, 0]}
        scale={[0.14, 0.5, 0.14]}
      />
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          geometry={GEO.boule}
          material={matPelage(TEINTES.touffe, '#b9d6f7')}
          position={[Math.sin(i * 1.3) * 0.14, 0.52 + (i % 2) * 0.1, Math.cos(i * 1.3) * 0.12]}
          rotation={[0, 0, i]}
          scale={[0.16, 0.34, 0.16]}
        />
      ))}
    </group>
  );
}

/** Quelques éclats qui passent sur les traces de la bonne piste. */
function Scintille({ k, immobile }: { k: number; immobile: boolean }): JSX.Element {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    ref.current?.children.forEach((m, i) => {
      const s = immobile ? 0.5 : Math.max(0, Math.sin(clock.elapsedTime * 2.2 - i * 0.9));
      m.scale.setScalar(0.09 * s);
    });
  });
  return (
    <group ref={ref}>
      {Array.from({ length: 7 }, (_, i) => {
        const p = surPiste(k, 0.08 + i * 0.13);
        return (
          <mesh
            key={i}
            geometry={GEO.bille}
            material={matLumineux('#ffffff')}
            position={[p.x + (i % 2 ? 0.28 : -0.28), 0.14, p.z]}
          />
        );
      })}
    </group>
  );
}

/* ------------------------------------------------------------------ 2. l'approche */

/** Les sapins sont juste derrière la place de Popcorn : on le voit toujours. */
const RECUL_SAPIN = 0.8;

function Approche({
  etat,
  onCible,
  sansMouvement,
}: {
  etat: RefObject<EtatApproche>;
  onCible: (cible: number) => void;
  sansMouvement: boolean;
}): JSX.Element {
  const e0 = etat.current;
  const { portee, demiAngle } = e0.reglage;
  const n = PALETTE.neige;
  /** Ce qui change l'affichage des cibles : la cachette de Popcorn, et s'il court. */
  const [ici, setIci] = useState(`${e0.ici}`);
  const eventail = useRef<Group>(null);
  const halos = useRef<Group>(null);
  const matieres = useMemo(
    () => ({ fond: plat(TEINTES.regard, 0.42), bord: plat(TEINTES.regard, 0.75) }),
    [],
  );
  const matHalo = useMemo(() => plat(TEINTES.halo, 0.95), []);
  useEffect(
    () => () => {
      matieres.fond.dispose();
      matieres.bord.dispose();
      matHalo.dispose();
    },
    [matieres, matHalo],
  );
  const debut = -Math.PI / 2 - demiAngle;
  const geoFond = useMemo(
    () => new CircleGeometry(portee, 28, debut, demiAngle * 2).rotateX(-Math.PI / 2),
    [portee, demiAngle, debut],
  );
  useLiberer(geoFond);
  const geoBord = useMemo(
    () =>
      new RingGeometry(portee - 0.12, portee, 28, 1, debut, demiAngle * 2).rotateX(-Math.PI / 2),
    [portee, demiAngle, debut],
  );
  useLiberer(geoBord);
  const cachettes = e0.cachettes;
  /** Où Popcorn peut courir : [cible, sa place] ; rien pendant une course. */
  const cibles = useMemo(
    () =>
      ici.startsWith('v')
        ? []
        : ciblesPossibles({ cachettes, ici: Number(ici), vers: null, fin: null }).map(
            (c) => [c, c === GIVRE ? POSITION_GIVRE : cachettes[c]!] as const,
          ),
    [ici, cachettes],
  );
  const geoPoints = useMemo(() => {
    const points: BufferGeometry[] = [disque(0, 60, 0.01)];
    const depart = cachettes[Number(ici)];
    if (depart) {
      for (const [c, b] of cibles) {
        const d = Math.hypot(b.x - depart.x, b.z - depart.z);
        const fin = c === GIVRE ? 1.5 : 1.05;
        for (let s = 1.1; s < d - fin + 0.05; s += 0.42) {
          points.push(
            disque(
              depart.x + ((b.x - depart.x) * s) / d,
              depart.z + ((b.z - depart.z) * s) / d,
              0.075,
            ),
          );
        }
      }
    }
    return mergeGeometries(points);
  }, [ici, cachettes, cibles]);
  useLiberer(geoPoints);

  useFrame(({ clock }) => {
    const e = etat.current;
    const cle = e.vers === null ? `${e.ici}` : `v${e.vers}`;
    if (cle !== ici) setIci(cle);
    const { angle, alerte } = regardA(e.regards, e.t);
    if (eventail.current) eventail.current.rotation.y = angle;
    const vu =
      e.fin === 'repere' ||
      (e.vers !== null && e.vu > 0 && dansLeRegard(e.x, e.z, angle, e.reglage));
    const couleur = vu ? TEINTES.alerte : TEINTES.regard;
    for (const m of eventail.current?.children ?? []) {
      ((m as Mesh).material as MeshBasicMaterial).color.set(couleur);
    }
    // L'éventail pâlit juste avant qu'il tourne la tête : le moment d'attendre.
    const fond = eventail.current?.children[0] as Mesh | undefined;
    if (fond) (fond.material as MeshBasicMaterial).opacity = alerte && !vu ? 0.22 : 0.42;
    if (halos.current) {
      const s = sansMouvement ? 1 : 1 + Math.sin(clock.elapsedTime * 3.2) * 0.04;
      halos.current.children.forEach((h) => h.children[0]?.scale.set(s, 1, s));
    }
  });

  return (
    <group>
      <Fige key={e0.cachettes.map((c) => c.x).join()}>
        <group>
          {e0.cachettes.map((c, k) => (
            <group
              key={k}
              position={[c.x, 0, c.z - RECUL_SAPIN]}
              rotation={[0, c.genre === 'sapin' ? k * 1.7 : 0, 0]}
            >
              {c.genre === 'sapin' ? (
                <SapinNeige palette={PALETTE} taille={1.15} />
              ) : (
                <>
                  <mesh
                    geometry={GEO.boule}
                    material={matPelage(n.neige, '#ffffff')}
                    position={[0, 0.25, 0]}
                    scale={[1.75, 1.2, 1.2]}
                  />
                  <OmbreDouce c={PALETTE.lumiere.ombre} s={[1.9, 1.5]} opacite={0.35} />
                </>
              )}
            </group>
          ))}
        </group>
      </Fige>
      <group ref={eventail} position={[POSITION_GIVRE.x, 0.012, POSITION_GIVRE.z]}>
        <mesh geometry={geoFond} material={matieres.fond} />
        <mesh geometry={geoBord} material={matieres.bord} position={[0, 0.004, 0]} />
      </group>
      <mesh geometry={geoPoints} material={matHalo} position={[0, 0.03, 0]} />
      <group ref={halos}>
        {cibles.map(([c, p]) => {
          const r = c === GIVRE ? 1.2 : 1;
          return (
            <group key={c} position={[p.x, 0.028, c === GIVRE ? p.z : p.z - RECUL_SAPIN / 2]}>
              <mesh geometry={GEO_HALO} material={matHalo} />
              <mesh
                geometry={GEO.cylindre}
                material={MAT_INVISIBLE}
                position={[0, 0.9, 0]}
                scale={[2.1 * r, 1.8, 2.1 * r]}
                onPointerDown={(ev) => {
                  ev.stopPropagation();
                  onCible(c);
                }}
              />
            </group>
          );
        })}
      </group>
    </group>
  );
}
const GEO_HALO = new RingGeometry(0.98, 1.1, 48).rotateX(-Math.PI / 2);

/* ------------------------------------------------------------------ 3. le bon moment */

const RAYON_CERCLE = 1.75;
const LARGEUR_CERCLE = 0.4;
/** Le cercle se dessine après le sol (−1), avant les ombres et la neige qui tombe (0). */
const ORDRE_CERCLE = -0.5;
const GEO_CERCLE = new RingGeometry(
  RAYON_CERCLE - LARGEUR_CERCLE / 2,
  RAYON_CERCLE + LARGEUR_CERCLE / 2,
  72,
).rotateX(-Math.PI / 2);
const GEO_LISERE = mergeGeometries([
  new RingGeometry(RAYON_CERCLE - LARGEUR_CERCLE / 2 - 0.05, RAYON_CERCLE - LARGEUR_CERCLE / 2, 72),
  new RingGeometry(RAYON_CERCLE + LARGEUR_CERCLE / 2, RAYON_CERCLE + LARGEUR_CERCLE / 2 + 0.05, 72),
]).rotateX(-Math.PI / 2);

function Cercle({
  etat,
  vert,
}: {
  etat: RefObject<EtatMoment>;
  vert: EtatMoment['vert'];
}): JSX.Element {
  const boule = useRef<Mesh>(null);
  const matieres = useMemo(
    () => ({
      fond: plat(TEINTES.anneau, 1),
      vert: plat(TEINTES.vert, 1),
      bord: plat('#e6d3b3', 1),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const m of Object.values(matieres)) m.dispose();
    },
    [matieres],
  );
  const geoVert = useMemo(
    () =>
      new RingGeometry(
        RAYON_CERCLE - LARGEUR_CERCLE / 2,
        RAYON_CERCLE + LARGEUR_CERCLE / 2,
        32,
        1,
        vert.angle - vert.largeur / 2,
        vert.largeur,
      ).rotateX(-Math.PI / 2),
    [vert.angle, vert.largeur],
  );
  useLiberer(geoVert);
  useFrame(() => {
    const a = etat.current.boule;
    boule.current?.position.set(Math.cos(a) * RAYON_CERCLE, 0.24, -Math.sin(a) * RAYON_CERCLE);
    if (boule.current) boule.current.rotation.set(0, a, a * 3);
  });
  // Ordre de dessin imposé : Three.js trie les matières transparentes par le milieu de leur
  // géométrie. Un vert au fond du cercle passait donc avant l'anneau, qui le recouvrait.
  return (
    <group position={[POSITION_GIVRE.x, 0, POSITION_GIVRE.z]}>
      <mesh
        geometry={GEO_CERCLE}
        material={matieres.fond}
        position={[0, 0.03, 0]}
        renderOrder={ORDRE_CERCLE}
      />
      <mesh
        geometry={GEO_LISERE}
        material={matieres.bord}
        position={[0, 0.032, 0]}
        renderOrder={ORDRE_CERCLE + 0.1}
      />
      <mesh
        geometry={geoVert}
        material={matieres.vert}
        position={[0, 0.036, 0]}
        renderOrder={ORDRE_CERCLE + 0.2}
      />
      <mesh
        ref={boule}
        geometry={GEO.boule}
        material={matPelage(PALETTE.neige.neigeOmbre, '#ffffff')}
        scale={0.5}
        castShadow
      />
    </group>
  );
}

/* ------------------------------------------------------------------ la scène */

export interface PropsAventureScene {
  tableau: Tableau;
  /** Avance le jeu (appelé une fois par image). */
  pas: (dt: number) => void;
  niveau: number;
  /** Id du Givre : la graine de sa robe. */
  givre: string;
  grainePistes: number;
  pistes: readonly GenrePiste[];
  marche: RefObject<Marche | null>;
  choisie: number | null;
  approche: RefObject<EtatApproche>;
  /** Change à chaque nouvelle approche. */
  numero: number;
  moment: RefObject<EtatMoment>;
  vert: EtatMoment['vert'];
  /** Fin heureuse : le Givre saute de joie. */
  gagne: boolean;
  onPiste: (k: number) => void;
  onCible: (cible: number) => void;
  mouvementReduit: boolean;
}

export function AventureScene(props: PropsAventureScene): JSX.Element {
  const { tableau, pas, niveau, mouvementReduit: reduit } = props;
  const popcorn = useRef<Group>(null);
  const corpsPopcorn = useRef<Group>(null);
  const givre = useRef<Group>(null);
  const corpsGivre = useRef<Group>(null);
  /** Dernière réaction du Givre (bond de joie ou sursaut) : quand elle a commencé. */
  const joie = useRef({ cle: '', depuis: -10 });

  useFrame(({ clock }, dtBrut) => {
    const dt = Math.min(dtBrut, 0.1);
    pas(dtBrut);
    const t = clock.elapsedTime;
    const p = popcorn.current;
    const c = corpsPopcorn.current;
    if (p && c) {
      let court = false;
      if (tableau === 'pistes') {
        const m = props.marche.current;
        const ou = m ? surPiste(m.piste, m.t) : { x: 0, z: 0 };
        // Le début de la marche : de son point de départ jusqu'à la trace.
        const f = m ? Math.min(1, m.t * 6) : 0;
        const suite = m ? surPiste(m.piste, m.t + 0.02) : { x: 0, z: -1 };
        p.position.set(ou.x * f, 0, ou.z * f);
        tourner(p, Math.atan2(suite.x - ou.x, suite.z - ou.z), dt);
        court = m !== null;
      } else if (tableau === 'approche') {
        const e = props.approche.current;
        p.position.set(e.x, 0, e.z);
        const but =
          e.vers === null
            ? POSITION_GIVRE
            : e.vers === GIVRE
              ? POSITION_GIVRE
              : e.cachettes[e.vers]!;
        tourner(p, Math.atan2(but.x - e.x, but.z - e.z), dt);
        court = e.vers !== null && !e.fin;
      } else {
        // À côté du cercle, face au Givre.
        const k = reduit ? 1 : 1 - Math.exp(-dt * 4);
        p.position.x += (-1.95 - p.position.x) * k;
        p.position.z += (POSITION_GIVRE.z + 2.5 - p.position.z) * k;
        tourner(p, Math.atan2(-p.position.x, POSITION_GIVRE.z - p.position.z), dt);
      }
      c.position.y = court && !reduit ? Math.abs(Math.sin(t * 13)) * 0.12 : 0;
      c.scale.y = court || reduit ? 1 : 1 + Math.sin(t * 2.4) * 0.012;
    }
    const g = givre.current;
    const cg = corpsGivre.current;
    if (g && cg) {
      if (tableau === 'approche') {
        const e = props.approche.current;
        const { angle, alerte } = regardA(e.regards, e.t);
        g.rotation.y = angle;
        // Il se redresse juste avant de tourner la tête : on peut le voir venir.
        cg.scale.y +=
          ((alerte || e.fin === 'repere' ? 1.1 : 1) - cg.scale.y) * Math.min(1, dt * 14);
        cg.position.y = e.fin === 'repere' && !reduit ? Math.abs(Math.sin(t * 12)) * 0.25 : 0;
      } else if (tableau === 'moment') {
        const m = props.moment.current;
        tourner(g, 0, dt);
        const cle = props.gagne ? 'gagne' : `${m.reussites}/${m.erreurs}`;
        if (cle !== joie.current.cle) joie.current = { cle, depuis: t };
        const u = (t - joie.current.depuis) / (props.gagne ? 1.4 : 0.7);
        const content = props.gagne || m.dernier === 'reussi';
        const pose = content && !reduit ? poseJoie(u) : { hauteur: 0, tour: 0 };
        cg.position.y = pose.hauteur;
        cg.rotation.y = pose.tour;
        cg.scale.y = 1;
        // Raté : il secoue la tête.
        cg.rotation.z =
          m.dernier === 'rate' && u < 1 && !reduit ? Math.sin(u * 22) * 0.1 * (1 - u) : 0;
      }
    }
  });

  return (
    <GestionQualite>
      <Camera tableau={tableau} sansMouvement={reduit} />
      <Ciel palette={PALETTE} />
      <RenduMaquette palette={PALETTE} />
      <hemisphereLight args={[PALETTE.lumiere.ciel, PALETTE.lumiere.sol, 1.5]} />
      <Soleil palette={PALETTE} ile={ILE_OMBRES} decalage={CENTRE} />
      <PreSansFin
        ile={ILE}
        teintes={PALETTE.sol.tuiles.neige}
        brume={PALETTE.ambiance.brume}
        trou={false}
      />
      <Foret palette={PALETTE} ile={ILE} monde="neige" decor={false} />
      {tableau === 'pistes' && (
        <Pistes
          pistes={props.pistes}
          graine={props.grainePistes}
          niveau={niveau}
          choisie={props.choisie}
          onPiste={props.onPiste}
          sansMouvement={reduit}
        />
      )}
      {tableau === 'approche' && (
        <Approche
          key={props.numero}
          etat={props.approche}
          onCible={props.onCible}
          sansMouvement={reduit}
        />
      )}
      {tableau === 'moment' && <Cercle etat={props.moment} vert={props.vert} />}
      {/* Tourné vers la forêt dès la première image. */}
      <group ref={popcorn} rotation={[0, Math.PI, 0]}>
        <group ref={corpsPopcorn}>
          <group scale={ECHELLE_COCHON * 0.92}>
            <CochonModele graine="popcorn" type="popcorn" nom="Popcorn" palette={PALETTE} />
          </group>
        </group>
        <OmbreDouce c={PALETTE.lumiere.ombre} s={[1.5, 1.6]} opacite={0.4} />
      </group>
      {tableau !== 'pistes' && (
        <group ref={givre} position={[POSITION_GIVRE.x, 0, POSITION_GIVRE.z]}>
          <group ref={corpsGivre}>
            <group scale={ECHELLE_COCHON}>
              <CochonModele graine={props.givre} type="givre" palette={PALETTE} />
            </group>
          </group>
          <OmbreDouce c={PALETTE.lumiere.ombre} s={[1.6, 1.7]} opacite={0.4} />
        </group>
      )}
      <group position={[CENTRE.x, 0, CENTRE.z]}>
        <Flocons palette={PALETTE} immobile={reduit} />
      </group>
    </GestionQualite>
  );
}

/** Tourne doucement un cochon d'Inde vers un cap, par le plus court chemin. */
function tourner(g: Group, cap: number, dt: number) {
  const ecart = Math.atan2(Math.sin(cap - g.rotation.y), Math.cos(cap - g.rotation.y));
  g.rotation.y += ecart * Math.min(1, dt * 12);
}
