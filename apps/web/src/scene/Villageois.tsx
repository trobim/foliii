import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type JSX,
  type RefObject,
} from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Group, Object3D, SpriteMaterial } from 'three';
import type { VillageoisId } from '@foliii/content';
import { CochonModele } from './CochonModele';
import { ECHELLE_COCHON, SEUIL_GLISSE } from './CochonPromeneur';
import { textureCommande } from './iconesMarche';
import { Bloc, GEO, MAT_INVISIBLE, OmbreDouce, melange } from './partage';
import type { Palette } from './palettes';
import {
  MARCHE_ANIM,
  longueur,
  pointSur,
  trajetArrivee,
  trajetCochonConfie,
  trajetDepart,
} from './marchePlan';
import type { Affiche, VillageoisEnScene } from './marcheScene';
import { avancerTemps } from './tempsContinu';
import { ORDRE_PASSANT, type Passants } from './Porte';
import { distancePlan, entreeDans, presDe } from './portePlan';
import { usePlanMarche } from './planContexte';
import { Modele, type NomModele } from './Modele';

/**
 * Échelle des villageois au marché : le modèle fait 1,5 unité de haut, un peu petit à côté des
 * cochons d'Inde de feutrine et difficile à viser du doigt sur téléphone.
 */
export const ECHELLE_VILLAGEOIS = 1.3;
/** Hauteur d'un villageois au marché (haut de la tête) : bien plus grand qu'un cochon d'Inde. */
export const HAUT_VILLAGEOIS = 1.5 * ECHELLE_VILLAGEOIS;
/** Bulle de commande : au-dessus de la tête, taille et petit flottement. */
const BULLE = { y: HAUT_VILLAGEOIS + 0.45, taille: 0.8, flotte: 0.05 } as const;
/**
 * Zone d'appui (doigts d'enfant) : cylindre qui couvre le villageois et sa bulle. 1,24 unité de
 * large, soit plus de 48 px à l'écran sur un téléphone (environ 46 px par unité au départ).
 */
export const ZONE_VILLAGEOIS = { rayon: 0.62, hauteur: BULLE.y + BULLE.taille / 2 } as const;
/** Angle « face à la caméra » (la caméra regarde depuis +x, +z). */
const FACE_CAMERA = Math.PI / 4;

type V3 = readonly [number, number, number];

/**
 * Un villageois en formes douces de feutrine (look « jouet en feutrine ») : grosse tête ronde,
 * corps en pilule, petites jambes, cheveux, vêtements et accessoire d'après VILLAGEOIS[].visuel.
 * Regarde vers +z. Environ 1,5 unité de haut. Sert maintenant de secours au modèle Meshy
 * (`VillageoisMeshy`) pendant son chargement ou s'il ne se charge pas.
 */
