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
  LaveVivante,
  LueurSol,
  MareLave,
  PetitVolcan,
  RocherBasalte,
} from '../DecorVolcan';
import { Fige } from '../Fige';
import type { MondeForet } from '../Foret';
import { PALETTES, TEINTES_VOLCAN, type Palette } from '../palettes';
import { ILE_MONDE, PLAN_VOLCAN, centreBrique, centreCase, type PlanMonde } from './planMonde';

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
      <LaveVivante immobile={immobile} />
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

const LueurBraise = () => <LueurSol taille={2.6} opacite={0.55} />;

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
};
