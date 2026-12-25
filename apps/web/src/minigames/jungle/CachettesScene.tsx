/**
 * Qui se cache ? (rendu JUNGLE-1) : un mur de grandes feuilles, douze cachettes. Deux yeux, ou une
 * feuille qui bouge toute seule, trahissent la Liane ; un fruit ou un papillon trompent. Chocolat
 * cherche, de dos. Règles dans logique.ts ; ici on montre et on touche.
 */
import { memo, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, type Group } from 'three';
import { CACHETTES } from '@foliii/content';
import { Ciel } from '../../scene/Ciel';
import {
  Cascade,
  FleurGeante,
  Fougere,
  GrandesFeuilles,
  Palmier,
  Papillon,
  geoFeuille,
  geoLiane,
} from '../../scene/DecorJungle';
import { Etincelles } from '../../scene/DecorVolcan';
import { Fige } from '../../scene/Fige';
import { Foret } from '../../scene/Foret';
import { PreSansFin } from '../../scene/Horizon';
import { LiquideVivant } from '../../scene/liquide';
import { PALETTES, TEINTES_JUNGLE as T } from '../../scene/palettes';
import { GEO, MAT_INVISIBLE, matPelage } from '../../scene/partage';
import { ileSimple } from '../../scene/plan';
import { Soleil } from '../../scene/Prairie';
import { GestionQualite } from '../../scene/Qualite';
import { RenduMaquette } from '../../scene/RenduMaquette';
import { CameraJeu, CochonJeu, type Cadre } from '../scene';
import { visibleDans, type EtatCachettes } from './logique';

const PALETTE = PALETTES.jungle;
const C = CACHETTES;
/** Hauteur de la rangée du bas. */
const BAS = 0.85;
const ILE = ileSimple({ xMin: -3, xMax: 3, zMin: -3, zMax: 3 });
const OMBRES = ileSimple({ xMin: -7, xMax: 7, zMin: -7, zMax: 7 });
const BANDE = { zMin: -4.5, zMax: 40 };

/** Place d'une cachette (rangée 0 en haut), un peu décalée : les feuilles ne sont pas au cordeau. */
export function placeCachette(k: number): { x: number; y: number; z: number } {
  const col = k % C.colonnes;
  const rangee = Math.floor(k / C.colonnes);
  return {
    x: (col - (C.colonnes - 1) / 2) * C.ecartX + Math.sin(k * 5.1) * 0.16,
    y: BAS + (C.rangees - 1 - rangee) * C.ecartY + Math.cos(k * 3.7) * 0.12,
    z: -0.25 * (C.rangees - 1 - rangee) + Math.sin(k * 2.3) * 0.08,
  };
}

const GEO_FEUILLE = geoFeuille(1.05, 0.85, 0.12);

