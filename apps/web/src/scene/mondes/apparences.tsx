/**
 * Ce que chaque monde apporte à la scène commune (SceneMonde.tsx) : son plan, sa palette, sa
 * forêt, son décor et le dessin de sa jauge. Un nouveau monde = une entrée de plus ici.
 */
import type { ComponentType } from 'react';
import type { MondeAventureId } from '@foliii/content';
import {
  ArbreBraise,
  Bulles,
  CratereMimou,
  Etincelles,
  MareLave,
  PetitVolcan,
  RocherBasalte,
} from '../DecorVolcan';
import { LiquideVivant, LueurSol } from '../liquide';
import {
  Cascade,
  FleurGeante,
  Fougere,
  Galets,
  GrandArbre,
  GrandesFeuilles,
  MareEau,
  Palmier,
  Papillons,
} from '../DecorJungle';
import {
  ArbreBoule,
  Cratere,
  Cristaux,
  Etoile,
  Flotte,
  Fusee,
  MarePoussiere,
  Planete,
} from '../DecorEspace';
import { Fige } from '../Fige';
import type { MondeForet } from '../Foret';
import {
  PALETTES,
  TEINTES_ESPACE,
  TEINTES_JUNGLE,
  TEINTES_VOLCAN,
  type Palette,
} from '../palettes';
import {
  ILE_MONDE,
  PLAN_ESPACE,
  PLAN_JUNGLE,
  PLAN_VOLCAN,
  centreBrique,
  centreCase,
  type PlanMonde,
} from './planMonde';

export interface ApparenceMonde {
  plan: PlanMonde;
  palette: Palette;
  foret: MondeForet;
  /** Les deux teintes du sol, et la couleur de ses joints lumineux s'il en a. */
  sol: readonly [string, string];
  joint?: string;
  /** Tout ce qui est propre à ce monde, sauf le repaire du héros. */
  Decor: ComponentType<{ palette: Palette; immobile: boolean }>;
  Repaire: ComponentType<{ palette: Palette; ouvert: boolean; immobile: boolean }>;
  /** Sous chaque sauvage (une lueur…). */
  SousSauvage?: ComponentType;
  /** Couleur d'un point de confiance gagné, et son dessin (centré, rayon 1). */
  jauge: { couleur: string; tracer: (ctx: CanvasRenderingContext2D) => void };
}

const BULLES_MARE = [
  [0.2, 0.06, -0.9],
  [1.5, 0.06, -0.2],
  [2.6, 0.06, -1.0],
  [2.9, 0.06, 0.1],
  [0.6, 0.06, 0.2],
] as const;

/** Les petits volcans, dans la forêt, de chaque côté (la vue tourne). */
const VOLCANS = [
  [-9.5, -6, 2.1, 0.9],
  [4.5, -11.5, 2.3, 0.1],
  [12.5, 6, 1.9, -1.5],
  [-3, 12.8, 1.8, 2.8],
] as const;

function DecorVolcan({ palette, immobile }: { palette: Palette; immobile: boolean }) {
  const { mare, arbres, rochers } = PLAN_VOLCAN;
  const [mx, mz] = centreBrique(mare);
  return (
    <>
      <LiquideVivant immobile={immobile} />
      <group position={[mx, 0, mz]}>
        <MareLave largeur={mare.largeur} profondeur={mare.profondeur} rayon={1.1} />
      </group>
      <Bulles places={BULLES_MARE} immobile={immobile} />
      <Fige>
        <group>
          {arbres.map((a, k) => {
            const [x, z] = centreCase(a.i, a.j);
            return (
              <group key={`a${k}`} position={[x, 0, z]} rotation={[0, a.tour, 0]}>
                <ArbreBraise palette={palette} taille={a.taille} variante={k} />
              </group>
            );
          })}
          {rochers.map((r, k) => {
            const [x, z] = centreCase(r.i, r.j);
            return (
              <group key={`r${k}`} position={[x, 0, z]} rotation={[0, r.tour, 0]}>
                <RocherBasalte palette={palette} taille={r.taille} />
              </group>
            );
          })}
        </group>
      </Fige>
      {VOLCANS.map(([x, z, taille, tour], k) => (
        <group
          key={k}
          position={[ILE_MONDE.centreX + x, 0, ILE_MONDE.centreZ + z]}
          rotation={[0, tour, 0]}
        >
          <PetitVolcan palette={palette} taille={taille} immobile={immobile} />
        </group>
      ))}
      <Etincelles immobile={immobile} />
    </>
  );
}

