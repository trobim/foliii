import { Euler, Quaternion, Vector3 } from 'three';
import type { Heros } from '@foliii/content';
import { Bloc, melange } from './partage';
import type { Palette } from './palettes';

interface Props {
  heros: Pick<Heros, 'id' | 'nom' | 'couleurs'>;
  palette: Palette;
}

type V3 = readonly [number, number, number];

/** Un ellipsoïde : centre et demi-axes. Sert à poser des détails à la surface du corps. */
interface Ellipsoide {
  centre: V3;
  rayons: V3;
}

/** Corps en forme de pain rond, tête soudée devant (le tout lissé : une seule peluche). */
const CORPS: Ellipsoide = { centre: [0, 0.4, -0.04], rayons: [0.47, 0.4, 0.6] };
const TETE: Ellipsoide = { centre: [0, 0.47, 0.36], rayons: [0.39, 0.36, 0.35] };
const MUSEAU: Ellipsoide = { centre: [0, 0.4, 0.62], rayons: [0.18, 0.13, 0.12] };

/** Échelle d'une `boule` (diamètre 1) pour dessiner l'ellipsoïde `e`, grossi de `k`. */
function echelle(e: Ellipsoide, k = 1): V3 {
  return [e.rayons[0] * 2 * k, e.rayons[1] * 2 * k, e.rayons[2] * 2 * k];
}

const AVANT = new Vector3(0, 0, 1);

/** Un point de surface et la rotation qui tourne +z vers l'extérieur (pour y coller un détail). */
interface Pose {
  p: V3;
  r: V3;
}

/**
 * Point de la surface de `e` dans la direction `d` (non normalisée), décalé de `sortie` le long
 * de la normale, avec la rotation qui oriente +z selon la normale (+ un roulis `roulis`).
 * Calculé une seule fois au chargement, jamais à chaque image.
 */
function surface(e: Ellipsoide, d: V3, sortie = 0, roulis = 0): Pose {
  const u = new Vector3(...d).normalize();
  const [cx, cy, cz] = e.centre;
  const [rx, ry, rz] = e.rayons;
  const n = new Vector3(u.x / rx, u.y / ry, u.z / rz).normalize();
  const p = new Vector3(cx + u.x * rx, cy + u.y * ry, cz + u.z * rz).addScaledVector(n, sortie);
  const q = new Quaternion().setFromUnitVectors(AVANT, n);
  if (roulis) q.multiply(new Quaternion().setFromAxisAngle(AVANT, roulis));
  const r = new Euler().setFromQuaternion(q);
  return { p: [p.x, p.y, p.z], r: [r.x, r.y, r.z] };
}

/** Visage commun à tous : positions calculées une fois (côté -1 puis +1). */
const COTES = [-1, 1] as const;
const YEUX = COTES.map((c) => surface(TETE, [c * 0.44, 0.3, 0.88], -0.025));
const JOUES = COTES.map((c) => surface(TETE, [c * 0.66, -0.12, 0.72], -0.01));
const OREILLES = COTES.map((c) => surface(TETE, [c * 0.62, 0.78, -0.3], -0.03, c * -0.4));
const NEZ = surface(MUSEAU, [0, 0.55, 0.85], -0.012);
const BOUCHE = surface(MUSEAU, [0, 0.0, 1], 0.002);

/** Mèches ébouriffées (rosettes abyssines de Chocolat) : petites pointes douces. */
interface Meche {
  pose: Pose;
  s: V3;
  claire: boolean;
}

