/**
 * De liane en liane (rendu JUNGLE-2) : vue de côté, Chocolat se balance au-dessus de la rivière ;
 * le pointillé montre où elle irait, l'anneau clair est la prise suivante. Au bout, la Liane
 * attend sur une grande feuille. Règles dans logique.ts.
 */
import { memo, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  Vector3,
  type Group,
  type Mesh,
} from 'three';
import { CACHETTES, LIANES } from '@foliii/content';
import { Ciel } from '../../scene/Ciel';
import {
  Cascade,
  FleurGeante,
  Fougere,
  GrandesFeuilles,
  Palmier,
  geoFeuille,
  geoLiane,
  matEau,
} from '../../scene/DecorJungle';
import { Etincelles } from '../../scene/DecorVolcan';
import { Fige } from '../../scene/Fige';
import { Foret } from '../../scene/Foret';
import { PreSansFin } from '../../scene/Horizon';
import { LiquideVivant } from '../../scene/liquide';
import { PALETTES, TEINTES_JUNGLE as T } from '../../scene/palettes';
import { GEO, matLumineux, matPelage } from '../../scene/partage';
import { ileSimple } from '../../scene/plan';
import { Soleil } from '../../scene/Prairie';
import { GestionQualite } from '../../scene/Qualite';
import { RenduMaquette } from '../../scene/RenduMaquette';
import { auNiveau } from '../pas';
import { CameraJeu, CochonJeu, type Cadre } from '../scene';
import {
  angleTenu,
  boutLiane,
  placeChocolat,
  priseSuivante,
  trajectoire,
  type EtatLianes,
} from './logique';

const PALETTE = PALETTES.jungle;
const L = LIANES;
/** Hauteur des points d'attache dans la scène : l'eau des règles (`LIANES.eau`) est au sol. */
const Y0 = 0.15 - L.eau;
const BANDE = { zMin: -3.6, zMax: 60 };
const POINTS = 26;

const GEO_ANNEAU = new RingGeometry(0.82, 1, 44);
const matAnneau = new MeshBasicMaterial({
  color: '#ffd84a',
  transparent: true,
  opacity: 0.95,
  depthWrite: false,
  toneMapped: false,
});
const GEO_BRIN = geoLiane(
  [
    [0, 0, 0],
    [0.05, -L.longueur * 0.35, 0],
    [-0.05, -L.longueur * 0.7, 0],
    [0, -L.longueur - 0.1, 0],
  ],
  0.075,
  20,
);
const GEO_PETITE = geoFeuille(0.42, 0.26, 0.08, [10, 6]);
const GEO_TOIT = geoFeuille(2.1, 1.5, 0.5);

