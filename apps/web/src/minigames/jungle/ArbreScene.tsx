/**
 * Le grand arbre (rendu JUNGLE-3) : un jardin de cases de mousse, chacune avec un morceau de liane
 * creuse. La source est en haut, la fleur géante en bas ; l'eau remplit tout ce qui est relié.
 * Règles dans logique.ts.
 */
import { memo, useLayoutEffect, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry,
  CylinderGeometry,
  RingGeometry,
  TorusGeometry,
  Vector3,
  type Group,
  type Mesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRAND_ARBRE } from '@foliii/content';
import { Ciel } from '../../scene/Ciel';
import {
  Cascade,
  FleurGeante,
  Fougere,
  GrandesFeuilles,
  Palmier,
  matEau,
} from '../../scene/DecorJungle';
import { Etincelles } from '../../scene/DecorVolcan';
import { Fige } from '../../scene/Fige';
import { Foret } from '../../scene/Foret';
import { PreSansFin } from '../../scene/Horizon';
import { LiquideVivant, LueurSol } from '../../scene/liquide';
import { PALETTES, TEINTES_JUNGLE as T } from '../../scene/palettes';
import { GEO, MAT_INVISIBLE, boite, mat, matPelage } from '../../scene/partage';
import { ileSimple } from '../../scene/plan';
import { Soleil } from '../../scene/Prairie';
import { GestionQualite } from '../../scene/Qualite';
import { RenduMaquette } from '../../scene/RenduMaquette';
import { CameraJeu, CochonJeu, type Cadre } from '../scene';
import {
  arbreRelie,
  cheminEau,
  suivreTour,
  tourDepart,
  type EtatArbre,
  type Morceau,
} from './logique';

const PALETTE = PALETTES.jungle;
/** Dessus des cases, et taille du canal. */
const DESSUS = 0.3;
const CANAL = 0.3;

/** Le fond du canal et ses deux bords, dans une case de 1 (haut = −z, droite = +x). */
const GEO_CANAL = {
  droit: {
    fond: new BoxGeometry(CANAL, 0.02, 1),
    bords: mergeGeometries(
      [-1, 1].map((s) =>
        new CylinderGeometry(0.075, 0.075, 0.98, 10)
          .rotateX(Math.PI / 2)
          .translate(s * (CANAL / 2 + 0.05), 0.02, 0),
      ),
    ),
  },
  // Un quart de cercle autour du coin haut-droite.
  coude: {
    fond: new RingGeometry(0.5 - CANAL / 2, 0.5 + CANAL / 2, 20, 1, Math.PI, Math.PI / 2)
      .rotateX(-Math.PI / 2)
      .translate(0.5, 0.01, -0.5),
    bords: mergeGeometries(
      [-1, 1].map((s) =>
        new TorusGeometry(0.5 + s * (CANAL / 2 + 0.05), 0.075, 8, 20, Math.PI / 2)
          .rotateZ(Math.PI)
          .rotateX(-Math.PI / 2)
          .translate(0.5, 0.02, -0.5),
      ),
    ),
  },
} as const;