/** Une rosette : quelques mèches qui partent en couronne d'un épi central. */
function rosette(e: Ellipsoide, d: V3, nombre: number, longueur: number, decalage: number) {
  const meches: Meche[] = [];
  const centre = new Vector3(...d).normalize();
  const t1 = new Vector3()
    .crossVectors(centre, Math.abs(centre.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
    .normalize();
  const t2 = new Vector3().crossVectors(centre, t1).normalize();
  for (let k = 0; k < nombre; k++) {
    const a = (k / nombre) * Math.PI * 2 + decalage;
    const dir = centre
      .clone()
      .addScaledVector(t1, Math.cos(a) * 0.28)
      .addScaledVector(t2, Math.sin(a) * 0.28);
    const pose = surface(e, [dir.x, dir.y, dir.z], longueur * 0.15);
    // La mèche (un cône couché le long de +y) pointe vers l'extérieur de la rosette.
    const q = new Quaternion().setFromEuler(new Euler(...pose.r));
    q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -a + Math.PI / 2));
    q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.9));
    const r = new Euler().setFromQuaternion(q);
    meches.push({
      pose: { p: pose.p, r: [r.x, r.y, r.z] },
      s: [0.1, longueur * 0.45, 0.08],
      claire: k % 2 === 0,
    });
  }
  return meches;
}

const ROSETTES_CHOCOLAT: Meche[] = [
  ...rosette(CORPS, [1, 0.45, -0.1], 5, 0.17, 0),
  ...rosette(CORPS, [-1, 0.45, -0.1], 5, 0.17, 0.6),
  ...rosette(CORPS, [0.35, 0.9, -0.6], 5, 0.16, 0.3),
  ...rosette(CORPS, [-0.35, 0.9, -0.6], 5, 0.16, 0.9),
  ...rosette(CORPS, [0, 0.4, -1], 5, 0.16, 0.2),
];
const MECHE_CHOCOLAT = rosette(TETE, [0, 1, 0.25], 4, 0.15, 0.4);

/** Taches d'écaille de tortue de Chocolat : ellipsoïdes qui affleurent du pelage foncé. */
const PLAQUES_CHOCOLAT: ReadonlyArray<{ p: V3; s: V3 }> = [
  { p: [0.2, 0.55, 0.0], s: [0.64, 0.5, 0.62] },
  { p: [-0.22, 0.42, -0.4], s: [0.5, 0.5, 0.5] },
  { p: [0.2, 0.42, 0.5], s: [0.38, 0.4, 0.38] },
];

/**
 * Cochon d'Inde construit en code, fonction de ses paramètres (couleurs du héros) :
 * un pain rond et doux, gros yeux brillants avec reflets, joues roses, oreilles en pétale,
 * petit museau. L'origine est au sol, la tête regarde vers +z.
 * Les héros préférés (Popcorn, Chocolat) ont leurs propres détails de pelage.
 * Ne bouge pas tout seul : c'est le parent (CochonPromeneur) qui l'anime.
 */