/** Une flamme ronde : la goutte et sa petite mèche. */
function flamme(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(0.1, -1);
  ctx.bezierCurveTo(0.2, -0.45, 0.85, -0.2, 0.78, 0.35);
  ctx.bezierCurveTo(0.72, 0.8, 0.35, 1, 0, 1);
  ctx.bezierCurveTo(-0.4, 1, -0.78, 0.75, -0.78, 0.3);
  ctx.bezierCurveTo(-0.78, 0, -0.55, -0.15, -0.45, -0.4);
  ctx.bezierCurveTo(-0.3, -0.2, -0.2, -0.15, -0.12, -0.25);
  ctx.bezierCurveTo(-0.02, -0.45, -0.05, -0.75, 0.1, -1);
  ctx.fill();
}

/** Fougères, grandes feuilles et fleurs, au bord de la clairière du Val Liane. */
const PLANTES = [
  ['fougere', -5.2, 1.6, 1],
  ['feuilles', -5.6, -2.2, 0.9],
  ['fleur', -4.7, 3.4, 0.7],
  ['feuilles', 2.4, -5.4, 0.8],
  ['fougere', 6.9, -4.2, 1],
  ['fleur', 4.4, -4.9, 0.75],
  ['fougere', 7.2, 3.2, 0.9],
  ['feuilles', 6.8, 6.7, 0.85],
  ['fleur', 7.1, 4.7, 0.65],
  ['fougere', -1.5, 7.1, 0.9],
  ['fleur', -3.4, 6.9, 0.7],
] as const;

function DecorJungle({ palette, immobile }: { palette: Palette; immobile: boolean }) {
  const { mare, arbres, rochers } = PLAN_JUNGLE;
  const [mx, mz] = centreBrique(mare);
  const [cx, cz] = centreCase(rochers[0]!.i, rochers[0]!.j);
  return (
    <>
      <LiquideVivant immobile={immobile} />
      <group position={[mx, 0, mz]}>
        <MareEau largeur={mare.largeur} profondeur={mare.profondeur} rayon={1.2} />
      </group>
      <group position={[cx + 0.5, 0, cz + 0.1]}>
        <Cascade palette={palette} taille={1.1} immobile={immobile} />
      </group>
      <Fige>
        <group>
          {arbres.map((a, k) => {
            const [x, z] = centreCase(a.i, a.j);
            return (
              <group key={`a${k}`} position={[x, 0, z]} rotation={[0, a.tour, 0]}>
                <Palmier palette={palette} taille={a.taille} variante={k} />
              </group>
            );
          })}
          {rochers.slice(2).map((r, k) => {
            const [x, z] = centreCase(r.i, r.j);
            return (
              <group key={`r${k}`} position={[x, 0, z]} rotation={[0, r.tour, 0]}>
                <Galets palette={palette} taille={r.taille} />
              </group>
            );
          })}
          {PLANTES.map(([genre, x, z, taille], k) => (
            <group key={`p${k}`} position={[x, 0, z]} rotation={[0, k * 1.3, 0]}>
              {genre === 'fougere' ? (
                <Fougere taille={taille} variante={k} />
              ) : genre === 'feuilles' ? (
                <GrandesFeuilles taille={taille} variante={k} />
              ) : (
                <FleurGeante
                  couleur={k % 2 ? TEINTES_JUNGLE.jaune : TEINTES_JUNGLE.roses[0]}
                  taille={taille}
                />
              )}
            </group>
          ))}
        </group>
      </Fige>
      <Papillons centre={[ILE_MONDE.centreX, ILE_MONDE.centreZ]} immobile={immobile} />
      <Etincelles couleur={TEINTES_JUNGLE.pollen} immobile={immobile} />
    </>
  );
}

/** Une feuille ronde, sa pointe en haut et sa nervure. */
function feuille(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(0.55, -0.95);
  ctx.bezierCurveTo(0.95, 0.1, 0.55, 0.95, -0.2, 0.85);
  ctx.bezierCurveTo(-1, 0.7, -0.95, -0.25, -0.35, -0.5);
  ctx.bezierCurveTo(0, -0.65, 0.3, -0.65, 0.55, -0.95);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.3, -0.35);
  ctx.quadraticCurveTo(0, 0.2, -0.5, 0.55);
  ctx.stroke();
}

/** Petits cratères, cristaux et étoiles au bord de la Baie des Comètes. */
const DETAILS_ESPACE = [
  ['cratere', -2.6, -0.6, 0.8],
  ['cristal', -5.3, 2.2, 1],
  ['etoile', -4.9, -2.4, 0.5],
  ['cristal', 2.6, -5.2, 0.9],
  ['cratere', 4.4, -1.9, 1],
  ['etoile', 6.9, -4, 0.55],
  ['cristal', 7.1, 3, 1.1],
  ['etoile', 6.7, 6.4, 0.6],
  ['cratere', 3.3, 6.2, 0.7],
  ['cristal', -1.6, 7, 0.9],
  ['etoile', -3.6, 6.6, 0.5],
] as const;