export function ArbreScene({
  etat,
  pas,
  visee,
  onTourner,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatArbre>;
  pas: (dt: number) => void;
  /** La case choisie au clavier (`null` : au doigt), un peu soulevée. */
  visee: RefObject<number | null>;
  onTourner: (k: number) => void;
  mouvementReduit: boolean;
}): JSX.Element {
  // Un nouveau jardin remonte toute la scène (la clé est posée par Arbre.tsx).
  const { colonnes, rangees, cases, source, fleur, tableau } = etat.current;
  const x = (c: number) => c - (colonnes - 1) / 2;
  const z = (r: number) => r - (rangees - 1) / 2;
  const { ile, ombres } = useMemo(
    () => ({
      ile: ileSimple({ xMin: -4, xMax: 4, zMin: -5, zMax: 5 }),
      ombres: ileSimple({ xMin: -8, xMax: 8, zMin: -8, zMax: 8 }),
    }),
    [],
  );
  const cadre = useRef<Cadre>({
    vise: new Vector3(0, 0, -0.15),
    angle: 1.02,
    l: colonnes + 1.2,
    h: rangees + 6.6,
  });
  const chocolat = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const mouillees = useRef<{ cle: string; cases: number[] }>({ cle: '', cases: [] });

  useFrame(({ clock }, dt) => {
    pas(dt);
    const e = etat.current;
    const cle = `${e.tournes}`;
    if (mouillees.current.cle !== cle) mouillees.current = { cle, cases: cheminEau(e).cases };
    if (corps.current) {
      const joie = arbreRelie(e);
      const t = clock.elapsedTime;
      corps.current.position.y = reduit
        ? 0
        : Math.max(0, Math.sin(t * (joie ? 9 : 2.2))) * (joie ? 0.35 : 0.04);
    }
  });

  return (
    <GestionQualite>
      <CameraJeu cadre={() => cadre.current} sansMouvement={reduit} />
      <LiquideVivant immobile={reduit} />
      <Ciel palette={PALETTE} />
      <RenduMaquette palette={PALETTE} flou={0} />
      <hemisphereLight args={[PALETTE.lumiere.ciel, PALETTE.lumiere.sol, 1.6]} />
      <Soleil palette={PALETTE} ile={ombres} decalage={{ x: 0, z: 0 }} />
      <PreSansFin
        ile={ile}
        teintes={PALETTE.sol.tuiles.herbe}
        brume={PALETTE.ambiance.brume}
        trou={false}
      />
      <Foret palette={PALETTE} ile={ile} monde="jungle" decor={false} />
      <Decor colonnes={colonnes} rangees={rangees} />
      <group position={[x(source), 0, z(0) - 1.35]}>
        <Cascade palette={PALETTE} taille={0.95} immobile={reduit} />
        <mesh
          geometry={GEO.plan}
          material={matEau()}
          position={[0, DESSUS + 0.02, 0.72]}
          scale={[CANAL + 0.06, 1, 0.36]}
        />
      </group>
      {/* Le dernier bout de canal, du jardin à la fleur. */}
      <Sortie etat={etat} p={[x(fleur), z(rangees - 1) + 0.86]} />
      {cases.map((m, k) => (
        <Case
          key={k}
          etat={etat}
          mouillees={mouillees}
          visee={visee}
          k={k}
          genre={m?.genre ?? null}
          p={[x(k % colonnes), z(Math.floor(k / colonnes))]}
          onTourner={onTourner}
          immobile={reduit}
        />
      ))}
      <group position={[x(fleur), 0, z(rangees - 1) + 1.5]}>
        <GrandeFleur etat={etat} tableau={tableau} immobile={reduit} />
      </group>
      <group position={[x(fleur) + (fleur * 2 >= colonnes ? -1.5 : 1.5), 0, z(rangees - 1) + 1.95]}>
        <CochonJeu
          racine={chocolat}
          corps={corps}
          type="chocolat"
          graine="chocolat"
          palette={PALETTE}
          taille={0.75}
          tour={fleur * 2 >= colonnes ? 2.4 : -2.4}
        />
      </group>
      <Etincelles centre={CENTRE} rayon={5} haut={4} couleur={T.pollen} immobile={reduit} />
    </GestionQualite>
  );
}
const CENTRE = [0, 0] as const;