export function CochonLowPoly({ heros, palette }: Props) {
  const { pelage, taches } = heros.couleurs;
  const c = palette.cochon;
  const popcorn = heros.id === 'popcorn';
  const chocolat = heros.id === 'chocolat';
  const generique = !popcorn && !chocolat;

  const oreille = popcorn ? c.oreillesInterieur : chocolat ? taches : melange(pelage, c.yeux, 0.15);
  const oreilleDedans = popcorn ? c.nez : c.oreillesInterieur;
  const museau = popcorn ? pelage : taches;

  return (
    <group name={heros.nom}>
      {/* Corps et tête : une seule peluche toute ronde */}
      <Bloc
        g="boule"
        f="pelage"
        v={c.velours}
        c={pelage}
        p={CORPS.centre}
        s={echelle(CORPS)}
        ombre
      />
      <Bloc g="boule" f="pelage" v={c.velours} c={pelage} p={TETE.centre} s={echelle(TETE)} ombre />
      <Bloc g="boule" f="pelage" v={c.velours} c={museau} p={MUSEAU.centre} s={echelle(MUSEAU)} />
      <Bloc g="bille" c={c.nez} p={NEZ.p} r={NEZ.r} s={[0.09, 0.06, 0.05]} />
      {/* Petite bouche en « w » */}
      <group
        position={BOUCHE.p as [number, number, number]}
        rotation={BOUCHE.r as [number, number, number]}
      >
        {COTES.map((cote) => (
          <Bloc key={cote} g="sourire" c={c.yeux} p={[cote * 0.028, 0, 0]} s={[0.055, 0.05, 0.1]} />
        ))}
      </group>

      {generique && (
        <>
          {/* Ceinture du pelage bicolore, comme une bande de couleur autour du ventre */}
          <Bloc
            g="boule"
            f="pelage"
            v={c.velours}
            c={taches}
            p={[CORPS.centre[0], CORPS.centre[1] + 0.01, -0.12]}
            s={[0.97, 0.83, 0.42]}
          />
          {/* Tache d'un seul côté de la tête (oreille et tour de l'œil), qui affleure */}
          <Bloc
            g="boule"
            f="pelage"
            v={c.velours}
            c={taches}
            p={[TETE.centre[0] + 0.13, TETE.centre[1] + 0.06, TETE.centre[2] - 0.02]}
            s={echelle(TETE, 0.86)}
          />
        </>
      )}

      {popcorn && (
        <>
          {/* Calotte gris-bleu en deux moitiés : le chanfrein reste blanc au milieu */}
          {COTES.map((cote) => (
            <Bloc
              key={cote}
              g="boule"
              f="pelage"
              v={c.velours}
              c={taches}
              p={[cote * 0.14, 0.56, 0.3]}
              s={[0.56, 0.62, 0.62]}
              r={[0, 0, cote * -0.25]}
            />
          ))}
        </>
      )}

      {chocolat && (
        <>
          {PLAQUES_CHOCOLAT.map((pl, k) => (
            <Bloc key={k} g="boule" f="pelage" v={c.velours} c={taches} p={pl.p} s={pl.s} />
          ))}
          {[...ROSETTES_CHOCOLAT, ...MECHE_CHOCOLAT].map((m, k) => (
            <Bloc
              key={k}
              g="capsule"
              f="pelage"
              v={c.velours}
              c={m.claire ? taches : melange(pelage, taches, 0.25)}
              p={m.pose.p}
              r={m.pose.r}
              s={m.s}
            />
          ))}
        </>
      )}

      {COTES.map((cote, k) => {
        const oeil = YEUX[k];
        const joue = JOUES[k];
        const or = OREILLES[k];
        if (!oeil || !joue || !or) return null;
        return (
          <group key={cote}>
            {/* Oreille en pétale, rabattue sur le côté de la tête */}
            <group
              position={or.p as [number, number, number]}
              rotation={or.r as [number, number, number]}
            >
              {/* Le pétale se relève un peu de la tête, comme une vraie oreille */}
              <group rotation={[-0.45, 0, 0]} position={[0, 0.01, 0.03]}>
                <Bloc g="bille" f="pelage" v={c.velours} c={oreille} s={[0.24, 0.2, 0.1]} />
                <Bloc g="bille" c={oreilleDedans} p={[0, -0.01, 0.035]} s={[0.15, 0.12, 0.05]} />
              </group>
            </group>
            {/* Gros œil brillant, cerclé (Popcorn, Chocolat), avec deux reflets */}
            <group
              position={oeil.p as [number, number, number]}
              rotation={oeil.r as [number, number, number]}
            >
              {(popcorn || chocolat) && (
                <Bloc
                  g="bille"
                  c={popcorn ? taches : cote < 0 ? taches : melange(pelage, taches, 0.5)}
                  p={[0, 0, -0.005]}
                  s={[0.25, 0.27, 0.09]}
                />
              )}
              <Bloc g="bille" c={c.yeux} f="brillant" s={[0.15, 0.17, 0.09]} />
              <Bloc
                g="bille"
                c={c.reflet}
                f="lumineux"
                p={[0.025, 0.035, 0.04]}
                s={[0.055, 0.055, 0.02]}
              />
              <Bloc
                g="bille"
                c={c.reflet}
                f="lumineux"
                p={[-0.028, -0.035, 0.038]}
                s={[0.026, 0.026, 0.015]}
              />
            </group>
            {/* Joue rose */}
            <Bloc g="bille" c={c.joues} p={joue.p} r={joue.r} s={[0.13, 0.08, 0.03]} />
            {/* Petites pattes rondes qui dépassent à peine */}
            {[-1, 1].map((avant) => (
              <Bloc
                key={avant}
                g="bille"
                c={c.pattes}
                p={[cote * 0.22, 0.045, avant > 0 ? 0.42 : -0.4]}
                s={[0.15, 0.09, 0.17]}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}
