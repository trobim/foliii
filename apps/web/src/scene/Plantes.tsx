import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { Color, MeshStandardMaterial, Object3D, type InstancedMesh } from 'three';
import { GEO_CHAPEAU, GEO_TOUFFE, POIS, materiauHerbeHaute } from './Ambiance';
import { Fige } from './Fige';
import { ObjetPose } from './Placement3D';
import { Bloc, GEO, mat } from './partage';
import type { Palette } from './palettes';
import type { DeplacementEnScene, PlacementEnScene } from './placementScene';
import { useTaille } from './planContexte';
import { estPlante } from '@foliii/content';
import { useObjetsFretillants } from './fretille';
import {
  champignonsDe,
  dessinsPlantes,
  planteDe,
  planteSoulevee,
  type DessinPlante,
} from './plantesScene';

/*
 * Les petites plantes du décor, déplaçables (« tout se déplace », Fabio, 19 décembre 2026) :
 * fleurs sur leur coussin de mousse, gros buissons ronds (pompons de feutre de l'herbe haute, en
 * plus grand), familles de champignons à pois. Même dessin que le décor d'avant.
 *
 * Jeu léger : les plantes posées sont dessinées en lots (fleurs fusionnées dans un `Fige`,
 * buissons et champignons en instances), refaits seulement quand une plante change de case. Seule
 * la plante qu'on déplace est dessinée à part, dans un `ObjetPose` (elle se soulève, suit le doigt
 * et tourne). Pour la prendre au doigt, la case sous le doigt suffit (GestePlacement) : pas de
 * zone d'appui en plus.
 */

/** Une fleur à l'origine : coussin de mousse en trois boules, couronne de pétales, cœur jaune. */
function Fleur({ palette, graine }: { palette: Palette; graine: number }): JSX.Element {
  const fleurs = palette.deco.fleurs;
  return (
    <group rotation={[0, graine * 1.3, 0]}>
      {[-1, 0, 1].map((b) => (
        <Bloc
          key={b}
          g="bille"
          c={palette.deco.touffe}
          p={[0.15 + b * 0.07, 0.05, 0.06 - b * 0.04]}
          s={[0.13, 0.11 - Math.abs(b) * 0.02, 0.13]}
        />
      ))}
      <Bloc
        g="corolle"
        c={fleurs[graine % fleurs.length] ?? palette.deco.touffe}
        p={[0, 0.1, 0]}
        s={[0.3, 0.3, 0.3]}
      />
      <Bloc g="bille" c={palette.repas.foinClair} p={[0, 0.11, 0]} s={[0.08, 0.05, 0.08]} />
    </group>
  );
}

/** Les fleurs de la liste, chacune à sa place (à poser dans un `Fige`, ou seule dans ObjetPose). */
function Fleurs({
  palette,
  liste,
}: {
  palette: Palette;
  liste: readonly DessinPlante[];
}): JSX.Element {
  return (
    <group name="fleurs">
      {liste.map((d) => (
        <group key={d.id} position={[d.x, 0, d.z]} rotation={[0, d.angle, 0]}>
          <Fleur palette={palette} graine={d.graine} />
        </group>
      ))}
    </group>
  );
}

/** Les gros buissons ronds de la liste, en un seul maillage instancié (matériau de l'herbe haute). */
function Buissons({
  palette,
  liste,
}: {
  palette: Palette;
  liste: readonly DessinPlante[];
}): JSX.Element | null {
  const ref = useRef<InstancedMesh>(null);
  const teintes = palette.ambiance.herbeHaute;
  const materiau = materiauHerbeHaute(palette);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    const c = new Color();
    liste.forEach((d, k) => {
      const t = d.taille * 3.2;
      o.position.set(d.x, 0, d.z);
      o.rotation.set(0, d.graine * 1.7 + d.angle, 0);
      o.scale.set(t, t * 0.9, t);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
      m.setColorAt(k, c.set(teintes[d.graine % teintes.length] ?? '#7fb83a'));
    });
    m.count = liste.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [liste, teintes]);
  if (liste.length === 0) return null;
  return (
    <instancedMesh
      // Autant d'instances que de buissons : un nouveau maillage si leur nombre change.
      key={liste.length}
      ref={ref}
      args={[GEO_TOUFFE, materiau, liste.length]}
      // Géométrie et matière partagées : ne pas les libérer au démontage.
      dispose={null}
      castShadow
      receiveShadow
      raycast={() => null}
    />
  );
}