/** Une case : son coussin de mousse et son morceau de liane, qui tourne au toucher. */
function Case({
  etat,
  mouillees,
  visee,
  k,
  genre,
  p,
  onTourner,
  immobile,
}: {
  etat: RefObject<EtatArbre>;
  mouillees: RefObject<{ cases: number[] }>;
  visee: RefObject<number | null>;
  k: number;
  genre: Morceau['genre'] | null;
  p: readonly [number, number];
  onTourner: (k: number) => void;
  immobile: boolean;
}): JSX.Element {
  const bloc = useRef<Group>(null);
  const piece = useRef<Group>(null);
  const eau = useRef<Mesh>(null);
  const vu = useRef(tourDepart(etat.current.cases[k]?.tour ?? 0));
  useLayoutEffect(() => {
    // Déjà dans son sens à la première image.
    if (piece.current) piece.current.rotation.y = (-vu.current.total * Math.PI) / 2;
  }, []);
  useFrame(({ clock }, dt) => {
    const m = etat.current.cases[k];
    const g = piece.current;
    if (!m || !g) return;
    bloc.current?.position.setY(visee.current === k ? 0.22 : 0);
    vu.current = suivreTour(vu.current, m.tour);
    const but = (-vu.current.total * Math.PI) / 2;
    const ecart = but - g.rotation.y;
    g.rotation.y = immobile ? but : g.rotation.y + ecart * Math.min(1, dt * 16);
    g.position.y = DESSUS + Math.min(0.2, Math.abs(ecart) * 0.25);
    const e = etat.current;
    const rang = mouillees.current.cases.indexOf(k);
    if (eau.current) {
      eau.current.visible = rang >= 0 && Math.abs(ecart) < 0.4;
      // Tout est relié : une vague passe de case en case jusqu'à la fleur.
      const vague = e.coule > 0 ? Math.max(0, 1 - Math.abs(e.coule - rang) / 2) : 0;
      eau.current.position.y =
        0.025 + vague * 0.07 + (immobile ? 0 : Math.sin(clock.elapsedTime * 2 + k) * 0.004);
    }
  });
  const teinte = T.houppiers[(k * 7 + Math.floor(k / 3)) % 3]!;
  return (
    <group ref={bloc} position={[p[0], 0, p[1]]}>
      <mesh
        geometry={boite(0.95, 0.34, 0.95, 0.14)}
        material={matPelage(teinte, T.reflet)}
        position={[0, DESSUS - 0.17, 0]}
        receiveShadow
      />
      {genre ? (
        <group ref={piece} position={[0, DESSUS, 0]}>
          <mesh
            geometry={GEO_CANAL[genre].fond}
            material={mat(T.creuxCanal)}
            position={[0, 0.005, 0]}
          />
          <mesh ref={eau} geometry={GEO_CANAL[genre].fond} material={matEau()} visible={false} />
          <mesh
            geometry={GEO_CANAL[genre].bords}
            material={matPelage(T.feuilles[2], T.mousseClaire)}
          />
        </group>
      ) : (
        <group position={[0, DESSUS, 0]} scale={0.42}>
          {k % 2 ? (
            <FleurGeante couleur={T.jaune} taille={0.9} />
          ) : (
            <Fougere taille={0.9} variante={k} />
          )}
        </group>
      )}
      {genre && (
        <mesh
          name={`case-${k}`}
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          position={[0, DESSUS, 0]}
          scale={[1, 0.3, 1]}
          onPointerDown={(ev) => {
            ev.stopPropagation();
            onTourner(k);
          }}
        />
      )}
    </group>
  );
}

/** Le bout de canal qui entre dans la fleur : mouillé quand tout est relié. */
function Sortie({
  etat,
  p,
}: {
  etat: RefObject<EtatArbre>;
  p: readonly [number, number];
}): JSX.Element {
  const eau = useRef<Mesh>(null);
  useFrame(() => {
    if (eau.current) eau.current.visible = arbreRelie(etat.current);
  });
  return (
    <group position={[p[0], DESSUS - 0.01, p[1]]} scale={[1, 1, 0.72]}>
      <mesh geometry={GEO_CANAL.droit.fond} material={mat(T.creuxCanal)} />
      <mesh
        ref={eau}
        geometry={GEO_CANAL.droit.fond}
        material={matEau()}
        position={[0, 0.02, 0]}
        visible={false}
      />
      <mesh geometry={GEO_CANAL.droit.bords} material={matPelage(T.feuilles[2], T.mousseClaire)} />
    </group>
  );
}