export function VillageoisModele({
  v,
  palette,
}: {
  v: VillageoisEnScene;
  palette: Palette;
}): JSX.Element {
  const { peau, cheveux, vetements } = v.visuel;
  const m = palette.marche;
  const peauClair = melange(peau, m.lait, 0.35);
  const haut = vetements.haut;
  const bas = vetements.bas;
  const ch = cheveux.couleur;
  const chClair = melange(ch, m.lait, 0.25);
  const pel = (c: string) => ({ c, f: 'pelage' as const, v: melange(c, m.lait, 0.5) });
  const brasDroit: V3 = [0.31, 0.5, 0.04];
  const mainDroite: V3 = [0.355, 0.37, 0.07];
  const mainGauche: V3 = [-0.355, 0.37, 0.07];
  return (
    <group>
      {/* Jambes et petites chaussures rondes */}
      {[-1, 1].map((s) => (
        <Bloc key={s} g="capsule" {...pel(bas)} p={[s * 0.11, 0.16, 0]} s={[0.15, 0.12, 0.15]} />
      ))}
      {/* Bas du corps (pantalon, jupe), puis le haut en pilule */}
      <Bloc g="boule" {...pel(bas)} p={[0, 0.34, 0]} s={[0.52, 0.34, 0.46]} ombre />
      <Bloc g="capsule" {...pel(haut)} p={[0, 0.58, 0]} s={[0.5, 0.26, 0.44]} ombre />
      {/* Bras et mains */}
      {[-1, 1].map((s) => (
        <Bloc
          key={s}
          g="capsule"
          {...pel(haut)}
          p={[s * brasDroit[0], brasDroit[1], brasDroit[2]]}
          s={[0.13, 0.12, 0.13]}
          r={[0.15, 0, s * 0.35]}
        />
      ))}
      <Bloc g="bille" c={peau} f="pelage" v={peauClair} p={mainDroite} s={[0.12, 0.12, 0.12]} />
      <Bloc g="bille" c={peau} f="pelage" v={peauClair} p={mainGauche} s={[0.12, 0.12, 0.12]} />
      {/* Grosse tête ronde */}
      <Bloc
        g="boule"
        c={peau}
        f="pelage"
        v={peauClair}
        p={[0, 1.1, 0]}
        s={[0.6, 0.56, 0.56]}
        ombre
      />
      {/* Yeux brillants avec reflet, joues roses, petit sourire */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Bloc
            g="bille"
            f="brillant"
            c={m.yeux}
            p={[s * 0.11, 1.12, 0.255]}
            s={[0.075, 0.09, 0.05]}
          />
          <Bloc
            g="bille"
            f="lumineux"
            c={m.reflet}
            p={[s * 0.11 + 0.02, 1.145, 0.278]}
            s={[0.025, 0.025, 0.02]}
          />
          <Bloc g="bille" c={m.joues} p={[s * 0.19, 1.04, 0.22]} s={[0.1, 0.06, 0.05]} />
        </group>
      ))}
      <Bloc g="sourire" c={m.yeux} p={[0, 1.02, 0.275]} s={[0.06, 0.06, 0.06]} />
      <Coiffure id={v.id} ch={ch} chClair={chClair} palette={palette} />
      <Accessoire
        id={v.id}
        palette={palette}
        main={mainDroite}
        autreMain={mainGauche}
        haut={haut}
        bas={bas}
      />
    </group>
  );
}

/** Modèle Meshy de chaque villageois (rendus Gemini validés par Fabio). */
export const MODELE_VILLAGEOIS: Readonly<Record<VillageoisId, NomModele>> = {
  'mamie-rose': 'villageoisMamieRose',
  ines: 'villageoisInes',
  tao: 'villageoisTao',
  marius: 'villageoisMarius',
};

/** Signale que le modèle Meshy vient d'arriver (monté seulement une fois chargé). */
function Pret({ onPret }: { onPret: () => void }): null {
  useEffect(onPret, [onPret]);
  return null;
}

/**
 * Un villageois en vrai modèle 3D (Meshy, look feutrine), haut de 1,5 unité comme le modèle en
 * code, qui reste affiché pendant le chargement ou si le fichier ne se charge pas.
 */
export function VillageoisMeshy({
  v,
  palette,
  onPret,
}: {
  v: VillageoisEnScene;
  palette: Palette;
  onPret?: (() => void) | undefined;
}): JSX.Element {
  return (
    <Modele
      nom={MODELE_VILLAGEOIS[v.id]}
      taille={1.5}
      axe="y"
      secours={<VillageoisModele v={v} palette={palette} />}
      enveloppe={(m) => (
        <>
          {m}
          {onPret && <Pret onPret={onPret} />}
        </>
      )}
    />
  );
}

/**
 * Épis de Tao (x, y, z, inclinaison avant/arrière, inclinaison de côté, demi-longueur) : ils
 * partent du haut du crâne et s'écartent en couronne, plus longs sur le dessus.
 */
