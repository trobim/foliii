/**
 * Souffler sur les braises (rendu VOLCAN-2) : la Braise et Popcorn de chaque côté d'un petit foyer
 * de pierre. La flamme monte quand Popcorn souffle. Règles dans logique.ts.
 */
import { useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { LatheGeometry, Vector2, Vector3, type Group } from 'three';
import { Ciel } from '../../scene/Ciel';
import { poseJoie } from '../../scene/CochonPromeneur';
import {
  ArbreBraise,
  Etincelles,
  Fumee,
  PetitVolcan,
  RocherBasalte,
} from '../../scene/DecorVolcan';
import { LiquideVivant, LueurSol } from '../../scene/liquide';
import { Fige } from '../../scene/Fige';
import { Foret } from '../../scene/Foret';
import { PreSansFin } from '../../scene/Horizon';
import { PALETTES, TEINTES_VOLCAN as T } from '../../scene/palettes';
import { GEO, OmbreDouce, matLumineux, matPelage } from '../../scene/partage';
import { ileSimple } from '../../scene/plan';
import { Soleil } from '../../scene/Prairie';
import { GestionQualite } from '../../scene/Qualite';
import { RenduMaquette } from '../../scene/RenduMaquette';
import { CameraJeu, CochonJeu, type Cadre } from '../scene';
import { dansLeVert, type EtatSouffle } from './logique';

const PALETTE = PALETTES.volcan;
const ILE = ileSimple({ xMin: -2.4, xMax: 2.4, zMin: -2.4, zMax: 2.4 });
const OMBRES = ileSimple({ xMin: -7, xMax: 7, zMin: -7, zMax: 7 });
const CADRE: Cadre = { vise: new Vector3(0.45, 0.6, 0), angle: 0.55, l: 6.5, h: 7.2 };

/** Un bol de pierre, ouvert vers le haut. */
const GEO_BOL = new LatheGeometry(
  [
    [0, 0],
    [0.42, 0],
    [0.62, 0.14],
    [0.7, 0.34],
    [0.68, 0.46],
    [0.6, 0.5],
    [0.52, 0.45],
    [0.46, 0.3],
    [0, 0.22],
  ].map(([x, y]) => new Vector2(x, y)),
  32,
);
/** Une goutte de feu, la pointe en haut (hauteur 1). */
const GEO_FLAMME = new LatheGeometry(
  [
    [0, 0],
    [0.2, 0.03],
    [0.33, 0.15],
    [0.36, 0.3],
    [0.29, 0.5],
    [0.16, 0.74],
    [0.06, 0.92],
    [0, 1],
  ].map(([x, y]) => new Vector2(x, y)),
  24,
);

export function SouffleScene({
  etat,
  pas,
  souffle,
  sauvage,
  gagne,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatSouffle>;
  pas: (dt: number) => void;
  /** Le bouton est tenu. */
  souffle: RefObject<boolean>;
  sauvage: string;
  gagne: boolean;
  mouvementReduit: boolean;
}): JSX.Element {
  const popcorn = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const braise = useRef<Group>(null);
  const corpsBraise = useRef<Group>(null);
  const feu = useRef<Group>(null);
  const vent = useRef<Group>(null);
  const joie = useRef({ cle: '', depuis: -10 });
  const temps = useRef(0);

  useFrame((_, dtBrut) => {
    pas(dtBrut);
    const dt = Math.min(dtBrut, 0.1);
    temps.current += dt;
    const t = temps.current;
    const e = etat.current;
    const tient = souffle.current && !gagne;
    const c = corps.current;
    if (c) {
      // Il gonfle les joues, puis se penche vers le feu.
      const k = Math.min(1, dt * 10);
      c.rotation.x += ((tient ? 0.14 : 0) - c.rotation.x) * k;
      const s = tient && !reduit ? 1.05 + Math.sin(t * 26) * 0.012 : 1;
      c.scale.x += (s - c.scale.x) * k;
      c.scale.y = 1 + Math.sin(t * 2.6) * 0.012;
    }
    const f = feu.current;
    if (f) {
      const h = 0.35 + e.h * 1.25;
      f.children.forEach((m, i) => {
        const danse = reduit ? 0 : Math.sin(t * (9 + i * 2) + i * 2) * 0.06;
        const taille = h * (i === 0 ? 1 : i === 1 ? 0.62 : 0.55);
        m.scale.set(0.75 + e.h * 0.35 - danse, taille * (1 + danse), 0.75 + e.h * 0.35 - danse);
        m.rotation.z = danse * 1.4;
      });
    }
    vent.current?.children.forEach((m, i) => {
      const u = (t * 1.9 + i / 5) % 1;
      const s = tient ? Math.sin(u * Math.PI) * 0.17 : 0;
      m.position.set(1.05 - u * 0.9, 0.72 + Math.sin(u * 6 + i) * 0.05, 0.42 - u * 0.25);
      m.scale.setScalar(Math.max(0.0001, s));
    });
    const b = corpsBraise.current;
    if (b) {
      const cle = gagne ? 'gagne' : `${e.reussites}/${e.erreurs}`;
      if (cle !== joie.current.cle) joie.current = { cle, depuis: t };
      const u = (t - joie.current.depuis) / (gagne ? 1.4 : 0.8);
      const content = gagne || e.dernier === 'reussi';
      const pose = content && !reduit ? poseJoie(u) : { hauteur: 0, tour: 0 };
      b.position.y = pose.hauteur;
      b.rotation.y = pose.tour;
      // Trop fort ou trop doux : elle secoue la tête. Dans le vert : elle se balance.
      const rate = (e.dernier === 'fort' || e.dernier === 'faible') && u < 1;
      b.rotation.z = reduit
        ? 0
        : rate
          ? Math.sin(u * 22) * 0.1 * (1 - u)
          : dansLeVert(e) && e.lance
            ? Math.sin(t * 5) * 0.06
            : 0;
    }
  });

  const braises = useMemo(
    () =>
      Array.from({ length: 9 }, (_, k) => ({
        x: Math.cos(k * 2.4) * 0.09 * Math.sqrt(k) * 1.5,
        z: Math.sin(k * 2.4) * 0.09 * Math.sqrt(k) * 1.5,
        c: k % 3 === 0 ? T.charbons[2] : T.laveSombre,
      })),
    [],
  );
  return (
    <GestionQualite>
      <CameraJeu cadre={() => CADRE} sansMouvement={reduit} />
      <LiquideVivant immobile={reduit} />
      <Ciel palette={PALETTE} />
      <RenduMaquette palette={PALETTE} />
      <hemisphereLight args={[PALETTE.lumiere.ciel, PALETTE.lumiere.sol, 1.5]} />
      <Soleil palette={PALETTE} ile={OMBRES} decalage={{ x: 0, z: 0 }} />
      <PreSansFin
        ile={ILE}
        teintes={PALETTE.sol.tuiles.roche}
        brume={PALETTE.ambiance.brume}
        trou={false}
        joint={T.joint}
      />
      <Foret palette={PALETTE} ile={ILE} monde="volcan" decor={false} />
      <Fige>
        <group>
          <group position={[-3, 0, -3.4]}>
            <ArbreBraise palette={PALETTE} taille={1.35} />
          </group>
          <group position={[-1.2, 0, -4.8]} rotation={[0, 2, 0]}>
            <ArbreBraise palette={PALETTE} taille={1.15} variante={2} />
          </group>
          <group position={[-3.1, 0, -0.9]}>
            <RocherBasalte palette={PALETTE} taille={1.1} />
          </group>
        </group>
      </Fige>
      <group position={[2.6, 0, -5.4]} rotation={[0, -0.3, 0]}>
        <PetitVolcan palette={PALETTE} taille={1.5} immobile={reduit} />
      </group>
      <LueurSol couleur={T.lave} p={[0, 0, 0.3]} taille={4.6} opacite={0.55} />
      <group position={[0, 0, 0.15]}>
        <OmbreDouce c={PALETTE.lumiere.ombre} s={[1.9, 1.6]} opacite={0.45} />
        <mesh geometry={GEO_BOL} material={matPelage(T.basalteClair, '#c5b8c2')} castShadow />
        {braises.map((b, k) => (
          <mesh
            key={k}
            geometry={GEO.bille}
            material={b.c === T.laveSombre ? matLumineux(b.c) : matPelage(b.c, T.basalteClair)}
            position={[b.x, 0.32, b.z]}
            scale={0.22}
          />
        ))}
        <group ref={feu} position={[0, 0.3, 0]}>
          <mesh geometry={GEO_FLAMME} material={matLumineux(T.lave)} />
          <mesh
            geometry={GEO_FLAMME}
            material={matLumineux(T.laveClaire)}
            position={[0, 0, 0.14]}
          />
          <mesh
            geometry={GEO_FLAMME}
            material={matLumineux(T.laveSombre)}
            position={[-0.2, 0, -0.08]}
          />
        </group>
        {etatFume(etat) && <Fumee p={[0, 1, 0]} taille={0.8} immobile={reduit} />}
      </group>
      <group ref={vent}>
        {[0, 1, 2, 3, 4].map((k) => (
          <mesh key={k} geometry={GEO.bille} material={matLumineux('#fff8ee')} />
        ))}
      </group>
      <group position={[1.55, 0, 0.45]}>
        <CochonJeu
          racine={popcorn}
          corps={corps}
          type="popcorn"
          graine="popcorn"
          palette={PALETTE}
          tour={-1.15}
        />
      </group>
      <group position={[-1.5, 0, 0.35]}>
        <CochonJeu
          racine={braise}
          corps={corpsBraise}
          type="braise"
          graine={sauvage}
          palette={PALETTE}
          tour={1.0}
        />
      </group>
      <Etincelles immobile={reduit} />
    </GestionQualite>
  );
}

/** Juste après « trop fort », le foyer fume (lu au rendu : l'écran se redessine à chaque raté). */
const etatFume = (etat: RefObject<EtatSouffle>) => etat.current.dernier === 'fort';
