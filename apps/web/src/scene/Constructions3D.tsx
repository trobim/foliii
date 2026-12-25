import { useEffect, type JSX, type RefObject } from 'react';
import type { ObjetId } from '@foliii/content';
import { Modele, prechargerModele, type NomModele } from './Modele';
import { ObjetPose } from './Placement3D';
import {
  CONSTRUCTIONS,
  REGLAGES,
  empriseConstruction,
  estGrandObjet,
  modelesAPrecharger,
  ombreConstruction,
  type ConstructionMeshyId,
} from './constructionsScene';
import { GrandObjet } from './GrandsObjets3D';
import type { SerreEnScene } from './marcheScene';
import { boite, matPelage } from './partage';
import type { Palette } from './palettes';
import type { DeplacementEnScene, PlacementEnScene } from './placementScene';

const OMBRE_GRAND_OBJET = 0.45;

/** Coussin de feutrine bas qui tient la place pendant le chargement du modèle (ou s'il manque). */
function ConstructionCode({
  id,
  palette,
}: {
  id: ConstructionMeshyId;
  palette: Palette;
}): JSX.Element {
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

/** Une construction de J6, à la rotation 0 : son modèle Meshy remplit son emprise. */
function ConstructionMeshy({
  id,
  palette,
}: {
  id: ConstructionMeshyId;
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
 * Les constructions présentes dans la ferme, chacune à sa pose (`ObjetPose` : coin,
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
  serre,
  enAction,
}: {
  palette: Palette;
  placement: PlacementEnScene;
  deplacement?: DeplacementEnScene | null | undefined;
  mouvementReduit?: boolean | undefined;
  achetables?: readonly ObjetId[] | undefined;
  /** Ce qui pousse dans la serre à champignons. */
  serre?: SerreEnScene | null | undefined;
  /** Jeux en cours (voir `CochonPromeneur`) : la roue tourne, la fontaine éclabousse. */
  enAction?: RefObject<Map<string, number>> | undefined;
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
          opaciteOmbre={estGrandObjet(id) ? OMBRE_GRAND_OBJET : REGLAGES[id].ombre}
          {...commun}
        >
          {estGrandObjet(id) ? (
            <GrandObjet
              id={id}
              palette={palette}
              immobile={mouvementReduit === true}
              serre={serre ?? null}
              enAction={enAction}
            />
          ) : (
            <ConstructionMeshy id={id} palette={palette} />
          )}
        </ObjetPose>
      ))}
    </group>
  );
}
