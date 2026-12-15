import { useEffect, type JSX } from 'react';
import type { ObjetId } from '@foliii/content';
import { Modele, prechargerModele, type NomModele } from './Modele';
import { ObjetPose } from './Placement3D';
import {
  CONSTRUCTIONS,
  REGLAGES,
  empriseConstruction,
  modelesAPrecharger,
  ombreConstruction,
  type ConstructionId,
} from './constructionsScene';
import { boite, matPelage } from './partage';
import type { Palette } from './palettes';
import type { DeplacementEnScene, PlacementEnScene } from './placementScene';

/** Coussin de feutrine bas qui tient la place pendant le chargement du modèle (ou s'il manque). */
function ConstructionCode({ id, palette }: { id: ConstructionId; palette: Palette }): JSX.Element {
  const { largeur, profondeur } = empriseConstruction(id);
  const m = palette.marche;
  const l = largeur - 2 * REGLAGES[id].marge;
  const p = profondeur - 2 * REGLAGES[id].marge;
  return (
    <mesh
      geometry={boite(l, 0.16, p, 0.07, 3)}
      material={matPelage(m.tapis, m.lait)}
      position={[0, 0.08, 0]}
      receiveShadow
    />
  );
}

/** Une construction posée, à la rotation 0 : son modèle Meshy remplit son emprise. */
export function Construction({
  id,
  palette,
}: {
  id: ConstructionId;
  palette: Palette;
}): JSX.Element {
  const r = REGLAGES[id];
  const { largeur, profondeur } = empriseConstruction(id);
  const modele = (
    <Modele
      nom={r.modele}
      taille={1}
      ombre={false}
      emprise={{
        largeur,
        profondeur,
        marge: r.marge,
        hauteurMax: r.hauteurMax,
        etirementMax: r.etirementMax,
      }}
      secours={<ConstructionCode id={id} palette={palette} />}
    />
  );
  return r.tourne ? <group rotation={[0, r.tourne, 0]}>{modele}</group> : modele;
}

/**
 * Les constructions de J6 présentes dans la ferme, chacune à sa pose (`ObjetPose` : coin,
 * rotation, soulevée pendant un déplacement, ombre douce au sol, `objet-<id>` pour le geste de
 * déplacement). Pas d'ombre en direct (jeu léger). Les modèles des constructions achetables
 * (`achetables`) se téléchargent après la première image, pour apparaître tout de suite à l'achat.
 */
export function Constructions({
  palette,
  placement,
  deplacement,
  mouvementReduit,
  achetables = [],
}: {
  palette: Palette;
  placement: PlacementEnScene;
  deplacement?: DeplacementEnScene | null | undefined;
  mouvementReduit?: boolean | undefined;
  achetables?: readonly ObjetId[] | undefined;
}): JSX.Element {
  const cleAchetables = modelesAPrecharger([], achetables).join(',');
  useEffect(() => {
    if (cleAchetables === '') return;
    // Après la première image (et quand le navigateur souffle) : rien ne retarde l'ouverture.
    const charger = () => {
      for (const nom of cleAchetables.split(',') as NomModele[]) prechargerModele(nom);
    };
    const t = window.setTimeout(charger, 1500);
    return () => window.clearTimeout(t);
  }, [cleAchetables]);
  const commun = { palette, placement, deplacement, mouvementReduit };
  return (
    <group name="constructions">
      {CONSTRUCTIONS.filter((id) => placement.presents.includes(id)).map((id) => (
        <ObjetPose
          key={id}
          objet={id}
          ombre={ombreConstruction(id)}
          opaciteOmbre={REGLAGES[id].ombre}
          {...commun}
        >
          <Construction id={id} palette={palette} />
        </ObjetPose>
      ))}
    </group>
  );
}
