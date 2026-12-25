/**
 * La rivière de lave (rendu VOLCAN-1) : Popcorn saute de pierre en pierre vers la Braise, sur
 * l'autre rive. Règles dans logique.ts ; ici on montre et on touche.
 */
import { useMemo, useRef, useState, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshBasicMaterial, RingGeometry, Vector3, type Group, type Mesh } from 'three';
import { PIERRES_CHAUDES } from '@foliii/content';
import { Ciel } from '../../scene/Ciel';
import { Etincelles, PetitVolcan, RocherBasalte, matLave } from '../../scene/DecorVolcan';
import { LiquideVivant, LueurSol } from '../../scene/liquide';
import { Fige } from '../../scene/Fige';
import { Foret } from '../../scene/Foret';
import { PreSansFin } from '../../scene/Horizon';
import { PALETTES, TEINTES_VOLCAN as T } from '../../scene/palettes';
import { GEO, MAT_INVISIBLE, matLumineux, matPelage } from '../../scene/partage';
import { ileSimple } from '../../scene/plan';
import { Soleil } from '../../scene/Prairie';
import { GestionQualite } from '../../scene/Qualite';
import { RenduMaquette } from '../../scene/RenduMaquette';
import { CameraJeu, CochonJeu, tourner, type Cadre } from '../scene';
import {
  etatPlongeuse,
  placePierre,
  sautsPossibles,
  tient,
  type EtatPierres,
  type Pierre,
} from './logique';

const PALETTE = PALETTES.volcan;
const P = PIERRES_CHAUDES;
/** Hauteur du dessus d'une pierre. */
const DESSUS = 0.34;
const GEO_HALO = new RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
const matHalo = new MeshBasicMaterial({
  color: '#fff3c4',
  transparent: true,
  opacity: 0.95,
  depthWrite: false,
  toneMapped: false,
});