export function CachettesScene({
  etat,
  pas,
  sauvage,
  onChercher,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatCachettes>;
  pas: (dt: number) => void;
  sauvage: string;
  onChercher: (place: number) => void;
  mouvementReduit: boolean;
}): JSX.Element {
  const cadre = useRef<Cadre>({ vise: new Vector3(0, 3.05, 0), angle: 0.2, l: 6.1, h: 9.6 });
  const liane = useRef<Group>(null);
  const corpsLiane = useRef<Group>(null);
  const chocolat = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const places = useMemo(
    () => Array.from({ length: C.colonnes * C.rangees }, (_, k) => placeCachette(k)),
    [],
  );

  useFrame(({ clock }, dtBrut) => {
    pas(dtBrut);
    const e = etat.current;
    const t = clock.elapsedTime;
    const g = liane.current;
    if (g) {
      const trouvee = e.dernier?.quoi === 'trouvee' && e.pause > 0;
      const p = places[trouvee ? e.dernier!.place : e.liane]!;
      if (trouvee) {
        // Trouvée : elle bondit hors des feuilles et file sur le côté.
        const u = 1 - e.pause / C.file;
        const cote = p.x > 0.3 ? -1 : 1;
        g.visible = true;
        g.position.set(p.x + cote * u * u * 5, p.y - 0.3 + Math.sin(u * Math.PI) * 1.1, p.z + 1);
        g.rotation.y = cote * Math.min(1.4, u * 5);
        if (corpsLiane.current) corpsLiane.current.rotation.z = 0;
      } else {
        // Ses yeux entre deux feuilles : elle avance la tête, puis se recache.
        const a = visibleDans(e, e.liane);
        const yeux = a?.genre === 'yeux';
        const sortie = yeux ? Math.min(1, (e.t - a.debut) * 5, (a.fin - e.t) * 5) : 0;
        g.visible = sortie > 0.02;
        g.position.set(p.x, p.y - 0.42, p.z - 0.62 + sortie * 0.62);
        g.rotation.y = 0;
        if (corpsLiane.current)
          corpsLiane.current.rotation.z = reduit ? 0 : Math.sin(t * 2.2) * 0.12;
      }
    }
    if (corps.current && chocolat.current) {
      // Elle regarde vers ce qu'on vient de toucher.
      const vu = e.pause > 0 && e.dernier ? places[e.dernier.place]!.x : Math.sin(t * 0.7) * 1.2;
      chocolat.current.rotation.y = Math.PI + (reduit ? 0 : -vu * 0.22);
      corps.current.position.y = reduit ? 0 : Math.max(0, Math.sin(t * 2.4)) * 0.05;
    }
  });

  return (
    <GestionQualite>
      <CameraJeu cadre={() => cadre.current} sansMouvement={reduit} />
      <LiquideVivant immobile={reduit} />
      <Ciel palette={PALETTE} />
      <RenduMaquette palette={PALETTE} flou={0} />
      <hemisphereLight args={[PALETTE.lumiere.ciel, PALETTE.lumiere.sol, 1.7]} />
      <Soleil palette={PALETTE} ile={OMBRES} decalage={{ x: 0, z: 0 }} />
      <PreSansFin
        ile={ILE}
        teintes={PALETTE.sol.tuiles.herbe}
        brume={PALETTE.ambiance.brume}
        trou={false}
      />
      <Foret palette={PALETTE} ile={ILE} monde="jungle" decor={false} sauf={BANDE} />
      <Decor immobile={reduit} />
      {places.map((p, k) => (
        <Cachette key={k} etat={etat} k={k} p={p} onChercher={onChercher} immobile={reduit} />
      ))}
      <CochonJeu
        racine={liane}
        corps={corpsLiane}
        type="liane"
        graine={sauvage}
        palette={PALETTE}
        taille={0.72}
        ombre={false}
      />
      <group position={[0, 0, 2.5]}>
        <CochonJeu
          racine={chocolat}
          corps={corps}
          type="chocolat"
          graine="chocolat"
          palette={PALETTE}
          taille={0.9}
          tour={Math.PI}
        />
      </group>
      <Etincelles centre={CENTRE} rayon={3.5} haut={6.5} couleur={T.pollen} immobile={reduit} />
    </GestionQualite>
  );
}
const CENTRE = [0, 1.5] as const;

/** Cinq feuilles autour d'un creux ; ce qui s'y montre est à l'intérieur. */
function Cachette({
  etat,
  k,
  p,
  onChercher,
  immobile,
}: {
  etat: RefObject<EtatCachettes>;
  k: number;
  p: { x: number; y: number; z: number };
  onChercher: (place: number) => void;
  immobile: boolean;
}): JSX.Element {
  const feuilles = useRef<Group>(null);
  const fruit = useRef<Group>(null);
  const papillon = useRef<Group>(null);
  useFrame(({ clock }) => {
    const e = etat.current;
    const t = clock.elapsedTime;
    const a = visibleDans(e, k);
    const touchee = e.pause > 0 && e.dernier?.place === k;
    const u = touchee ? 1 - e.pause / (e.dernier!.quoi === 'trouvee' ? C.file : C.erreur) : 0;
    feuilles.current?.children.forEach((f, i) => {
      // Le vent est doux et pareil partout ; une feuille qui s'agite seule, c'est la Liane.
      let z = immobile ? 0 : Math.sin(t * 0.9 + p.x * 0.5 + i) * 0.025;
      if (i === 1 && a?.genre === 'feuille') z += Math.sin(t * 15) * 0.2;
      if (touchee) z += Math.sin(u * 30) * 0.13 * (1 - u);
      f.rotation.z = z;
    });
    const montrer = (g: Group | null, genre: 'fruit' | 'papillon') => {
      if (!g) return;
      const pris = touchee && e.dernier?.quoi === genre;
      const s =
        a?.genre === genre ? Math.min(1, (e.t - a.debut) * 5, (a.fin - e.t) * 5) : pris ? 1 : 0;
      g.visible = s > 0.02;
      g.scale.setScalar(Math.max(0.01, s));
      g.position.set(0, 0, 0.12);
      if (pris && genre === 'fruit') g.position.set(0, 0.6 * u - u * u * 6, 0.12 + u * 1.4);
      if (pris && genre === 'papillon') g.position.set(Math.sin(u * 9) * 0.4, u * 4, 0.5 + u);
    };
    montrer(fruit.current, 'fruit');
    montrer(papillon.current, 'papillon');
  });
  return (
    <group position={[p.x, p.y, p.z]}>
      <mesh
        geometry={GEO.boule}
        material={matPelage('#2a6a4a', '#5a9a68')}
        position={[0, 0, -0.75]}
        scale={[1.7, 1.6, 0.7]}
      />
      <group ref={feuilles}>
        {[0, 1, 2, 3, 4].map((i) => (
          <group key={i}>
            <group rotation={[0, 0, ANGLES[i]! + Math.sin(k * 4.7 + i) * 0.2]}>
              <mesh
                geometry={GEO_FEUILLE}
                material={matPelage([...T.feuilles, ...T.palmes][(k * 3 + i * 2) % 7]!, T.reflet)}
                position={[0.3, 0, 0.02 * i]}
                rotation={[Math.PI / 2 - 0.25, 0, 0]}
              />
            </group>
          </group>
        ))}
      </group>
      <group ref={fruit} visible={false}>
        <Fruit />
      </group>
      <group ref={papillon} visible={false}>
        <Papillon
          couleurs={T.papillons[k % T.papillons.length]!}
          taille={0.95}
          immobile={immobile}
        />
      </group>
      <mesh
        name={`cachette-${k}`}
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        position={[0, 0, 0.6]}
        scale={[C.ecartX * 0.98, C.ecartY * 0.98, 0.5]}
        onPointerDown={(ev) => {
          ev.stopPropagation();
          onChercher(k);
        }}
      />
    </group>
  );
}
const ANGLES = [0.4, 1.65, 2.85, 4.1, 5.35];

