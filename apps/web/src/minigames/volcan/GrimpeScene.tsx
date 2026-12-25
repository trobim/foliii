/**
 * La grimpe de Mimou (rendu VOLCAN-3) : la cheminée du volcan vue de face, le ciel tout en haut,
 * la mousse de lave en bas. Popcorn saute de corniche en corniche, Mimou grimpe à côté de lui.
 * Règles dans logique.ts.
 */
import { memo, useMemo, useRef, useState, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BackSide,
  CanvasTexture,
  CylinderGeometry,
  MeshStandardMaterial,
  RepeatWrapping,
  RingGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type Group,
  type Mesh,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GRIMPE } from '@foliii/content';
import { Ciel } from '../../scene/Ciel';
import { matLave } from '../../scene/DecorVolcan';
import { LiquideVivant, matLueur } from '../../scene/liquide';
import { Fige } from '../../scene/Fige';
import { PALETTES, TEINTES_VOLCAN as T } from '../../scene/palettes';
import { GEO, MAT_INVISIBLE, matLumineux, matPelage } from '../../scene/partage';
import { GestionQualite } from '../../scene/Qualite';
import { RenduMaquette } from '../../scene/RenduMaquette';
import { CameraJeu, CochonJeu, tourner, type Cadre } from '../scene';
import { prises, vapeurSouffle, type Corniche, type EtatGrimpe } from './logique';

const PALETTE = PALETTES.volcan;
const G = GRIMPE;
/** Rayon de la cheminée ; Mimou a sa colonne à elle, tout à droite. */
const RAYON = 4.7;
const COLONNE_MIMOU = 3;
const HAUT = G.etages * G.ecartY + 0.6;
const BAS = -9;
/** Décalage : les trois colonnes du joueur et celle de Mimou sont centrées. */
const X0 = -((G.colonnes - 1) * G.ecartX) / 2 - 0.75;

const placeX = (col: number) => X0 + col * G.ecartX;
/** Profondeur du mur à cette place : il est rond. */
const murZ = (x: number) => -Math.sqrt(RAYON * RAYON - x * x);
const place = (etage: number, col: number) => {
  const x = placeX(col);
  return { x, y: etage * G.ecartY, z: murZ(x) + 0.75 };
};
/** Mimou saute d'étage en étage : pose, puis bond (le même rythme que son avancée). */
const hauteurMimou = (m: number) => {
  const k = Math.floor(m);
  const u = Math.max(0, (m - k - 0.45) / 0.55);
  return { y: (k + u) * G.ecartY + Math.sin(u * Math.PI) * 0.35, saute: u > 0 };
};

const GEO_CHEMINEE = new CylinderGeometry(RAYON, RAYON, HAUT - BAS, 56, 1, true);
const GEO_CERCLE = new TorusGeometry(RAYON - 0.02, 0.035, 8, 72).rotateX(Math.PI / 2);
const GEO_BORD = new TorusGeometry(RAYON + 0.1, 0.42, 14, 56).rotateX(Math.PI / 2);
const GEO_LAVE = new CylinderGeometry(RAYON - 0.05, RAYON - 0.05, 14, 40);
const GEO_HALO = new RingGeometry(0.6, 0.72, 40);