export function LianesScene({
  etat,
  pas,
  sauvage,
  gagne,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatLianes>;
  pas: (dt: number) => void;
  sauvage: string;
  gagne: boolean;
  mouvementReduit: boolean;
}): JSX.Element {
  // Un nouveau parcours remonte toute la scène (la clé est posée par Jungle.tsx).
  const { attaches, feuille } = etat.current;
  const milieu = feuille.x / 2;
  const { ile, ombres } = useMemo(
    () => ({
      ile: ileSimple({ xMin: milieu - 3, xMax: milieu + 3, zMin: -4, zMax: 6 }),
      ombres: ileSimple({ xMin: milieu - 16, xMax: milieu + 16, zMin: -10, zMax: 10 }),
    }),
    [milieu],
  );
  const cadre = useRef<Cadre>({ vise: new Vector3(1.6, Y0 - 2.4, 0), angle: 0.1, l: 8.6, h: 9.4 });
  const chocolat = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const liane = useRef<Group>(null);
  const corpsLiane = useRef<Group>(null);
  const brins = useRef<Group>(null);
  const anneau = useRef<Mesh>(null);
  const points = useRef<InstancedMesh>(null);
  const nenuphar = useRef<Group>(null);
  const angles = useRef(attaches.map((_, k) => (k === 0 ? 0 : -L.amplitude)));
  const paire = useRef(false);
  const chute = useRef({ x: 0, y: 0 });
  const [o] = useMemo(() => [new Object3D()], []);

  useFrame(({ clock }, dtBrut) => {
    pas(dtBrut);
    const dt = Math.min(dtBrut, 0.1);
    const t = clock.elapsedTime;
    const e = etat.current;
    const but = priseSuivante(e);
    const surFeuille = e.liane >= e.attaches.length;
    brins.current?.children.forEach((b, k) => {
      const tenue = k === e.liane && !e.vol && e.plouf <= 0;
      if (tenue) angles.current[k] = angleTenu(e);
      else {
        // Celle d'après attend, penchée ; les autres pendent.
        const voulu = k > e.liane || (k === e.liane && e.plouf > 0) ? -L.amplitude : 0;
        const vent = reduit || k === e.liane + 1 ? 0 : Math.sin(t * 1.3 + k) * 0.05;
        angles.current[k]! += (voulu + vent - angles.current[k]!) * Math.min(1, dt * 3);
      }
      b.rotation.z = angles.current[k]!;
    });
    const g = chocolat.current;
    if (g && corps.current) {
      const p = placeChocolat(e);
      if (e.vol) chute.current = { x: e.vol.x, y: e.vol.y };
      if (e.plouf > 0) {
        // Plouf, puis le nénuphar la lance jusqu'à sa liane.
        const u = 1 - e.plouf / L.plouf;
        const de = chute.current;
        const vers = boutLiane(e.attaches[e.liane]!, -L.amplitude);
        const f = Math.max(0, (u - 0.35) / 0.65);
        g.position.set(
          de.x + (vers.x - de.x) * f,
          Y0 +
            (f > 0 ? L.eau + (vers.y - L.eau) * f + Math.sin(f * Math.PI) * 1.4 : L.eau - 0.5) -
            0.62,
          0,
        );
        corps.current.rotation.x = reduit ? 0 : -f * Math.PI * 2;
        corps.current.rotation.z = 0;
      } else {
        g.position.set(p.x, Y0 + p.y - (surFeuille ? 0 : 0.62), 0);
        corps.current.rotation.x = e.vol && !reduit ? -0.25 : 0;
        corps.current.rotation.z = surFeuille ? 0 : e.vol ? 0 : angleTenu(e) * 0.6;
      }
      const vise = cadre.current.vise;
      const suivi = surFeuille ? e.feuille.x - 0.8 : (e.attaches[e.liane]!.x + but.x) / 2 + 0.2;
      vise.x = suivi;
      vise.y = Y0 - 2.7 + (surFeuille ? e.feuille.y + 3 : e.attaches[e.liane]!.y) * 0.6;
    }
    if (nenuphar.current) {
      nenuphar.current.visible = e.plouf > 0;
      const u = 1 - e.plouf / L.plouf;
      nenuphar.current.position.set(
        chute.current.x,
        0.16 + Math.sin(Math.min(1, u * 2.8) * Math.PI) * -0.12,
        0,
      );
    }
    const a = anneau.current;
    if (a) {
      a.visible = !surFeuille && e.plouf <= 0;
      a.position.set(but.x, Y0 + but.y, 0.5);
      a.scale.setScalar(but.rayon * 0.72 * (reduit ? 1 : 1 + Math.sin(t * 4) * 0.05));
    }
    const m = points.current;
    // Le pointillé, une image sur deux : bien assez fluide.
    paire.current = !paire.current;
    if (m && paire.current) {
      const libre = !e.vol && e.plouf <= 0 && !surFeuille && !gagne;
      const chemin = libre ? trajectoire(e, e.phase) : { points: [], attrape: false };
      const vus = chemin.points.length * auNiveau(L.visee, e.niveau, CACHETTES.niveauMax);
      for (let k = 0; k < POINTS; k++) {
        const q = chemin.points[(k + 1) * 2];
        const s = q && (k + 1) * 2 < vus ? (chemin.attrape ? 0.17 : 0.11) : 0;
        if (q) o.position.set(q.x, Y0 + q.y, 0.45);
        o.scale.setScalar(s);
        o.updateMatrix();
        m.setMatrixAt(k, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    if (corpsLiane.current) {
      const saute = reduit ? 0 : Math.max(0, Math.sin(t * (surFeuille || gagne ? 9 : 3.6)));
      corpsLiane.current.position.y = saute * (surFeuille || gagne ? 0.35 : 0.1);
    }
  });

  return (
    <GestionQualite>
      <CameraJeu cadre={() => cadre.current} sansMouvement={reduit} vitesse={3} />
      <LiquideVivant immobile={reduit} />
      <Ciel palette={PALETTE} />
      <RenduMaquette palette={PALETTE} flou={0} />
      <hemisphereLight args={[PALETTE.lumiere.ciel, PALETTE.lumiere.sol, 1.7]} />
      <Soleil palette={PALETTE} ile={ombres} decalage={{ x: milieu, z: 0 }} />
      <PreSansFin
        ile={ile}
        teintes={PALETTE.sol.tuiles.herbe}
        brume={PALETTE.ambiance.brume}
        trou={false}
      />
      <Foret palette={PALETTE} ile={ile} monde="jungle" decor={false} sauf={BANDE} />
      <Rives milieu={milieu} immobile={reduit} />
      <Voute attaches={attaches} />
      <group ref={brins}>
        {attaches.map((a, k) => (
          <group key={k} position={[a.x, Y0 + a.y, 0]}>
            <mesh geometry={GEO_BRIN} material={matPelage(T.palmes[k % 3]!, T.reflet)} />
            {[0.7, 1.3, 1.9].map((y, i) => (
              <mesh
                key={y}
                geometry={GEO_PETITE}
                material={matPelage(T.palmes[(k + i) % 3]!, T.reflet)}
                position={[0, -y, 0]}
                rotation={[0.5, i % 2 ? Math.PI : 0, 0.3]}
              />
            ))}
            <mesh
              geometry={GEO.bille}
              material={matPelage(T.mousse, T.mousseClaire)}
              position={[0, -L.longueur - 0.08, 0]}
              scale={0.26}
            />
          </group>
        ))}
      </group>
      <mesh ref={anneau} geometry={GEO_ANNEAU} material={matAnneau} renderOrder={5} />
      <instancedMesh
        ref={points}
        args={[GEO.bille, matLumineux('#ffd84a'), POINTS]}
        frustumCulled={false}
      />
      <CochonJeu
        racine={chocolat}
        corps={corps}
        type="chocolat"
        graine="chocolat"
        palette={PALETTE}
        taille={0.8}
        tour={Math.PI / 2 - 0.5}
        ombre={false}
      />
      <group position={[feuille.x + 0.55, Y0 + feuille.y, 0]}>
        <Plateforme />
        <group position={[0.75, 0, 0]}>
          <CochonJeu
            racine={liane}
            corps={corpsLiane}
            type="liane"
            graine={sauvage}
            palette={PALETTE}
            taille={0.8}
            tour={-0.7}
            ombre={false}
          />
        </group>
      </group>
      <group ref={nenuphar} visible={false}>
        <mesh
          geometry={GEO.boule}
          material={matPelage(T.palmes[1], T.reflet)}
          scale={[1.9, 0.18, 1.5]}
        />
      </group>
      <group position={[milieu, 0, 0]}>
        <Etincelles centre={CENTRE} rayon={8} haut={8} couleur={T.pollen} immobile={reduit} />
      </group>
    </GestionQualite>
  );
}
const CENTRE = [0, 0] as const;

/** La grande feuille d'arrivée, sur sa tige dodue. */
function Plateforme(): JSX.Element {
  const tige = matPelage(T.palmes[1], T.reflet);
  return (
    <group>
      <mesh
        geometry={GEO.boule}
        material={matPelage(T.palmes[0], T.reflet)}
        position={[0.2, -0.16, 0]}
        scale={[3.6, 0.32, 2.4]}
      />
      <mesh
        geometry={GEO.boule}
        material={matPelage(T.feuilles[1], T.reflet)}
        position={[0.5, -0.4, -0.7]}
        scale={[3.2, 0.3, 2]}
      />
      <mesh
        geometry={GEO.capsule}
        material={tige}
        position={[0.4, -3.6, -0.2]}
        scale={[0.42, 4, 0.42]}
      />
      <group position={[1.7, 0.05, 0.6]}>
        <FleurGeante couleur={T.roses[0]} taille={0.6} />
      </group>
    </group>
  );
}

/** La grosse branche d'où pendent les lianes, et le toit de feuilles. */
const Voute = memo(function Voute({ attaches }: { attaches: EtatLianes['attaches'] }): JSX.Element {
  const branche = useMemo(() => {
    const der = attaches.at(-1)!;
    return geoLiane(
      [
        [-9, Y0 + 1.4, -0.3],
        [-3.2, Y0 + 0.7, -0.1],
        ...attaches.map((a): [number, number, number] => [a.x, Y0 + a.y + 0.05, 0]),
        [der.x + 3.4, Y0 + der.y + 0.6, -0.1],
        [der.x + 12, Y0 + der.y + 1.6, -0.4],
      ],
      0.17,
      120,
    );
  }, [attaches]);
  const der = attaches.at(-1)!.x;
  const feuilles = Math.ceil((der + 18) / 1.5);
  return (
    <Fige>
      <group>
        <mesh geometry={branche} material={matPelage(T.feuilles[1], T.reflet)} />
        {Array.from({ length: feuilles }, (_, k) => (
          <mesh
            key={k}
            geometry={GEO_TOIT}
            material={matPelage(T.feuilles[k % T.feuilles.length]!, T.reflet)}
            position={[-9 + k * 1.5, Y0 + 1.7 + Math.sin(k * 2.7) * 0.35, -0.8 + (k % 3) * 0.5]}
            rotation={[0.9, 0, -1.1 - Math.sin(k * 1.9) * 0.6]}
          />
        ))}
      </group>
    </Fige>
  );
});

/** La rivière turquoise et ses rives fleuries. */
const Rives = memo(function Rives({
  milieu,
  immobile,
}: {
  milieu: number;
  immobile: boolean;
}): JSX.Element {
  const boudins = Array.from({ length: 44 }, (_, k) => ({
    x: (k - 22) * 1.3,
    s: Math.sin(k * 7.3),
  }));
  return (
    <group position={[milieu, 0, 0]}>
      <mesh geometry={GEO.plan} material={matEau()} position={[0, 0.06, 13]} scale={[90, 1, 29]} />
      <group position={[-5, 0, -4]}>
        <Cascade palette={PALETTE} taille={2.2} immobile={immobile} />
      </group>
      <group position={[7, 0, -4.2]}>
        <Cascade palette={PALETTE} taille={1.6} immobile={immobile} />
      </group>
      <Fige>
        <group>
          {boudins.map(({ x, s }, k) => (
            <mesh
              key={k}
              geometry={GEO.boule}
              material={matPelage(k % 2 ? T.mousse : T.feuilles[1], T.mousseClaire)}
              position={[x, 0, -1.6 + s * 0.12]}
              scale={[1.7, 0.6 + s * 0.08, 0.9]}
            />
          ))}
          {Array.from({ length: 13 }, (_, k) => {
            const x = (k - 6) * 2.5 + Math.sin(k * 3.1) * 0.6;
            const z = -2.5 - (k % 3) * 0.5;
            // Rien devant les cascades.
            if (Math.abs(x + 5) < 2.4 || Math.abs(x - 7) < 1.8) return null;
            return (
              <group key={k} position={[x, 0, z]} rotation={[0, k, 0]}>
                {k % 4 === 0 ? (
                  <Palmier palette={PALETTE} taille={1.5 + (k % 3) * 0.2} variante={k} />
                ) : k % 4 === 1 ? (
                  <Fougere taille={1.5} variante={k} />
                ) : k % 4 === 2 ? (
                  <GrandesFeuilles taille={1.4} variante={k} />
                ) : (
                  <group position={[0, 0.7, 0]} rotation={[0.9, -k, 0]}>
                    <FleurGeante couleur={k % 8 === 3 ? T.roses[0] : T.jaune} taille={0.9} />
                  </group>
                )}
              </group>
            );
          })}
        </group>
      </Fige>
    </group>
  );
});