/** Planètes et étoiles qui flottent dans la forêt, de chaque côté (la vue tourne). */
const FLOTTANTS = [
  [-8.6, 3.2, -5, 0.85, 1],
  [3.5, 3.6, -10, 1.1, 0],
  [10.2, 3.1, 4.2, 0.8, 2],
  [-4.5, 3, 10.4, 0.75, 3],
  [9.5, 3.8, -7.5, 0.7, 4],
] as const;

function DecorEspace({ palette, immobile }: { palette: Palette; immobile: boolean }) {
  const { mare, arbres, rochers } = PLAN_ESPACE;
  const [mx, mz] = centreBrique(mare);
  const T = TEINTES_ESPACE;
  return (
    <>
      <LiquideVivant immobile={immobile} />
      <group position={[mx, 0, mz]}>
        <MarePoussiere largeur={mare.largeur} profondeur={mare.profondeur} immobile={immobile} />
      </group>
      <Fige>
        <group>
          {arbres.map((a, k) => {
            const [x, z] = centreCase(a.i, a.j);
            return (
              <group key={`a${k}`} position={[x, 0, z]} rotation={[0, a.tour, 0]}>
                <ArbreBoule palette={palette} taille={a.taille} variante={k} />
              </group>
            );
          })}
          {rochers.map((r, k) => {
            const [x, z] = centreCase(r.i, r.j);
            return (
              <group key={`r${k}`} position={[x, 0, z]} rotation={[0, r.tour, 0]}>
                <Cristaux couleur={T.cristaux[k % T.cristaux.length]!} taille={r.taille} />
              </group>
            );
          })}
          {DETAILS_ESPACE.map(([genre, x, z, taille], k) => (
            <group key={`d${k}`} position={[x, 0, z]} rotation={[0, k * 1.3, 0]}>
              {genre === 'cratere' ? (
                <Cratere taille={taille} />
              ) : genre === 'cristal' ? (
                <Cristaux couleur={T.cristaux[k % T.cristaux.length]!} taille={taille} />
              ) : (
                <group position={[0, taille * 0.75, 0]} rotation={[-0.3, 0, 0.1]}>
                  <Etoile couleur={T.etoiles[k % T.etoiles.length]!} taille={taille} />
                </group>
              )}
            </group>
          ))}
        </group>
      </Fige>
      {FLOTTANTS.map(([x, y, z, taille, variante], k) => (
        <Flotte
          key={k}
          p={[ILE_MONDE.centreX + x, y, ILE_MONDE.centreZ + z]}
          phase={k * 1.7}
          immobile={immobile}
        >
          <Planete variante={variante} taille={taille} incline={-0.35} />
        </Flotte>
      ))}
      <Etincelles couleur={T.etincelle} immobile={immobile} />
    </>
  );
}

/** Une étoile à cinq branches rondes. */
function etoile(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 ? 0.45 : 0.9;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.25;
  ctx.strokeStyle = ctx.fillStyle;
  ctx.stroke();
  ctx.fill();
}

const LueurBraise = () => <LueurSol couleur={TEINTES_VOLCAN.lave} taille={2.6} opacite={0.55} />;
/** Une tache de soleil : la Liane, verte sur le vert, se remarque. */
const LueurLiane = () => <LueurSol couleur="#fff6b8" taille={3} opacite={0.75} />;

export const APPARENCES: Readonly<Record<MondeAventureId, ApparenceMonde>> = {
  volcan: {
    plan: PLAN_VOLCAN,
    palette: PALETTES.volcan,
    foret: 'volcan',
    sol: PALETTES.volcan.sol.tuiles.roche,
    joint: TEINTES_VOLCAN.joint,
    Decor: DecorVolcan,
    Repaire: CratereMimou,
    SousSauvage: LueurBraise,
    jauge: { couleur: TEINTES_VOLCAN.lave, tracer: flamme },
  },
  jungle: {
    plan: PLAN_JUNGLE,
    palette: PALETTES.jungle,
    foret: 'jungle',
    sol: PALETTES.jungle.sol.tuiles.herbe,
    Decor: DecorJungle,
    Repaire: GrandArbre,
    SousSauvage: LueurLiane,
    jauge: { couleur: '#6bb84a', tracer: feuille },
  },
  espace: {
    plan: PLAN_ESPACE,
    palette: PALETTES.espace,
    foret: 'espace',
    sol: PALETTES.espace.sol.tuiles.herbe,
    Decor: DecorEspace,
    Repaire: Fusee,
    jauge: { couleur: '#f2b632', tracer: etoile },
  },
};
