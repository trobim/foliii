/** Le fond commun aux jeux de l'Espace : ciel étoilé, damier dans la brume, lumière, poussière. */
import { memo, useMemo, type JSX, type RefObject } from 'react';
import type { Vector3 } from 'three';
import { Ciel } from '../../scene/Ciel';
import { ArbreBoule, Cratere, Cristaux, Etoile, Flotte, Planete } from '../../scene/DecorEspace';
import { Etincelles } from '../../scene/DecorVolcan';
import { Fige } from '../../scene/Fige';
import { PreSansFin } from '../../scene/Horizon';
import { PALETTES, TEINTES_ESPACE as T } from '../../scene/palettes';
import { ileSimple } from '../../scene/plan';
import { Soleil } from '../../scene/Prairie';
import { RenduMaquette } from '../../scene/RenduMaquette';

export const PALETTE = PALETTES.espace;
const CENTRE = [0, 0] as const;

export function FondEspace({
  immobile,
  centre,
}: {
  immobile: boolean;
  /** Où l'air est clair, pour un jeu qui avance. */
  centre?: RefObject<Vector3> | undefined;
}): JSX.Element {
  const { ile, ombres } = useMemo(
    () => ({
      ile: ileSimple({ xMin: -4, xMax: 4, zMin: -4, zMax: 4 }),
      ombres: ileSimple({ xMin: -8, xMax: 8, zMin: -8, zMax: 8 }),
    }),
    [],
  );
  return (
    <>
      <Ciel palette={PALETTE} />
      <RenduMaquette palette={PALETTE} flou={0} {...(centre && { centre })} />
      <hemisphereLight args={[PALETTE.lumiere.ciel, PALETTE.lumiere.sol, 1.7]} />
      <Soleil palette={PALETTE} ile={ombres} decalage={{ x: 0, z: 0 }} />
      <PreSansFin
        ile={ile}
        teintes={PALETTE.sol.tuiles.herbe}
        brume={PALETTE.ambiance.brume}
        trou={false}
      />
      <Etincelles centre={CENTRE} rayon={7} haut={13} couleur={T.etincelle} immobile={immobile} />
    </>
  );
}

export type ElementSol = readonly [
  genre: 'arbre' | 'etoile' | 'cristal' | 'cratere' | 'astre',
  x: number,
  z: number,
  taille: number,
];

/** Le bord du chemin : arbres ronds, étoiles, cristaux et cratères, posés une fois pour toutes. */
export const DecorSol = memo(function DecorSol({
  elements,
}: {
  elements: readonly ElementSol[];
}): JSX.Element {
  return (
    <Fige>
      <group>
        {elements.map(([genre, x, z, taille], k) => (
          <group key={k} position={[x, 0, z]} rotation={[0, Math.sin(k * 2.3) * 0.5, 0]}>
            {genre === 'arbre' ? (
              <ArbreBoule palette={PALETTE} taille={taille} variante={k} />
            ) : genre === 'etoile' ? (
              <ArbreBoule palette={PALETTE} taille={taille} variante={k} etoile />
            ) : genre === 'cristal' ? (
              <Cristaux couleur={T.cristaux[k % T.cristaux.length]!} taille={taille} />
            ) : genre === 'astre' ? (
              <group position={[0, taille * 0.7, 0]} rotation={[-0.25, 0, 0.15]}>
                <Etoile couleur={T.etoiles[k % T.etoiles.length]!} taille={taille} />
              </group>
            ) : (
              <Cratere taille={taille} />
            )}
          </group>
        ))}
      </group>
    </Fige>
  );
});

/** Planètes et étoiles qui flottent au fond du ciel (x, y, z, taille, variante ; −1 : étoile). */
export function Flottants({
  liste,
  immobile,
}: {
  liste: ReadonlyArray<readonly [number, number, number, number, number]>;
  immobile: boolean;
}): JSX.Element {
  return (
    <>
      {liste.map(([x, y, z, taille, variante], k) => (
        <Flotte key={k} p={[x, y, z]} phase={k * 1.9} immobile={immobile}>
          {variante < 0 ? (
            <Etoile couleur={T.etoiles[k % T.etoiles.length]!} taille={taille} />
          ) : (
            <Planete variante={variante} taille={taille} />
          )}
        </Flotte>
      ))}
    </>
  );
}
