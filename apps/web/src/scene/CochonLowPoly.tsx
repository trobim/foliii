import type { Heros } from '@foliii/content';
import { Bloc } from './partage';
import type { Palette } from './palettes';

interface Props {
  heros: Heros;
  palette: Palette;
}

/**
 * Cochon d'Inde low-poly construit en code, fonction de ses paramètres (couleurs du héros).
 * Rond, gros yeux brillants, joues roses. L'origine est au sol, la tête regarde vers +z.
 * Ne bouge pas tout seul : c'est le parent (CochonPromeneur) qui l'anime.
 */
export function CochonLowPoly({ heros, palette }: Props) {
  const { pelage, taches } = heros.couleurs;
  const c = palette.cochon;
  return (
    <group name={heros.nom}>
      {/* Corps tout rond */}
      <Bloc g="boule" c={pelage} p={[0, 0.42, -0.05]} s={[0.95, 0.78, 1.2]} ombre />
      {/* Grosse tache sur le dos */}
      <Bloc g="boule" c={taches} p={[0.12, 0.62, -0.25]} s={[0.62, 0.42, 0.7]} />
      {/* Tête */}
      <Bloc g="boule" c={pelage} p={[0, 0.5, 0.45]} s={[0.74, 0.64, 0.62]} ombre />
      {/* Museau clair */}
      <Bloc g="boule" c={taches} p={[0, 0.4, 0.7]} s={[0.36, 0.26, 0.24]} />
      <Bloc c={c.nez} p={[0, 0.47, 0.82]} s={[0.1, 0.07, 0.05]} />
      {[-1, 1].map((cote) => (
        <group key={cote}>
          {/* Oreilles en pétale, tombantes sur les côtés de la tête */}
          <Bloc
            g="caillou"
            c={taches}
            p={[cote * 0.33, 0.76, 0.33]}
            s={[0.1, 0.24, 0.2]}
            r={[0, 0, cote * 0.5]}
          />
          <Bloc
            c={c.oreillesInterieur}
            p={[cote * 0.355, 0.74, 0.4]}
            s={[0.06, 0.12, 0.05]}
            r={[0, cote * 0.3, cote * 0.5]}
          />
          {/* Gros yeux brillants (deux reflets) */}
          <Bloc
            c={c.yeux}
            p={[cote * 0.2, 0.6, 0.69]}
            s={[0.17, 0.2, 0.06]}
            r={[0, cote * 0.35, 0]}
          />
          <Bloc
            c={c.reflet}
            p={[cote * 0.2 + 0.03, 0.645, 0.72]}
            s={[0.06, 0.06, 0.03]}
            r={[0, cote * 0.35, 0]}
          />
          <Bloc
            c={c.reflet}
            p={[cote * 0.2 - 0.03, 0.56, 0.72]}
            s={[0.03, 0.03, 0.03]}
            r={[0, cote * 0.35, 0]}
          />
          {/* Joues roses */}
          <Bloc
            c={c.joues}
            p={[cote * 0.29, 0.47, 0.63]}
            s={[0.1, 0.06, 0.05]}
            r={[0, cote * 0.5, 0]}
          />
          {/* Petites pattes, presque cachées sous le corps */}
          {[-1, 1].map((avant) => (
            <Bloc
              key={avant}
              c={c.pattes}
              p={[cote * 0.22, 0.04, avant * 0.3]}
              s={[0.13, 0.08, 0.13]}
            />
          ))}
        </group>
      ))}
    </group>
  );
}