const EPIS_TAO: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [0, 1.49, -0.02, 0, 0, 0.14],
  [-0.15, 1.46, 0.04, 0.3, 0.6, 0.13],
  [0.15, 1.46, 0.03, 0.3, -0.6, 0.13],
  [-0.08, 1.46, -0.17, -0.55, 0.3, 0.13],
  [0.1, 1.46, -0.16, -0.55, -0.35, 0.13],
  [-0.28, 1.35, -0.06, -0.1, 1.05, 0.11],
  [0.28, 1.35, -0.06, -0.1, -1.05, 0.11],
  [0, 1.38, -0.29, -1.05, 0, 0.11],
];

/** Cheveux de chaque villageois (calotte + détails), en feutrine. */
function Coiffure({
  id,
  ch,
  chClair,
  palette,
}: {
  id: VillageoisId;
  ch: string;
  chClair: string;
  palette: Palette;
}) {
  const m = palette.marche;
  const calotte = (s: V3, p: V3) => <Bloc g="boule" c={ch} f="pelage" v={chClair} p={p} s={s} />;
  if (id === 'mamie-rose') {
    return (
      <group>
        {calotte([0.62, 0.5, 0.6], [0, 1.17, -0.05])}
        {/* Chapeau de paille à fleur rose */}
        <Bloc
          g="cylindre"
          c={m.paille}
          f="pelage"
          v={m.lait}
          p={[0, 1.36, -0.02]}
          s={[0.92, 0.04, 0.88]}
          r={[-0.12, 0, 0]}
          ombre
        />
        <Bloc
          g="boule"
          c={m.paille}
          f="pelage"
          v={m.lait}
          p={[0, 1.4, -0.04]}
          s={[0.5, 0.3, 0.5]}
        />
        <Bloc g="cylindre" c={palette.cactus.petale} p={[0, 1.41, -0.04]} s={[0.51, 0.06, 0.51]} />
        <Bloc
          g="corolle"
          c={palette.cactus.petale}
          p={[0.2, 1.49, 0.12]}
          s={[0.22, 0.22, 0.22]}
          r={[0.6, 0, -0.5]}
        />
        <Bloc g="bille" c={palette.cactus.coeurFleur} p={[0.2, 1.5, 0.13]} s={[0.06, 0.05, 0.06]} />
      </group>
    );
  }
  if (id === 'ines') {
    return (
      <group>
        {calotte([0.63, 0.52, 0.6], [0, 1.18, -0.05])}
        {/* Deux couettes bouclées toutes rondes */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <Bloc
              g="boule"
              c={ch}
              f="pelage"
              v={chClair}
              p={[s * 0.36, 1.2, -0.06]}
              s={[0.24, 0.24, 0.24]}
            />
            <Bloc
              g="bille"
              c={ch}
              f="pelage"
              v={chClair}
              p={[s * 0.43, 1.06, -0.04]}
              s={[0.16, 0.16, 0.16]}
            />
          </group>
        ))}
        {/* Crayon orange glissé derrière l'oreille */}
        <Bloc
          g="capsule"
          c={m.crayon}
          p={[0.3, 1.25, 0.06]}
          s={[0.04, 0.12, 0.04]}
          r={[0.3, 0, -1.1]}
        />
      </group>
    );
  }
  if (id === 'tao') {
    // Cheveux courts en épis : petite calotte serrée, des épis ronds en feutrine tout autour du
    // haut de la tête (bouts arrondis, rien de pointu), et une mèche qui rebique devant.
    return (
      <group>
        {calotte([0.62, 0.4, 0.6], [0, 1.25, -0.04])}
        {EPIS_TAO.map(([x, y, z, rx, rz, l], k) => (
          <Bloc
            key={k}
            g="capsule"
            c={ch}
            f="pelage"
            v={chClair}
            p={[x, y, z]}
            s={[0.1, l, 0.1]}
            r={[rx, 0, rz]}
          />
        ))}
        {/* Mèche qui rebique au-dessus du front */}
        <Bloc
          g="capsule"
          c={ch}
          f="pelage"
          v={chClair}
          p={[0.05, 1.44, 0.2]}
          s={[0.09, 0.1, 0.09]}
          r={[1.1, 0, -0.5]}
        />
      </group>
    );
  }
  return (
    <group>
      {/* Cheveux courts frisés et petite barbe ronde */}
      {calotte([0.62, 0.42, 0.6], [0, 1.24, -0.04])}
      {[
        [-0.18, 1.38, 0.08],
        [0.02, 1.42, 0.1],
        [0.2, 1.37, 0.06],
      ].map((p, k) => (
        <Bloc
          key={k}
          g="bille"
          c={ch}
          f="pelage"
          v={chClair}
          p={p as unknown as V3}
          s={[0.16, 0.13, 0.16]}
        />
      ))}
      <Bloc g="boule" c={ch} f="pelage" v={chClair} p={[0, 0.9, 0.1]} s={[0.36, 0.14, 0.26]} />
    </group>
  );
}

