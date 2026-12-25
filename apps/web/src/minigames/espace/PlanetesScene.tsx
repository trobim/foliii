/**
 * De planète en planète (rendu ESPACE-1) : Popcorn sur sa fourche de bois, la lune de la Comète tout
 * en haut, les planètes entre les deux. On tire n'importe où vers le bas : le pointillé montre le
 * début du vol. Règles dans logique.ts.
 */
import { useEffect, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { InstancedMesh, Object3D, Vector3, type Group } from 'three';
import { PLANETES as P } from '@foliii/content';
import { Casque, Flotte, Lune, Planete, Trainee } from '../../scene/DecorEspace';
import { TEINTES_ESPACE as T } from '../../scene/palettes';
import { GEO, MAT_INVISIBLE, matLumineux, matPelage } from '../../scene/partage';
import { GestionQualite } from '../../scene/Qualite';
import { CameraJeu, CochonJeu, type Cadre } from '../scene';
import { DecorSol, Flottants, FondEspace, PALETTE, type ElementSol } from './Fond';
import {
  DEPART,
  partVisee,
  tirDepuis,
  trajetPlanetes,
  type EtatPlanetes,
  type Tir,
} from './logique';

/** Hauteur du départ au-dessus du sol. */
const Y0 = 3.5;
const POINTS = 46;
/** Le cochon d'Inde est posé sur ses pattes ; ici, on le tient par son milieu. */
const MILIEU = 0.42;
const TAILLE = 0.85;
const DETENDU: Tir = { angle: 0, force: 0 };
/** Les deux bouts de la fourche. */
const FOURCHE = [
  [-0.62, 0.02],
  [0.62, 0.02],
] as const;

const SOL: readonly ElementSol[] = [
  ['arbre', -3.1, -0.6, 1],
  ['arbre', 3.2, -1, 1.1],
  ['etoile', -2.3, 0.9, 0.8],
  ['cristal', 2.3, 0.9, 1],
  ['astre', 3.2, 1.2, 0.45],
  ['cristal', -3.3, 1.5, 0.9],
  ['cratere', -1.6, -2.4, 1.3],
  ['cratere', 1.9, -3.2, 1.5],
  ['arbre', -4.4, -4, 1.2],
  ['arbre', 4.6, -4.5, 1.2],
  ['etoile', 5.6, -1.6, 1],
  ['arbre', 7.2, -2.6, 1.3],
  ['cristal', -5.4, -0.8, 1.3],
  ['arbre', -7, -2.2, 1.3],
  ['cratere', -6.2, 1.2, 1.2],
  ['cratere', 6.4, 1, 1.1],
  ['etoile', -8.8, 0, 1.1],
  ['etoile', 9.2, -0.4, 1.1],
];
const CIEL = [
  [-4.6, 12.6, -8, 0.6, 1],
  [4.9, 10, -9, 0.6, 2],
  [-5.2, 7.4, -9, 0.32, -1],
  [3.4, 14.2, -9, 0.34, -1],
  [-8.4, 9.6, -7, 0.9, 4],
  [8.8, 13, -8, 0.9, 0],
] as const;

export function PlanetesScene({
  etat,
  pas,
  sauvage,
  onViser,
  onLancer,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatPlanetes>;
  pas: (dt: number) => void;
  sauvage: string;
  onViser: (tir: Tir) => void;
  onLancer: () => void;
  mouvementReduit: boolean;
}): JSX.Element {
  // Un nouveau ciel remonte toute la scène (la clé est posée par Espace.tsx).
  const { planetes, lune, graine, ciel } = etat.current;
  const cadre = useRef<Cadre>({
    vise: new Vector3(0, Y0 + 5.7, 0),
    angle: -0.045,
    l: 7.4,
    h: 17.2,
  });
  const popcorn = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const comete = useRef<Group>(null);
  const corpsComete = useRef<Group>(null);
  const elastiques = useRef<Group>(null);
  const trace = useRef<Group>(null);
  const points = useRef<InstancedMesh>(null);
  /** Le doigt qui tire (un second doigt ou la paume ne comptent pas) et d'où il est parti. */
  const prise = useRef<{ id: number; x: number; y: number } | null>(null);
  const vu = useRef<{ tir: Tir | null; rates: number }>({ tir: null, rates: -1 });
  const o = useMemo(() => new Object3D(), []);

  const suite = useRef({ onLancer, onViser });
  useEffect(() => {
    suite.current = { onLancer, onViser };
  }, [onLancer, onViser]);
  useEffect(() => {
    // Le doigt peut se lever hors de la scène.
    const fin = (ev: PointerEvent) => {
      if (prise.current?.id !== ev.pointerId) return;
      prise.current = null;
      suite.current.onLancer();
    };
    // Geste coupé (notification, autre fenêtre) : l'élastique se détend, rien ne part.
    const annule = (ev: Event) => {
      if (!prise.current || (ev instanceof PointerEvent && ev.pointerId !== prise.current.id))
        return;
      prise.current = null;
      suite.current.onViser(DETENDU);
    };
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', annule);
    window.addEventListener('blur', annule);
    return () => {
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', annule);
      window.removeEventListener('blur', annule);
    };
  }, []);

  useFrame(({ clock }, dt) => {
    pas(dt);
    const e = etat.current;
    const t = clock.elapsedTime;
    const g = popcorn.current;
    const c = corps.current;
    const { angle, force } = e.tir;
    // Assis au creux de l'élastique ; tiré, il recule à l'opposé du tir.
    const recul = force * 1.05;
    let [x, y] = [DEPART.x - Math.sin(angle) * recul, DEPART.y - Math.cos(angle) * recul];
    let [roulis, echelle, tour] = [e.vol ? 0 : -angle * force * 0.6, 1, 0];
    if (e.vol) {
      x = e.vol.x;
      y = e.vol.y;
      roulis = -Math.atan2(e.vol.vx, e.vol.vy);
      tour = reduit ? 0 : e.vol.t * 5;
    } else if (e.pause > 0 && e.chute) {
      // Raté : un rebond, puis la fusée-taxi le ramène en tournoyant.
      const u = 1 - e.pause / P.rate;
      const f = u * u * (3 - 2 * u);
      x = e.chute.x * (1 - f);
      y = e.chute.y * (1 - f) + Math.sin(u * Math.PI) * 0.8;
      echelle = 1 - Math.sin(u * Math.PI) * 0.35;
      roulis = reduit ? 0 : u * Math.PI * 4;
    } else if (e.pause > 0) {
      // Arrivé : il se pose sur la lune, à côté de la Comète.
      const saut = reduit ? 0 : Math.abs(Math.sin(t * 8)) * 0.35;
      x = lune.x - 0.52;
      y = lune.y + P.rayonLune + MILIEU + saut;
    }
    g?.position.set(x, Y0 + y - MILIEU, 0);
    if (c) {
      c.rotation.set(0, tour, roulis, 'ZYX');
      c.scale.setScalar(echelle);
    }
    trace.current?.position.set(x, Y0 + y, 0);
    if (trace.current) trace.current.visible = e.vol !== null;

    // Les deux élastiques, de la fourche à Popcorn (relâchés pendant le vol).
    const tendu = !e.vol && e.pause <= 0;
    elastiques.current?.children.forEach((m, k) => {
      const [fx, fy] = FOURCHE[k]!;
      const [bx, by] = tendu ? [x + (k ? 0.24 : -0.24), y - 0.06] : [k ? 0.1 : -0.1, -0.16];
      const l = Math.hypot(bx - fx, by - fy);
      m.position.set((fx + bx) / 2, Y0 + (fy + by) / 2, 0.45);
      m.rotation.z = Math.atan2(by - fy, bx - fx) - Math.PI / 2;
      m.scale.set(0.1, l / 2, 0.1);
    });

    // Le pointillé, refait seulement quand le tir change.
    const m = points.current;
    const tir = tendu && force > P.forceMin ? e.tir : null;
    if (m && (vu.current.tir !== tir || vu.current.rates !== e.rates)) {
      vu.current = { tir, rates: e.rates };
      const chemin = tir ? trajetPlanetes(e, tir).points : [];
      const n = Math.ceil(chemin.length * partVisee(e));
      for (let k = 0; k < POINTS; k++) {
        const q = chemin[k * 3 + 4];
        const s = q && k * 3 + 4 < n ? 0.27 - 0.13 * ((k * 3) / n) : 0;
        if (q) o.position.set(q.x, Y0 + q.y, 0.3);
        o.scale.setScalar(s);
        o.updateMatrix();
        m.setMatrixAt(k, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }

    // La Comète trépigne ; quand on arrive, elle saute de joie.
    if (corpsComete.current) {
      const joie = e.dernier === 'arrivee' && e.pause > 0;
      corpsComete.current.position.y = reduit
        ? 0
        : Math.max(0, Math.sin(t * (joie ? 9 : 3))) * (joie ? 0.5 : 0.08);
    }
  });

  const point = (ev: ThreeEvent<PointerEvent>) => ({ x: ev.point.x, y: ev.point.y });
  const bois = matPelage(T.tronc, T.caillouClair);
  return (
    <GestionQualite>
      <CameraJeu cadre={() => cadre.current} sansMouvement={reduit} />
      <FondEspace immobile={reduit} />
      <DecorSol elements={SOL} />
      <Flottants liste={CIEL} immobile={reduit} />
      <mesh
        name="ciel-a-tirer"
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        position={[0, Y0 + 4, 0]}
        scale={[80, 60, 0.01]}
        onPointerDown={(ev) => {
          if (prise.current) return;
          prise.current = { id: ev.pointerId, ...point(ev) };
          onViser(DETENDU);
        }}
        onPointerMove={(ev) => {
          if (prise.current?.id !== ev.pointerId) return;
          const p = point(ev);
          onViser(tirDepuis(p.x - prise.current.x, p.y - prise.current.y));
        }}
      />
      {/* La petite Terre du départ, et la fourche. */}
      <group position={[0, Y0 - 1.95, -0.1]}>
        <group rotation={[0.1, 0.3, 0]}>
          <Lune taille={0.95} couleur={T.terre} ombre={T.terreFoncee} />
        </group>
        <mesh
          geometry={GEO.capsule}
          material={bois}
          position={[0, 1.1, 0]}
          scale={[0.3, 0.4, 0.3]}
        />
        {[-1, 1].map((s) => (
          <mesh
            key={s}
            geometry={GEO.capsule}
            material={bois}
            position={[s * 0.36, 1.58, 0]}
            rotation={[0, 0, -s * 0.75]}
            scale={[0.2, 0.44, 0.2]}
          />
        ))}
        {[-1, 1].map((s) => (
          <mesh
            key={`b${s}`}
            geometry={GEO.boule}
            material={matPelage(T.fuseeBout, '#ffe0e6')}
            position={[s * 0.62, 1.93, 0.02]}
            scale={0.28}
          />
        ))}
      </group>
      <group ref={elastiques}>
        {FOURCHE.map((_, k) => (
          <mesh key={k} geometry={GEO.capsule} material={matPelage(T.cape, '#ffb0a8')} />
        ))}
      </group>
      {planetes.map((p, k) => (
        <Flotte key={k} p={[p.x, Y0 + p.y, 0]} ampleur={0} phase={k * 2} immobile={reduit}>
          <Planete
            variante={Math.abs(graine + ciel * 3 + k * 2) % T.planetes.length}
            taille={p.r}
            anneau={k === 0}
          />
        </Flotte>
      ))}
      <group position={[lune.x, Y0 + lune.y, 0]}>
        <Lune taille={P.rayonLune} />
        <group position={[0.16, P.rayonLune - 0.08, 0]}>
          <CochonJeu
            racine={comete}
            corps={corpsComete}
            type="comete"
            graine={sauvage}
            palette={PALETTE}
            taille={0.78}
            tour={0.9}
            ombre={false}
          />
        </group>
      </group>
      <instancedMesh
        ref={points}
        args={[GEO.bille, matLumineux(T.orClair), POINTS]}
        frustumCulled={false}
      />
      <CochonJeu
        racine={popcorn}
        corps={corps}
        type="popcorn"
        graine="popcorn"
        palette={PALETTE}
        taille={TAILLE}
        tour={-0.35}
        ombre={false}
      >
        <Casque />
      </CochonJeu>
      <group ref={trace} visible={false}>
        <Trainee
          sens={SOUS}
          largeur={0.5}
          nombre={24}
          taille={0.16}
          vitesse={3}
          immobile={reduit}
        />
      </group>
    </GestionQualite>
  );
}
const SOUS = [0, -0.9, -0.2] as const;