export function PierresScene({
  etat,
  pas,
  sauvage,
  onSauter,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatPierres>;
  pas: (dt: number) => void;
  /** Id de la Braise : la graine de sa robe. */
  sauvage: string;
  onSauter: (col: number) => void;
  mouvementReduit: boolean;
}): JSX.Element {
  const total = etat.current.rangees.length;
  const zFin = -(total + 0.5) * P.ecartZ;
  const zDebut = -0.5 * P.ecartZ;
  const milieu = (zDebut + zFin) / 2;
  const { ile, ombres, bande } = useMemo(
    () => ({
      ile: ileSimple({ xMin: -2.5, xMax: 2.5, zMin: milieu - 2.5, zMax: milieu + 2.5 }),
      ombres: ileSimple({ xMin: -8, xMax: 8, zMin: milieu - 8, zMax: milieu + 8 }),
      // Pas d'arbre dans la rivière, ni entre elle et la caméra.
      bande: { zMin: zFin - 1.6, zMax: zDebut + 9 },
    }),
    [milieu, zDebut, zFin],
  );
  const cadre = useRef<Cadre>({ vise: new Vector3(0, 0, -2.4), angle: 0.78, l: 6.8, h: 8.6 });
  const popcorn = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const braise = useRef<Group>(null);
  const corpsBraise = useRef<Group>(null);
  /** Rangée et colonne de Popcorn, ou « v » pendant un saut : quand les choix changent. */
  const [cibles, setCibles] = useState<{ rang: number; col: number }[]>(() =>
    sautsPossibles(etat.current),
  );
  const cle = useRef(cibles.map((c) => `${c.rang}/${c.col}`).join());

  useFrame(({ clock }, dtBrut) => {
    pas(dtBrut);
    const dt = Math.min(dtBrut, 0.1);
    const e = etat.current;
    const t = clock.elapsedTime;
    const choix = sautsPossibles(e);
    const c2 = choix.map((c) => `${c.rang}/${c.col}`).join();
    if (c2 !== cle.current) {
      cle.current = c2;
      setCibles(choix);
    }
    const p = popcorn.current;
    const c = corps.current;
    if (p && c) {
      const ici = placePierre(e.rang, e.col, total);
      const sol = e.rang < 0 || e.rang >= total ? 0 : DESSUS;
      if (e.vers) {
        const but = placePierre(e.vers.rang, e.vers.col, total);
        const u = Math.min(1, e.saut);
        const solBut = e.vers.rang >= total ? 0 : DESSUS;
        p.position.set(ici.x + (but.x - ici.x) * u, 0, ici.z + (but.z - ici.z) * u);
        c.position.y = sol + (solBut - sol) * u + Math.sin(u * Math.PI) * 0.85;
        c.scale.y = 1 + Math.sin(u * Math.PI) * 0.08;
        tourner(p, Math.atan2(but.x - ici.x, but.z - ici.z), dt);
      } else if (e.plouf > 0) {
        // Plouf : la lave est une mousse, il rebondit très haut jusqu'à la rive.
        const u = 1 - e.plouf / P.plouf;
        const rive = placePierre(-1, 1, total);
        const f = Math.max(0, (u - 0.25) / 0.75);
        p.position.set(ici.x + (rive.x - ici.x) * f, 0, ici.z + (rive.z - ici.z) * f);
        c.position.y = u < 0.25 ? -u * 2 : Math.sin(f * Math.PI) * 2.6 - 0.5 * (1 - f);
        c.scale.y = u < 0.25 ? 0.8 : 1;
        if (!reduit) c.rotation.x = f * Math.PI * 2;
      } else {
        const pierre = e.rangees[e.rang]?.[e.col];
        p.position.set(ici.x, 0, ici.z);
        c.position.y = sol - (pierre ? enfoncement(pierre, e) : 0);
        c.scale.y = reduit ? 1 : 1 + Math.sin(t * 3) * 0.015;
        c.rotation.x = 0;
        tourner(p, Math.PI, dt);
      }
      cadre.current.vise.set(p.position.x * 0.25, 0, Math.max(p.position.z - 1.7, zFin + 1.2));
    }
    const b = corpsBraise.current;
    if (b && braise.current) {
      const saute = reduit ? 0 : Math.max(0, Math.sin(t * 4.2));
      b.position.y = saute * 0.22;
      if (e.fin) b.rotation.y = 0;
    }
  });

  return (
    <GestionQualite>
      <CameraJeu cadre={() => cadre.current} sansMouvement={reduit} />
      <LiquideVivant immobile={reduit} />
      <Ciel palette={PALETTE} />
      <RenduMaquette palette={PALETTE} />
      <hemisphereLight args={[PALETTE.lumiere.ciel, PALETTE.lumiere.sol, 1.5]} />
      <Soleil palette={PALETTE} ile={ombres} decalage={{ x: 0, z: milieu }} />
      <PreSansFin
        ile={ile}
        teintes={PALETTE.sol.tuiles.roche}
        brume={PALETTE.ambiance.brume}
        trou={false}
        joint={T.joint}
      />
      <Foret palette={PALETTE} ile={ile} monde="volcan" decor={false} sauf={bande} />
      <Riviere zDebut={zDebut} zFin={zFin} />
      {[
        [-5.2, zFin - 4.5, 1.7, 0.5],
        [5.4, zFin - 5.5, 2, -0.4],
      ].map(([x, z, s, a], k) => (
        <group key={k} position={[x!, 0, z!]} rotation={[0, a!, 0]}>
          <PetitVolcan palette={PALETTE} taille={s!} immobile={reduit} />
        </group>
      ))}
      {etat.current.rangees.map((r, rang) =>
        r.map(
          (pierre, col) =>
            pierre && (
              <PierreChaude
                key={`${rang}-${col}`}
                etat={etat}
                pierre={pierre}
                rang={rang}
                col={col}
                total={total}
              />
            ),
        ),
      )}
      {cibles.map(({ rang, col }) => {
        const q = placePierre(rang, col, total);
        const rive = rang >= total;
        return (
          <group key={`${rang}/${col}`} position={[q.x, 0, q.z]}>
            <Halo y={rive ? 0.04 : DESSUS + 0.08} sansMouvement={reduit} />
            <mesh
              geometry={GEO.cylindre}
              material={MAT_INVISIBLE}
              position={[0, 0.4, rive ? -0.4 : 0]}
              scale={rive ? [9, 1, 2.6] : [1.95, 1, 1.6]}
              onPointerDown={(ev) => {
                ev.stopPropagation();
                onSauter(col);
              }}
            />
          </group>
        );
      })}
      <CochonJeu
        racine={popcorn}
        corps={corps}
        type="popcorn"
        graine="popcorn"
        palette={PALETTE}
        taille={0.86}
        tour={Math.PI}
        ombre={false}
      />
      <group position={[0, 0, zFin - 1.7]}>
        <CochonJeu
          racine={braise}
          corps={corpsBraise}
          type="braise"
          graine={sauvage}
          palette={PALETTE}
          taille={0.95}
        />
        <LueurSol couleur={T.lave} taille={2.8} opacite={0.6} />
      </group>
      <group position={[0, 0, milieu]}>
        <Etincelles immobile={reduit} />
      </group>
    </GestionQualite>
  );
}

/** De combien une pierre s'enfonce : doucement sous le poids, ou avec son cycle. */
function enfoncement(p: Pierre, e: EtatPierres): number {
  if (p.genre === 'plongeuse') return 0;
  const reste = tient(p, e.niveau) - e.pose;
  return reste < 0.8 ? (0.8 - reste) * 0.32 : 0;
}