/** Accessoire de chaque villageois (et détails de vêtements). */
function Accessoire({
  id,
  palette,
  main,
  autreMain,
  haut,
  bas,
}: {
  id: VillageoisId;
  palette: Palette;
  main: V3;
  autreMain: V3;
  haut: string;
  bas: string;
}) {
  const m = palette.marche;
  if (id === 'mamie-rose') {
    // Petit arrosoir bleu ciel dans la main, grande poche du tablier.
    return (
      <group>
        <Bloc
          g="galet"
          c={melange(haut, m.trait, 0.15)}
          p={[0, 0.5, 0.215]}
          s={[0.24, 0.14, 0.04]}
        />
        <group position={[main[0] + 0.06, main[1] - 0.08, main[2] + 0.04]}>
          <Bloc g="cylindre" c={m.arrosoir} f="brillant" s={[0.2, 0.2, 0.2]} ombre />
          <Bloc
            g="capsule"
            c={m.arrosoir}
            f="brillant"
            p={[0, 0.06, 0.15]}
            s={[0.04, 0.12, 0.04]}
            r={[1.0, 0, 0]}
          />
          <Bloc
            g="cylindre"
            c={m.arrosoir}
            f="brillant"
            p={[0, 0.1, 0.22]}
            s={[0.08, 0.03, 0.08]}
            r={[1.0, 0, 0]}
          />
        </group>
      </group>
    );
  }
  if (id === 'ines') {
    // Bavette de la salopette et carnet à dessin rose.
    return (
      <group>
        <Bloc
          g="galet"
          c={bas}
          f="pelage"
          v={melange(bas, m.lait, 0.5)}
          p={[0, 0.6, 0.18]}
          s={[0.28, 0.24, 0.1]}
        />
        {[-1, 1].map((s) => (
          <Bloc
            key={s}
            g="capsule"
            c={bas}
            p={[s * 0.1, 0.76, 0.15]}
            s={[0.045, 0.07, 0.045]}
            r={[0.5, 0, 0]}
          />
        ))}
        <Bloc
          g="galet"
          c={m.carnet}
          p={[main[0] + 0.02, main[1] + 0.04, main[2] + 0.08]}
          s={[0.07, 0.26, 0.2]}
          r={[0, 0.3, 0]}
          ombre
        />
      </group>
    );
  }
  if (id === 'tao') {
    // Capuche du sweat, grosse loupe ronde, sacoche à badges.
    return (
      <group>
        <Bloc
          g="tore"
          c={haut}
          f="pelage"
          v={melange(haut, m.lait, 0.5)}
          p={[0, 0.8, -0.07]}
          s={[0.46, 0.6, 0.4]}
        />
        <group position={[main[0] + 0.04, main[1] + 0.12, main[2] + 0.06]} rotation={[0.2, 0.5, 0]}>
          <Bloc g="capsule" c={m.loupe} p={[0, -0.04, 0]} s={[0.05, 0.08, 0.05]} />
          <group position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <Bloc g="tore" c={m.loupe} s={[0.3, 0.45, 0.3]} />
            <Bloc g="cylindre" c={m.verre} f="brillant" s={[0.26, 0.02, 0.26]} />
          </group>
        </group>
        <Bloc g="galet" c={m.sacoche} p={[-0.27, 0.34, 0.08]} s={[0.1, 0.18, 0.2]} ombre />
        <Bloc g="bille" c={m.etoile} p={[-0.32, 0.37, 0.1]} s={[0.05, 0.05, 0.05]} />
      </group>
    );
  }
  // Marius : tablier crème, foulard rouge, baguette sous le bras.
  return (
    <group>
      <Bloc
        g="tore"
        c={m.foulard}
        f="pelage"
        v={melange(m.foulard, m.lait, 0.5)}
        p={[0, 0.81, 0.01]}
        s={[0.42, 0.55, 0.38]}
      />
      <Bloc g="galet" c={melange(bas, m.lait, 0.6)} p={[0.08, 0.5, 0.21]} s={[0.08, 0.06, 0.02]} />
      <Bloc
        g="capsule"
        c={m.baguette}
        f="pelage"
        v={m.paille}
        p={[autreMain[0] - 0.02, autreMain[1] + 0.12, autreMain[2] - 0.02]}
        s={[0.1, 0.36, 0.1]}
        r={[1.25, 0.2, 0]}
        ombre
      />
    </group>
  );
}