/** Un fruit rond à deux pépins : de loin, on dirait deux yeux. */
function Fruit(): JSX.Element {
  return (
    <group>
      <mesh
        geometry={GEO.boule}
        material={matPelage('#9ccc4a', '#e4f5a8')}
        scale={[0.66, 0.62, 0.6]}
      />
      {[-0.12, 0.12].map((x) => (
        <mesh
          key={x}
          geometry={GEO.bille}
          material={matPelage('#6a4a2c', '#a07a4c')}
          position={[x, 0.02, 0.28]}
          scale={[0.08, 0.13, 0.06]}
        />
      ))}
      <mesh
        geometry={GEO.capsule}
        material={matPelage(T.tronc, T.ecorce)}
        position={[0, 0.36, 0]}
        scale={[0.06, 0.08, 0.06]}
      />
      <mesh
        geometry={GEO.boule}
        material={matPelage(T.palmes[1], T.reflet)}
        position={[0.15, 0.4, 0]}
        rotation={[0, 0, 0.4]}
        scale={[0.3, 0.08, 0.16]}
      />
    </group>
  );
}

const LIANES = [
  geoLiane(
    [
      [-3.4, 8, 1],
      [-2.6, 6.4, 1.2],
      [-1.4, 6.2, 1.1],
      [-0.6, 8, 1],
    ],
    0.09,
  ),
  geoLiane(
    [
      [0.2, 8, 0.8],
      [1.2, 6.5, 1],
      [2.4, 6.3, 1.2],
      [3.6, 7.6, 1],
    ],
    0.075,
  ),
  geoLiane(
    [
      [-2.9, 8, 0.9],
      [-3, 6, 1.3],
      [-2.6, 5.1, 1.4],
      [-2.9, 4.7, 1.4],
      [-3.1, 5, 1.4],
    ],
    0.07,
  ),
];

/** Le tour du mur : cascade au fond, palmiers, fougères et fleurs. */
const Decor = memo(function Decor({ immobile }: { immobile: boolean }): JSX.Element {
  return (
    <group>
      <group position={[1.4, 0, -9]}>
        <Cascade palette={PALETTE} taille={3} immobile={immobile} />
      </group>
      <Fige>
        <group>
          {LIANES.map((g, k) => (
            <mesh key={k} geometry={g} material={matPelage(T.palmes[k % 3]!, T.reflet)} />
          ))}
          {(
            [
              [-3.9, -1.2, 1.9, 0],
              [4, -1, 1.8, 1],
            ] as const
          ).map(([x, z, s, v]) => (
            <group key={x} position={[x, 0, z]}>
              <Palmier palette={PALETTE} taille={s} variante={v} />
            </group>
          ))}
          {(
            [
              [-2.7, 1.1, 1.2, 0],
              [2.75, 1, 1.25, 1],
              [-2.4, 3, 0.9, 2],
            ] as const
          ).map(([x, z, s, v]) => (
            <group key={x} position={[x, 0, z]} rotation={[0, x, 0]}>
              <Fougere taille={s} variante={v} />
            </group>
          ))}
          <group position={[2.6, 0, 3]}>
            <GrandesFeuilles taille={1.1} variante={1} />
          </group>
          {(
            [
              [-2.75, 3.7, T.roses[0], 0.9],
              [2.8, 2.2, T.jaune, 0.85],
              [2.75, 5.6, T.roses[1], 0.7],
              [-2.6, 0.9, T.jaune, 0.6],
            ] as const
          ).map(([x, y, c, s]) => (
            <group key={y} position={[x, y, 0.75]} rotation={[1.25, 0, x * 0.1]}>
              <FleurGeante couleur={c} taille={s} />
            </group>
          ))}
        </group>
      </Fige>
    </group>
  );
});