let mur: MeshStandardMaterial | null = null;
/** Le mur : damier prune et chocolat, comme le sol du Mont Braise. */
function matMur(): MeshStandardMaterial {
  if (mur) return mur;
  const toile = document.createElement('canvas');
  toile.width = toile.height = 128;
  const ctx = toile.getContext('2d');
  const [a, b] = PALETTE.sol.tuiles.roche;
  if (ctx) {
    ctx.fillStyle = a!;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = b!;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(9, (HAUT - BAS) / 3.2);
  mur = new MeshStandardMaterial({ map: t, side: BackSide, roughness: 1 });
  return mur;
}

export function GrimpeScene({
  etat,
  pas,
  onGrimper,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatGrimpe>;
  pas: (dt: number) => void;
  onGrimper: (col: number) => void;
  mouvementReduit: boolean;
}): JSX.Element {
  const popcorn = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const mimou = useRef<Group>(null);
  const corpsMimou = useRef<Group>(null);
  const lave = useRef<Group>(null);
  const cadre = useRef<Cadre>({ vise: new Vector3(0, 1.6, -2.5), angle: -0.12, l: 7.2, h: 9 });
  const [cibles, setCibles] = useState(() => prises(etat.current));
  const cle = useRef('');

  useFrame(({ clock }, dtBrut) => {
    pas(dtBrut);
    const dt = Math.min(dtBrut, 0.1);
    const t = clock.elapsedTime;
    const e = etat.current;
    const choix = prises(e);
    const c2 = choix.map((c) => `${c.etage}/${c.col}`).join();
    if (c2 !== cle.current) {
      cle.current = c2;
      setCibles(choix);
    }
    const p = popcorn.current;
    const c = corps.current;
    if (p && c) {
      const ici = place(e.etage, e.col);
      if (e.vers) {
        const but = place(e.vers.etage, e.vers.col);
        const u = Math.min(1, e.saut);
        p.position.set(
          ici.x + (but.x - ici.x) * u,
          ici.y + (but.y - ici.y) * u + Math.sin(u * Math.PI) * 0.5,
          ici.z + (but.z - ici.z) * u,
        );
        tourner(p, but.x > ici.x + 0.1 ? 0.8 : but.x < ici.x - 0.1 ? -0.8 : 0.2, dt);
      } else {
        // Un courant d'air ou une corniche qui s'effrite : il glisse jusqu'à sa nouvelle place.
        const k = 1 - Math.exp(-dt * 12);
        p.position.x += (ici.x - p.position.x) * k;
        p.position.y += (ici.y - p.position.y) * k;
        p.position.z += (ici.z - p.position.z) * k;
        tourner(p, 0.25, dt);
      }
      c.rotation.z = e.etourdi > 0 && !reduit ? Math.sin(t * 24) * 0.14 : 0;
      c.position.y = reduit || e.vers ? 0 : Math.abs(Math.sin(t * 3)) * 0.03;
      cadre.current.vise.y = p.position.y + 1.5;
    }
    const m = mimou.current;
    if (m) {
      const { y, saute } = hauteurMimou(Math.min(e.mimou, e.etages.length));
      const q = place(0, COLONNE_MIMOU);
      m.position.set(q.x, y, q.z);
      if (corpsMimou.current) corpsMimou.current.rotation.x = saute ? -0.25 : 0;
    }
    if (lave.current) {
      const y = e.mousse * G.ecartY - 0.4;
      // Elle glisse d'une hauteur à l'autre quand elle suit le joueur.
      lave.current.position.y += (y - lave.current.position.y) * Math.min(1, dt * 6);
      lave.current.children.forEach((b, k) => {
        if (k === 0) return;
        const s = 1.2 + (k % 4) * 0.4;
        b.scale.setScalar(s * (reduit ? 1 : 1 + Math.sin(t * 1.7 + k * 1.9) * 0.12));
      });
    }
  });

  const boules = useMemo(
    () =>
      Array.from({ length: 16 }, (_, k) => {
        const a = (k / 16) * Math.PI * 2;
        const r = k % 3 === 0 ? 1.4 : 3.4;
        return [Math.cos(a) * r, 0, Math.sin(a) * r] as const;
      }),
    [],
  );
  const { etages } = etat.current;
  return (
    <GestionQualite>
      <CameraJeu cadre={() => cadre.current} sansMouvement={reduit} vitesse={5} />
      <LiquideVivant immobile={reduit} />
      <Ciel palette={PALETTES.prairie} />
      <RenduMaquette palette={PALETTE} flou={0} />
      <hemisphereLight args={['#fff4ea', '#f7a67c', 2.1]} />
      <directionalLight color="#fff3df" intensity={1.7} position={[-3, 9, 8]} />
      <Cheminee />
      <Corniches etages={etages} />
      {etages.map((e, etage) =>
        e.map(
          (c, col) =>
            c &&
            c.genre !== 'roche' && (
              <CornicheVivante
                key={`${etage}-${col}`}
                etat={etat}
                corniche={c}
                etage={etage}
                col={col}
                immobile={reduit}
              />
            ),
        ),
      )}
      {cibles.map(({ etage, col }) => {
        const q = place(etage, col);
        return (
          <group key={`${etage}/${col}`} position={[q.x, q.y, q.z]}>
            <Halo sansMouvement={reduit} />
            <mesh
              geometry={GEO.boule}
              material={MAT_INVISIBLE}
              position={[0, 0.35, 0.3]}
              scale={etage >= etages.length ? [6.5, 2.6, 1.6] : [1.72, 1.45, 1.4]}
              onPointerDown={(ev) => {
                ev.stopPropagation();
                onGrimper(col);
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
        taille={0.9}
        tour={0.25}
        ombre={false}
      />
      <CochonJeu
        racine={mimou}
        corps={corpsMimou}
        type="mimou"
        graine="mimou"
        palette={PALETTE}
        taille={0.9}
        tour={-0.3}
        ombre={false}
      />
      <group ref={lave} position={[0, G.mousseDepart * G.ecartY, 0]}>
        <mesh geometry={GEO_LAVE} material={matLave()} position={[0, -7, 0]} />
        {boules.map((p, k) => (
          <mesh key={k} geometry={GEO.boule} material={matLave()} position={[...p]} />
        ))}
      </group>
    </GestionQualite>
  );
}

/** Le mur, ses cercles de lave et le bord du cratère, tout en haut. */
const Cheminee = memo(function Cheminee(): JSX.Element {
  return (
    <group>
      <mesh geometry={GEO_CHEMINEE} material={matMur()} position={[0, (HAUT + BAS) / 2, 0]} />
      {Array.from({ length: Math.floor((HAUT - BAS) / 6) }, (_, k) => (
        <mesh
          key={k}
          geometry={GEO_CERCLE}
          material={matLumineux(T.joint)}
          position={[0, BAS + 5 + k * 6, 0]}
          rotation={[0.05 * (k % 2 ? 1 : -1), 0, 0.03]}
        />
      ))}
      <mesh
        geometry={GEO_BORD}
        material={matPelage(T.volcan, T.volcanClair)}
        position={[0, HAUT, 0]}
      />
    </group>
  );
});

/** Un galet tout rond, léger : il y en a des centaines. */
const GEO_ROCHE = new RoundedBoxGeometry(1, 1, 1, 3, 0.42);

/** Des galets de basalte serrés les uns contre les autres, le dessus à y = 0. */
function Roche({ couleur, clair }: { couleur: string; clair: string }): JSX.Element {
  const m = matPelage(couleur, clair);
  return (
    <group>
      <mesh
        geometry={GEO_ROCHE}
        material={m}
        position={[0, -0.27, -0.1]}
        scale={[0.98, 0.54, 1.25]}
      />
      <mesh
        geometry={GEO_ROCHE}
        material={m}
        position={[-0.58, -0.3, -0.2]}
        rotation={[0, 0.2, 0.12]}
        scale={[0.62, 0.48, 1.05]}
      />
      <mesh
        geometry={GEO_ROCHE}
        material={m}
        position={[0.6, -0.33, -0.2]}
        rotation={[0, -0.2, -0.1]}
        scale={[0.6, 0.52, 1.05]}
      />
      <mesh
        geometry={GEO.bille}
        material={m}
        position={[0.12, -0.55, -0.4]}
        scale={[1, 0.6, 0.9]}
      />
    </group>
  );
}

/** Un petit buisson de braise accroché à la roche. */
function Buisson({ cote, graine }: { cote: number; graine: number }): JSX.Element {
  return (
    <group position={[cote * 0.78, 0.02, -0.25]} scale={0.8}>
      {[
        [0, 0.12, 0, 0.5],
        [cote * 0.28, 0.02, 0.1, 0.38],
        [cote * 0.12, 0.38, -0.02, 0.4],
      ].map(([x, y, z, s], k) => (
        <mesh
          key={k}
          geometry={GEO.bille}
          material={matPelage(T.braises[(graine + k) % T.braises.length]!, '#ffe0a8')}
          position={[x!, y!, z!]}
          scale={s!}
        />
      ))}
    </group>
  );
}

/** Étages fusionnés ensemble : la caméra laisse de côté les paquets hors de l'écran. */
const PAQUET = 5;

/** Tout ce qui ne bouge pas (fusionné par paquets) : les roches sûres et les marches de Mimou. */
const Corniches = memo(function Corniches({
  etages,
}: {
  etages: EtatGrimpe['etages'];
}): JSX.Element {
  return (
    <>
      {Array.from({ length: Math.ceil(etages.length / PAQUET) }, (_, p) => (
        <Fige key={p}>
          {etages.slice(p * PAQUET, (p + 1) * PAQUET).map((e, k) => {
            const etage = p * PAQUET + k;
            return (
              <group key={etage}>
                {e.map((c, col) => {
                  if (c?.genre !== 'roche') return null;
                  const q = place(etage, col);
                  return (
                    <group key={col} position={[q.x, q.y, q.z]} rotation={[0, -q.x * 0.16, 0]}>
                      <Roche couleur={T.basalteClair} clair="#c2b6c2" />
                      {col !== 1 && (etage * 7 + col) % 5 < 2 && (
                        <Buisson cote={col - 1} graine={etage} />
                      )}
                    </group>
                  );
                })}
                {(() => {
                  const q = place(etage, COLONNE_MIMOU);
                  return (
                    <group position={[q.x + 0.1, q.y, q.z]} rotation={[0, -0.6, 0]} scale={0.72}>
                      <Roche couleur={T.volcan} clair={T.volcanClair} />
                    </group>
                  );
                })()}
              </group>
            );
          })}
        </Fige>
      ))}
    </>
  );
});

/** Une corniche qui fait quelque chose : fissurée, à vapeur ou courant d'air. */
function CornicheVivante({
  etat,
  corniche,
  etage,
  col,
  immobile,
}: {
  etat: RefObject<EtatGrimpe>;
  corniche: Corniche;
  etage: number;
  col: number;
  immobile: boolean;
}): JSX.Element {
  const ref = useRef<Group>(null);
  const effets = useRef<Group>(null);
  const q = place(etage, col);
  const { genre } = corniche;
  useFrame(({ clock }) => {
    const e = etat.current;
    const g = ref.current;
    // Loin de l'écran : rien à animer.
    if (!g || Math.abs(e.etage - etage) > 7) return;
    const t = clock.elapsedTime;
    if (genre === 'fissuree') {
      const dessus = e.etage === etage && e.col === col && !e.vers;
      const u = dessus ? e.pose / G.fissure : 0;
      g.position.x = q.x + (immobile ? 0 : Math.sin(t * 40) * 0.05 * u);
      g.rotation.z = u * 0.12;
      return;
    }
    const souffle = genre === 'courant' || vapeurSouffle(corniche, e.t);
    effets.current?.children.forEach((b, k) => {
      const u = ((immobile ? 0 : t * (genre === 'courant' ? 0.9 : 1.5)) + k / 5) % 1;
      if (genre === 'courant') {
        b.position.y = 0.1 + u * G.ecartY * G.bond * 0.85;
        b.scale.setScalar(Math.sin(u * Math.PI) * (0.75 + u * 0.4) + 0.001);
      } else {
        b.position.set(Math.sin(k * 2.3) * 0.18 * (1 + u), 0.1 + u * 1.15, 0.15);
        b.scale.setScalar(souffle ? 0.25 + Math.sin(u * Math.PI) * 0.5 : k === 0 ? 0.14 : 0.001);
      }
    });
  });
  const couleurs =
    genre === 'fissuree'
      ? { couleur: '#c08a5a', clair: '#e6bd8d' }
      : genre === 'vapeur'
        ? { couleur: '#7f8ea3', clair: '#b7c4d2' }
        : { couleur: '#e6b45c', clair: '#fbe3a8' };
  return (
    <group ref={ref} position={[q.x, q.y, q.z]}>
      <group rotation={[0, -q.x * 0.16, 0]}>
        <Roche {...couleurs} />
      </group>
      {genre === 'fissuree' &&
        [
          [-0.3, -0.16, 0.5, 0.34],
          [-0.12, -0.27, -0.6, 0.26],
          [0.12, -0.17, 0.6, 0.3],
          [0.32, -0.28, -0.4, 0.26],
        ].map(([x, y, a, l], k) => (
          <mesh
            key={k}
            geometry={GEO.capsule}
            material={matLumineux('#6a4028')}
            position={[x!, y!, 0.53]}
            rotation={[0, 0, a!]}
            scale={[0.06, l! / 2, 0.05]}
          />
        ))}
      {genre !== 'fissuree' && (
        <group ref={effets}>
          {[0, 1, 2, 3, 4].map((k) =>
            genre === 'courant' ? (
              <mesh key={k} geometry={GEO.tore} material={matLumineux('#fff0c2')} />
            ) : (
              <mesh key={k} geometry={GEO.bille} material={matLumineux('#fff8f4')} />
            ),
          )}
        </group>
      )}
      {genre === 'courant' && (
        <mesh geometry={GEO.plan} material={matLueur('#ffe9a8', 0.5)} position={[0, 0.02, 0]} />
      )}
    </group>
  );
}

function Halo({ sansMouvement }: { sansMouvement: boolean }): JSX.Element {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    ref.current?.scale.setScalar(sansMouvement ? 1 : 1 + Math.sin(clock.elapsedTime * 5) * 0.06);
  });
  return (
    <mesh
      ref={ref}
      geometry={GEO_HALO}
      material={matLumineux('#fff3c4')}
      position={[0, 0.3, 0.75]}
    />
  );
}