/** Une ligne brisée et sa longueur, calculées une seule fois. */
interface Trajet {
  points: ReadonlyArray<readonly [number, number]>;
  l: number;
}
function avecLongueur(points: ReadonlyArray<readonly [number, number]>): Trajet {
  return { points, l: longueur(points) };
}

/** Pose d'animation réutilisée (pas d'allocation dans la boucle). */
interface Pose {
  x: number;
  z: number;
  angle: number;
}

/** Dessine un objet après le « monde caché » des portes magiques (voir Porte.tsx). */
function passerDevant(o: Object3D) {
  o.renderOrder = Math.max(o.renderOrder, ORDRE_PASSANT);
}

/**
 * Un villageois au marché : il arrive en marchant le long du parvis, attend à sa place en se
 * dandinant (bulle de commande qui flotte au-dessus), puis repart vers le village, seul ou
 * avec le cochon d'Inde confié (qui trottine jusqu'au portillon et le rejoint). Touchable
 * pendant qu'il attend.
 */
export function VillageoisAuMarche({
  affiche,
  palette,
  depart,
  foule = 1,
  mouvementReduit = false,
  onToucher,
  onAutre,
  onFini,
  enRoute,
  passants,
}: {
  affiche: Affiche;
  palette: Palette;
  /** Où était le cochon d'Inde confié au moment du départ (x, z). */
  depart: (cochonId: string) => readonly [number, number];
  foule?: number | undefined;
  mouvementReduit?: boolean | undefined;
  onToucher?: ((id: VillageoisId) => void) | undefined;
  onAutre?: (() => void) | undefined;
  onFini: (cle: string) => void;
  /** Compteur partagé des cochons d'Inde en route vers le portillon (il s'ouvre). */
  enRoute: RefObject<Set<string>>;
  /** Qui passe près des portes magiques (elles s'éveillent et cachent ce qui est derrière). */
  passants: RefObject<Passants>;
}): JSX.Element {
  const { villageois: v, etat, cochon } = affiche;
  const plan = usePlanMarche();
  const {
    allee: ALLEE,
    alleeCote: ALLEE_COTE,
    porteArrivee: PORTE_ARRIVEE,
    porteDepart: PORTE_DEPART,
  } = plan;
  const place = plan.placesVillageois[affiche.place] ?? plan.placesVillageois[0]!;
  const racine = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const bulle = useRef<Group>(null);
  const bulleMat = useRef<SpriteMaterial>(null);
  const porc = useRef<Group>(null);
  const porcModele = useRef<Group>(null);
  /** Début de la phase en cours (secondes de `temps`), NaN = à la prochaine image. */
  const debut = useRef(Number.NaN);
  /** Temps d'animation de ce villageois (s) : ne recule jamais (voir tempsContinu). */
  const temps = useRef(0);
  const phase = useRef<'arrive' | 'attend' | 'cochon' | 'part' | 'fini'>(
    etat === 'arrive' ? 'arrive' : 'attend',
  );
  const pose = useRef<Pose>({ x: place[0], z: place[1], angle: FACE_CAMERA });
  const posePorc = useRef<Pose>({ x: 0, z: 0, angle: 0 });
  /** Trajets mémorisés (calculés une fois, pas à chaque image). */
  const arrivee = useMemo(() => avecLongueur(trajetArrivee(place, plan)), [place, plan]);
  const retour = useMemo(() => avecLongueur(trajetDepart(place, plan)), [place, plan]);
  const trajetPorc = useRef<Trajet | null>(null);
  const suitePorc = useRef<Trajet | null>(null);
  const curseur = useRef(false);
  /** Marque du dernier passage à l'ordre de dessin « passant » (voir Porte.tsx). */
  const ordonne = useRef(-1);
  /** Modèles Meshy arrivés depuis le début : on repasse alors le villageois devant la porte. */
  const charges = useRef(0);
  const modelePret = useCallback(() => {
    charges.current += 1;
  }, []);
  const cleCochon = cochon?.cochonId ?? null;

  // Il part : seul, ou d'abord il attend son cochon d'Inde.
  useEffect(() => {
    if (etat !== 'part') return;
    phase.current = cleCochon ? 'cochon' : 'part';
    debut.current = Number.NaN;
    trajetPorc.current = null;
    suitePorc.current = null;
  }, [etat, cleCochon]);

  // Dès le montage (avant la première image) : un villageois qui arrive est déjà derrière la
  // porte, elle doit le cacher tout de suite.
  useLayoutEffect(() => {
    if (etat !== 'arrive' || mouvementReduit) return;
    const [x, z] = arrivee.points[0] ?? place;
    passants.current.set(affiche.cle, { x, z });
  }, [etat, mouvementReduit, arrivee, place, passants, affiche.cle]);

  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
      if (cleCochon) enRoute.current.delete(cleCochon);
      passants.current.delete(affiche.cle);
      passants.current.delete(`${affiche.cle}-porc`);
    },
    [cleCochon, enRoute, passants, affiche.cle],
  );

  useFrame((_, delta) => {
    temps.current = avancerTemps(temps.current, delta);
    const t = temps.current;
    if (Number.isNaN(debut.current)) debut.current = t;
    const tau = t - debut.current;
    const p = pose.current;
    let echelle = 1;
    let marche = false;
    const ph = phase.current;

    if (ph === 'arrive') {
      const { points: chemin, l } = arrivee;
      const d = mouvementReduit ? l : tau * MARCHE_ANIM.pasVillageois;
      // Il sort de la porte magique du coin gauche (plus de « pop » qui grandit depuis rien).
      pointSur(chemin, d, p);
      marche = d < l;
      if (d >= l) {
        phase.current = 'attend';
        debut.current = t;
      }
    } else if (ph === 'attend') {
      p.x = place[0];
      p.z = place[1];
      p.angle += (FACE_CAMERA - p.angle) * 0.12;
    } else if (ph === 'cochon' && cochon) {
      // Le cochon d'Inde confié trottine jusqu'au portillon, le franchit et vient à côté.
      enRoute.current.add(cochon.cochonId);
      trajetPorc.current ??= avecLongueur(trajetCochonConfie(depart(cochon.cochonId), place, plan));
      const { points: chemin, l } = trajetPorc.current;
      const d = mouvementReduit ? l : tau * MARCHE_ANIM.trotCochon;
      pointSur(chemin, d, posePorc.current);
      // Le villageois se tourne un peu vers le portillon pour l'accueillir.
      const vise = Math.atan2(posePorc.current.x - p.x, posePorc.current.z - p.z);
      p.angle += Math.atan2(Math.sin(vise - p.angle), Math.cos(vise - p.angle)) * 0.08;
      if (d >= l) {
        enRoute.current.delete(cochon.cochonId);
        phase.current = 'part';
        debut.current = t;
      }
    } else if (ph === 'part') {
      // Vers le coin de devant, puis le long du côté jusqu'à la porte magique du coin droit, dans
      // laquelle il rentre : derrière elle, on ne le voit plus.
      const { points: chemin, l } = retour;
      // Mouvement réduit : tout de suite au bout (le cochon d'Inde aussi, son trajet est plus long).
      const d = mouvementReduit ? Number.POSITIVE_INFINITY : tau * MARCHE_ANIM.pasVillageois;
      pointSur(chemin, d, p);
      marche = d < l;
      let fin = l;
      if (cochon) {
        // Le cochon d'Inde suit, un pas derrière, sur l'allée, et passe la porte après lui.
        if (!suitePorc.current) {
          const depuis = trajetPorc.current?.points.at(-1) ?? [place[0] - 0.6, ALLEE];
          suitePorc.current = avecLongueur([
            depuis,
            [depuis[0], ALLEE],
            [ALLEE_COTE, ALLEE],
            ...entreeDans(PORTE_DEPART),
          ]);
        }
        const suite = suitePorc.current;
        pointSur(suite.points, Math.min(d, suite.l), posePorc.current);
        fin = Math.max(fin, suite.l);
      }
      if (d >= fin) {
        phase.current = 'fini';
        onFini(affiche.cle);
      }
    } else if (ph === 'fini') {
      echelle = 0;
    }

    // Près d'une porte magique : la porte s'éveille, et ce qui est passé derrière elle est caché
    // (dessiné après le « monde caché » de la porte, qui l'efface).
    const porcPresent = cochon !== null && (ph === 'cochon' || ph === 'part');
    const q = posePorc.current;
    const pres =
      presDe(PORTE_ARRIVEE, p.x, p.z) ||
      presDe(PORTE_DEPART, p.x, p.z) ||
      (porcPresent && presDe(PORTE_DEPART, q.x, q.z));
    const carte = passants.current;
    if (pres && ph !== 'fini') {
      carte.set(affiche.cle, { x: p.x, z: p.z });
      if (porcPresent) carte.set(`${affiche.cle}-porc`, { x: q.x, z: q.z });
      // Une seule fois par état (le modèle du cochon d'Inde confié arrive un peu plus tard).
      const marque =
        (racine.current?.children.length ?? 0) + (porcPresent ? 1000 : 0) + charges.current * 10000;
      if (ordonne.current !== marque) {
        ordonne.current = marque;
        racine.current?.traverse(passerDevant);
      }
    } else if (carte.size > 0) {
      carte.delete(affiche.cle);
      carte.delete(`${affiche.cle}-porc`);
    }

    // Petit dandinement en marchant, oscillation tranquille en attendant.
    const balance = mouvementReduit
      ? 0
      : marche
        ? Math.sin(t * 9) * 0.07
        : Math.sin(t * 1.6 + affiche.place) * 0.035;
    const rebond = mouvementReduit ? 0 : marche ? Math.abs(Math.sin(t * 9)) * 0.06 : 0;
    const respire = mouvementReduit ? 1 : 1 + Math.sin(t * 2.2 + affiche.place) * 0.015;
    if (racine.current) {
      racine.current.position.set(p.x, 0, p.z);
      racine.current.scale.setScalar(Math.max(0.001, echelle));
    }
    if (corps.current) {
      corps.current.rotation.set(0, p.angle, balance);
      corps.current.position.y = rebond;
      corps.current.scale.set(1, respire, 1);
    }
    // La bulle de commande attend qu'il soit sorti de la porte (elle se dessine par-dessus tout).
    const bulleVisible =
      ph === 'attend' || (ph === 'arrive' && distancePlan(PORTE_ARRIVEE, p.x, p.z) > 0.4);
    if (bulle.current) {
      bulle.current.visible = bulleVisible;
      bulle.current.position.y =
        BULLE.y + (mouvementReduit ? 0 : Math.sin(t * 2 + affiche.place) * BULLE.flotte);
    }
    if (bulleMat.current) bulleMat.current.opacity = bulleVisible ? 1 : 0;

    // Le cochon d'Inde confié (seulement pendant le départ).
    const avecPorc = cochon !== null && (ph === 'cochon' || ph === 'part' || ph === 'fini');
    if (porc.current) {
      porc.current.visible = avecPorc;
      if (avecPorc) {
        // Position du monde ramenée dans le repère du villageois (qui n'est pas tourné).
        const k = Math.max(0.001, echelle);
        porc.current.position.set((q.x - p.x) / k, 0, (q.z - p.z) / k);
      }
    }
    if (porcModele.current && avecPorc) {
      const trot = mouvementReduit ? 0 : Math.abs(Math.sin(t * 14)) * 0.08;
      porcModele.current.position.y = trot;
      porcModele.current.rotation.y = q.angle;
      const taille = (cochon?.taille ?? 1) * foule * ECHELLE_COCHON;
      porcModele.current.scale.setScalar(taille);
    }
  });

  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onToucher && etat !== 'part') onToucher(v.id);
    else onAutre?.();
  };

  return (
    <group
      ref={racine}
      name={`villageois-${v.id}`}
      userData={{ villageoisId: v.id }}
      position={[place[0], 0, place[1]]}
      onClick={appui}
      onPointerOver={(ev) => {
        if (!onToucher || etat === 'part') return;
        ev.stopPropagation();
        document.body.style.cursor = 'pointer';
        curseur.current = true;
      }}
      onPointerOut={() => {
        if (curseur.current) document.body.style.cursor = '';
        curseur.current = false;
      }}
    >
      <OmbreDouce
        c={palette.lumiere.ombre}
        s={[0.85 * ECHELLE_VILLAGEOIS, 0.75 * ECHELLE_VILLAGEOIS]}
        opacite={0.42}
      />
      <group ref={corps}>
        <group scale={ECHELLE_VILLAGEOIS}>
          <VillageoisMeshy v={v} palette={palette} onPret={modelePret} />
        </group>
      </group>
      {etat !== 'part' && (
        <mesh
          geometry={GEO.cylindre}
          material={MAT_INVISIBLE}
          scale={[ZONE_VILLAGEOIS.rayon * 2, ZONE_VILLAGEOIS.hauteur, ZONE_VILLAGEOIS.rayon * 2]}
          position={[0, ZONE_VILLAGEOIS.hauteur / 2, 0]}
        />
      )}
      <group ref={bulle} position={[0, BULLE.y, 0]}>
        <sprite scale={[BULLE.taille, BULLE.taille, 1]} renderOrder={11}>
          <spriteMaterial
            ref={bulleMat}
            map={textureCommande(v.icone, v.race, palette)}
            transparent
            depthTest={false}
            toneMapped={false}
          />
        </sprite>
      </group>
      {cochon && (
        <group ref={porc} visible={false}>
          <OmbreDouce c={palette.lumiere.ombre} s={[1.1 * foule, 1.2 * foule]} />
          <group ref={porcModele}>
            <CochonModele
              graine={cochon.cochonId}
              type={cochon.type}
              nom={cochon.cochonId}
              palette={palette}
            />
          </group>
        </group>
      )}
    </group>
  );
}