/** La fleur géante sur sa souche : chaque jardin arrosé l'ouvre un peu plus. */
function GrandeFleur({
  etat,
  tableau,
  immobile,
}: {
  etat: RefObject<EtatArbre>;
  tableau: number;
  immobile: boolean;
}): JSX.Element {
  const petales = useRef<Group>(null);
  const lueur = useRef<Group>(null);
  const total = GRAND_ARBRE.tableaux.length;
  const ouverture = useRef(tableau / total);
  useFrame(({ clock }, dt) => {
    const e = etat.current;
    const bu = e.pause > 0 || e.fin ? 1 : 0;
    ouverture.current += ((e.tableau + bu) / total - ouverture.current) * Math.min(1, dt * 3);
    const o = ouverture.current;
    petales.current?.children.forEach((g) => {
      const bras = g.children[0]!;
      bras.rotation.z = 1.42 - o * 1.25 + (immobile ? 0 : Math.sin(clock.elapsedTime * 1.4) * 0.02);
    });
    lueur.current?.scale.setScalar(0.2 + o * 1.1);
  });
  return (
    <group scale={1.15}>
      <mesh
        geometry={GEO.pot}
        material={matPelage(T.tronc, T.ecorce)}
        position={[0, 0.2, 0]}
        rotation={[Math.PI, 0, 0]}
        scale={[1.15, 0.5, 1.15]}
      />
      <group ref={lueur} position={[0, 0.5, 0]}>
        <LueurSol taille={3} opacite={0.9} couleur={T.lueur} />
      </group>
      <group ref={petales} position={[0, 0.48, 0]}>
        {Array.from({ length: 10 }, (_, k) => (
          <group key={k} rotation={[0, (k / 10) * Math.PI * 2, 0]}>
            <group position={[0.15, 0, 0]}>
              <mesh
                geometry={GEO.boule}
                material={matPelage(T.roses[k % 2]!, '#ffffff')}
                position={[0.4, 0.02 + (k % 2) * 0.05, 0]}
                scale={[0.92, 0.1, k % 2 ? 0.4 : 0.5]}
              />
            </group>
          </group>
        ))}
      </group>
      <mesh
        geometry={GEO.boule}
        material={matPelage(T.coeur, '#fff3c4')}
        position={[0, 0.6, 0]}
        scale={[0.42, 0.34, 0.42]}
      />
    </group>
  );
}

/** Le tour du jardin : cadre de bois, palmiers, fougères, fleurs. */
const Decor = memo(function Decor({
  colonnes,
  rangees,
}: {
  colonnes: number;
  rangees: number;
}): JSX.Element {
  const l = colonnes / 2;
  const h = rangees / 2;
  return (
    <Fige>
      <group>
        <mesh
          geometry={boite(colonnes + 0.35, 0.2, rangees + 0.35, 0.09)}
          material={matPelage(T.tronc, T.ecorce)}
          position={[0, 0.08, 0]}
          receiveShadow
        />
        {(
          [
            [-l - 1.3, -h - 1.2, 'palmier', 1.1],
            [l + 1.4, -h - 1, 'palmier', 1],
            [-l - 0.75, -h + 0.6, 'fleur', 0.5],
            [l + 0.75, 0.4, 'fougere', 0.6],
            [-l - 0.8, 1, 'feuilles', 0.6],
            [l + 0.75, h - 0.6, 'fleur', 0.45],
            [-l - 0.7, h, 'fougere', 0.6],
            [l + 0.9, h + 1.9, 'feuilles', 0.8],
            [-l - 0.8, h + 2, 'fleur', 0.5],
            // De quoi voir sur les côtés d'une tablette.
            [-l - 3, -h + 1.5, 'feuilles', 1.1],
            [l + 3.2, -h + 1.2, 'fougere', 1.1],
            [-l - 4.6, -h - 0.4, 'palmier', 1.3],
            [l + 4.9, -h + 0.2, 'palmier', 1.25],
            [-l - 2.6, h - 0.8, 'palmier', 1],
            [l + 3, h - 0.2, 'palmier', 1.1],
            [-l - 4.9, h + 0.4, 'feuilles', 1.2],
            [l + 5.2, h + 1, 'fougere', 1.2],
            [-l - 5.8, 0.4, 'fougere', 1.2],
            [l + 6, -0.6, 'feuilles', 1.2],
            [-l - 2.9, h + 2.4, 'fougere', 1],
            [l + 3.2, h + 2.6, 'fleur', 0.8],
            [-l - 3.7, 0, 'fleur', 0.8],
            [l + 4, 0.6, 'fleur', 0.7],
          ] as const
        ).map(([a, b, genre, s], k) => (
          <group key={k} position={[a, 0, b]} rotation={[0, k * 1.1, 0]}>
            {genre === 'palmier' ? (
              <Palmier palette={PALETTE} taille={s} variante={k} />
            ) : genre === 'fougere' ? (
              <Fougere taille={s} variante={k} />
            ) : genre === 'feuilles' ? (
              <GrandesFeuilles taille={s} variante={k} />
            ) : (
              <FleurGeante couleur={k % 4 ? T.jaune : T.roses[0]} taille={s} />
            )}
          </group>
        ))}
      </group>
    </Fige>
  );
});