/** Les familles de champignons de la liste : pieds, chapeaux et pois, trois maillages instanciés. */
function Champignons({
  palette,
  liste,
}: {
  palette: Palette;
  liste: readonly DessinPlante[];
}): JSX.Element | null {
  const refPieds = useRef<InstancedMesh>(null);
  const refChapeaux = useRef<InstancedMesh>(null);
  const refPois = useRef<InstancedMesh>(null);
  const a = palette.ambiance;
  const champignons = useMemo(() => liste.flatMap((d) => champignonsDe(d)), [liste]);
  const matChapeaux = useMemo(() => new MeshStandardMaterial({ roughness: 0.75 }), []);
  useEffect(() => () => matChapeaux.dispose(), [matChapeaux]);

  useLayoutEffect(() => {
    const pieds = refPieds.current;
    const chapeaux = refChapeaux.current;
    const pois = refPois.current;
    if (!pieds || !chapeaux || !pois) return;
    const o = new Object3D();
    const c = new Color();
    let n = 0;
    champignons.forEach((ch, k) => {
      const t = ch.taille;
      const hPied = 0.17 * t;
      const rChapeau = 0.15 * t;
      // Pied : petit cylindre dodu.
      o.position.set(ch.x, hPied / 2, ch.z);
      o.rotation.set(ch.penche, ch.angle, 0);
      o.scale.set(0.075 * t, hPied, 0.075 * t);
      o.updateMatrix();
      pieds.setMatrixAt(k, o.matrix);
      // Chapeau : demi-boule aplatie posée sur le pied.
      o.position.set(ch.x, hPied * 0.92, ch.z);
      o.scale.set(rChapeau * 2, rChapeau * 1.25, rChapeau * 2);
      o.updateMatrix();
      chapeaux.setMatrixAt(k, o.matrix);
      chapeaux.setColorAt(
        k,
        c.set(a.champignon.chapeau[ch.teinte % a.champignon.chapeau.length] ?? '#e8564a'),
      );
      // Pois blancs sur le dessus du chapeau.
      for (const [ang, haut] of POIS) {
        const r = rChapeau * Math.sin(haut) * 0.98;
        const y = hPied * 0.92 + rChapeau * 0.62 * Math.cos(haut);
        o.position.set(ch.x + Math.cos(ang + ch.angle) * r, y, ch.z + Math.sin(ang + ch.angle) * r);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(0.045 * t);
        o.updateMatrix();
        pois.setMatrixAt(n++, o.matrix);
      }
    });
    for (const m of [pieds, chapeaux]) m.count = champignons.length;
    pois.count = n;
    pieds.instanceMatrix.needsUpdate = true;
    chapeaux.instanceMatrix.needsUpdate = true;
    if (chapeaux.instanceColor) chapeaux.instanceColor.needsUpdate = true;
    pois.instanceMatrix.needsUpdate = true;
  }, [a, champignons]);

  if (champignons.length === 0) return null;
  const nb = champignons.length;
  return (
    <group key={nb} raycast={() => null} dispose={null}>
      <instancedMesh
        ref={refPieds}
        args={[GEO.cylindre, mat(a.champignon.pied), nb]}
        receiveShadow
        raycast={() => null}
      />
      <instancedMesh
        ref={refChapeaux}
        args={[GEO_CHAPEAU, matChapeaux, nb]}
        receiveShadow
        raycast={() => null}
      />
      <instancedMesh
        ref={refPois}
        args={[GEO.bille, mat(a.champignon.points), nb * POIS.length]}
        raycast={() => null}
      />
    </group>
  );
}

/** Les plantes d'une liste, par genre. */
function Lot({
  palette,
  liste,
  fige,
}: {
  palette: Palette;
  liste: readonly DessinPlante[];
  /** Fusionner les fleurs (plantes posées) ; pas pour la plante soulevée. */
  fige: boolean;
}): JSX.Element {
  const fleurs = liste.filter((d) => d.genre === 'fleur');
  const cle = fleurs.map((d) => `${d.id}:${d.x.toFixed(3)},${d.z.toFixed(3)},${d.angle}`).join(';');
  return (
    <>
      {fige ? (
        <Fige key={cle}>
          <Fleurs palette={palette} liste={fleurs} />
        </Fige>
      ) : (
        <Fleurs palette={palette} liste={fleurs} />
      )}
      <Buissons palette={palette} liste={liste.filter((d) => d.genre === 'buisson')} />
      <Champignons palette={palette} liste={liste.filter((d) => d.genre === 'champignons')} />
    </>
  );
}

/** Taille de l'ombre douce sous une plante soulevée, selon son genre. */
const OMBRE: Record<DessinPlante['genre'], readonly [number, number]> = {
  fleur: [0.55, 0.55],
  buisson: [0.8, 0.8],
  champignons: [0.5, 0.5],
};

/**
 * Toutes les petites plantes présentes, à leur case (`placement`). Pendant le déplacement d'une
 * plante, elle quitte le lot et se soulève (ObjetPose, `objet-<id>`).
 */
export function Plantes({
  palette,
  placement,
  deplacement,
  mouvementReduit,
}: {
  palette: Palette;
  placement: PlacementEnScene;
  deplacement?: DeplacementEnScene | null | undefined;
  mouvementReduit?: boolean | undefined;
}): JSX.Element {
  const taille = useTaille();
  // Une plante touchée (toucher court) quitte le lot le temps de frétiller.
  const fretillantes = useObjetsFretillants();
  const soulevee =
    planteSoulevee(deplacement) ??
    fretillantes.find((o) => placement.presents.includes(o) && estPlante(o)) ??
    null;
  const cle = `${taille}|${soulevee ?? ''}|${placement.presents.join(',')}|${JSON.stringify(
    placement.disposition,
  )}`;
  // Mêmes listes tant que les cases ne changent pas (les lots ne sont pas refaits à chaque image).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const posees = useMemo(() => dessinsPlantes(placement, taille, soulevee), [cle]);
  const plante = soulevee ? planteDe(soulevee) : undefined;
  const seule = useMemo<DessinPlante[]>(
    () =>
      soulevee && plante
        ? [
            {
              id: soulevee,
              genre: plante.genre,
              x: plante.decalage.x,
              z: plante.decalage.z,
              angle: 0,
              taille: plante.taille,
              graine: plante.graine,
            },
          ]
        : [],
    [soulevee, plante],
  );
  return (
    <group name="plantes">
      <Lot palette={palette} liste={posees} fige />
      {soulevee && plante && (
        <ObjetPose
          objet={soulevee}
          ombre={OMBRE[plante.genre]}
          palette={palette}
          placement={placement}
          deplacement={deplacement}
          mouvementReduit={mouvementReduit}
        >
          <Lot palette={palette} liste={seule} fige={false} />
        </ObjetPose>
      )}
    </group>
  );
}