function Halo({ y, sansMouvement }: { y: number; sansMouvement: boolean }): JSX.Element {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const s = sansMouvement ? 0.82 : 0.82 + Math.sin(clock.elapsedTime * 4) * 0.04;
    ref.current?.scale.set(s, 1, s);
  });
  return <mesh ref={ref} geometry={GEO_HALO} material={matHalo} position={[0, y, 0]} />;
}

/** La lave d'un bord à l'autre de l'écran, entre deux bourrelets de feutre. */
function Riviere({ zDebut, zFin }: { zDebut: number; zFin: number }): JSX.Element {
  const L = 90;
  const boudins = useMemo(
    () => Array.from({ length: 34 }, (_, k) => ({ x: (k - 16.5) * 1.25, s: Math.sin(k * 7.3) })),
    [],
  );
  return (
    <group>
      <mesh
        geometry={GEO.plan}
        material={matLave()}
        position={[0, 0.03, (zDebut + zFin) / 2]}
        scale={[L, 1, zDebut - zFin]}
      />
      <Fige>
        <group>
          {[zDebut + 0.12, zFin - 0.12].map((z) =>
            boudins.map(({ x, s }, k) => (
              <mesh
                key={`${z}${k}`}
                geometry={GEO.boule}
                material={matPelage(k % 2 ? '#7d5a72' : '#66505f', '#a98a9d')}
                position={[x, 0, z + s * 0.08]}
                scale={[1.6, 0.42 + s * 0.05, 0.62]}
                receiveShadow
              />
            )),
          )}
          {[
            [-3.4, 1.4, 1],
            [3.7, 0.8, 0.8],
          ].map(([x = 0, z, s]) => (
            <group key={x} position={[x!, 0, z!]}>
              <RocherBasalte palette={PALETTE} taille={s!} />
            </group>
          ))}
        </group>
      </Fige>
    </group>
  );
}

/** Une pierre : grise à l'anneau crème, orange qui luit, ou plongeuse avec ses bulles. */
function PierreChaude({
  etat,
  pierre,
  rang,
  col,
  total,
}: {
  etat: RefObject<EtatPierres>;
  pierre: Pierre;
  rang: number;
  col: number;
  total: number;
}): JSX.Element {
  const { x, z } = placePierre(rang, col, total);
  const corps = useRef<Group>(null);
  const bulles = useRef<Group>(null);
  const y = useRef(0);
  const { genre } = pierre;
  useFrame(({ clock }, dt) => {
    const e = etat.current;
    const g = corps.current;
    if (!g) return;
    const dessus = e.rang === rang && e.col === col && !e.vers && e.plouf <= 0;
    const phase = etatPlongeuse(pierre, e.t, e.niveau);
    // Une pierre qui vient de couler remonte doucement une fois Popcorn parti.
    const coulee = e.plouf > 0 && e.rang === rang && e.col === col && genre !== 'plongeuse';
    const but = coulee || phase === 'sous' ? -0.62 : dessus ? -enfoncement(pierre, e) : 0;
    y.current += (but - y.current) * Math.min(1, dt * (dessus ? 20 : 9));
    const tremble = phase === 'bulles' ? Math.sin(clock.elapsedTime * 34) * 0.025 : 0;
    g.position.set(tremble, y.current, 0);
    if (bulles.current) {
      bulles.current.visible = phase !== 'dehors';
      bulles.current.children.forEach((b, k) => {
        const u = (clock.elapsedTime * 1.6 + k * 0.23) % 1;
        b.scale.setScalar(0.05 + Math.sin(u * Math.PI) * (0.14 + (k % 3) * 0.05));
      });
    }
  });
  // Plus foncée que la lave, pour s'en détacher.
  const orange = genre === 'orange';
  return (
    <group position={[x, 0, z]}>
      {orange && <LueurSol p={[0, 0.03, 0]} taille={2.2} opacite={0.7} couleur={T.laveClaire} />}
      <group ref={corps}>
        <mesh
          geometry={GEO.boule}
          material={orange ? matPelage('#a83a1e', '#e8703a') : matPelage(T.pierre, T.pierreClaire)}
          position={[0, 0.05, 0]}
          scale={[1.5, 0.62, 1.24]}
          receiveShadow
        />
        <mesh
          geometry={GEO.tore}
          material={matPelage(
            orange ? '#ffb45c' : genre === 'grise' ? T.anneau : T.basalteClair,
            '#ffffff',
          )}
          position={[0, 0.31, 0]}
          scale={[0.82, 0.7, 0.68]}
        />
      </group>
      {genre === 'plongeuse' && (
        <group ref={bulles} visible={false}>
          {[0, 1, 2, 3, 4, 5, 6].map((k) => (
            <mesh
              key={k}
              geometry={GEO.bille}
              material={matLumineux(T.mousse)}
              position={[Math.cos(k * 0.9) * 0.82, 0.1, Math.sin(k * 0.9) * 0.66]}
            />
          ))}
        </group>
      )}
    </group>
  );
}
