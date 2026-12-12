import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type JSX,
  type RefObject,
} from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D, type Group, type InstancedMesh } from 'three';
import type { VillageoisId } from '@foliii/content';
import type { Positions } from './CochonPromeneur';
import { Emplacement } from './Achats3D';
import { VillageoisAuMarche } from './Villageois';
import { Bloc, boite, matPelage, melange } from './partage';
import type { Palette } from './palettes';
import { ENCLOS, hasardFixe } from './plan';
import { Porte, type Passants } from './Porte';
import { PORTE } from './portePlan';
import {
  CHEMIN_VILLAGE,
  MILIEU_PORTILLON,
  PORTE_ARRIVEE,
  PORTE_DEPART,
  PORTILLON,
} from './marchePlan';
import {
  ACHATS_EMPLACEMENT,
  synchroniserAffiches,
  type Affiche,
  type AchatEmplacement,
  type DepartEnScene,
  type MarcheEnScene,
} from './marcheScene';

/** Pavé du chemin du village (galet de feutre plat), mis à l'échelle pour chaque pavé. */
const GEO_PAVE = boite(1, 0.12, 1, 0.06, 4);
/** Pas de la grille des pavés : 4 pavés par case, toujours alignés sur la grille de l'île. */
const PAS_PAVE = 0.5;

/** Vrai si (x, z) est sous une des deux portes (leur socle porte déjà son propre sol). */
function sousUnePorte(x: number, z: number): boolean {
  return [PORTE_ARRIVEE, PORTE_DEPART].some(
    (p) => Math.abs(x - p.x) < PORTE.cases / 2 && Math.abs(z - p.z) < PORTE.cases / 2,
  );
}

/** Pavés du chemin du village : centre, taille et petite rotation (toujours les mêmes). */
export const PAVES: ReadonlyArray<{
  x: number;
  z: number;
  l: number;
  p: number;
  a: number;
  k: number;
}> = (() => {
  const res: Array<{ x: number; z: number; l: number; p: number; a: number; k: number }> = [];
  const vus = new Set<string>();
  for (const zone of [CHEMIN_VILLAGE.devant, CHEMIN_VILLAGE.cote]) {
    for (let x = zone.xMin + PAS_PAVE / 2; x < zone.xMax; x += PAS_PAVE) {
      for (let z = zone.zMin + PAS_PAVE / 2; z < zone.zMax; z += PAS_PAVE) {
        const cle = `${x.toFixed(2)}|${z.toFixed(2)}`;
        if (vus.has(cle) || sousUnePorte(x, z)) continue;
        vus.add(cle);
        const h = hasardFixe(x * 3.1 + 7, z * 2.3 + 11);
        res.push({
          x: x + (h - 0.5) * 0.05,
          z: z + (hasardFixe(z * 1.7, x * 4.1) - 0.5) * 0.05,
          l: 0.4 + h * 0.05,
          p: 0.4 + (1 - h) * 0.05,
          a: (h - 0.5) * 0.25,
          k: Math.floor(h * 97) % 3,
        });
      }
    }
  }
  return res;
})();

/**
 * Chemin du village (sur la bande ajoutée à l'île) : des pavés de feutre crème, en un seul appel
 * de dessin, du coin gauche au coin droit en passant par le coin de devant.
 */
function CheminVillage({ palette }: { palette: Palette }) {
  const ref = useRef<InstancedMesh>(null);
  const m = palette.marche;
  useLayoutEffect(() => {
    const paves = ref.current;
    if (!paves) return;
    const o = new Object3D();
    const couleur = new Color();
    const teintes = [
      m.parvis,
      melange(m.parvis, m.lait, 0.35),
      melange(m.parvis, m.parvisBord, 0.15),
    ];
    PAVES.forEach((pv, n) => {
      o.position.set(pv.x, -0.02, pv.z);
      o.rotation.set(0, pv.a, 0);
      o.scale.set(pv.l, 1, pv.p);
      o.updateMatrix();
      paves.setMatrixAt(n, o.matrix);
      paves.setColorAt(n, couleur.set(teintes[pv.k] ?? m.parvis));
    });
    paves.instanceMatrix.needsUpdate = true;
    if (paves.instanceColor) paves.instanceColor.needsUpdate = true;
  }, [m]);
  return (
    <instancedMesh
      ref={ref}
      name="chemin-village"
      args={[GEO_PAVE, matPelage('#ffffff', m.lait), PAVES.length]}
      receiveShadow
    />
  );
}

/** Vitesse d'ouverture du portillon (par seconde). */
const VITESSE_PORTILLON = 4;

/**
 * Barrière du village : deux grands poteaux à boule, une arche ronde fleurie, et le portillon
 * à lattes arrondies, qui s'ouvre quand un cochon d'Inde confié passe.
 */
function Barriere({
  palette,
  ouvert,
  mouvementReduit,
}: {
  palette: Palette;
  ouvert: RefObject<Set<string>>;
  mouvementReduit: boolean;
}) {
  const c = palette.cloture;
  const m = palette.marche;
  const battant = useRef<Group>(null);
  const angle = useRef(0);
  const { x0, x1, z, hauteur } = PORTILLON;
  const largeur = x1 - x0;
  useFrame((_, delta) => {
    const cible = ouvert.current.size > 0 ? -1.75 : 0;
    const a = mouvementReduit
      ? cible
      : angle.current +
        (cible - angle.current) * (1 - Math.exp(-Math.min(delta, 0.1) * VITESSE_PORTILLON));
    angle.current = a;
    if (battant.current) battant.current.rotation.y = a;
  });
  const bois = c.poteau;
  const boisClair = melange(bois, m.lait, 0.4);
  return (
    <group name="barriere">
      {/* Grands poteaux à boule */}
      {[x0, x1].map((x) => (
        <group key={x} position={[x, 0, z]}>
          <Bloc
            g="capsule"
            c={bois}
            f="pelage"
            v={boisClair}
            p={[0, hauteur / 2, 0]}
            s={[0.17, hauteur / 2, 0.17]}
            ombre
          />
          <Bloc
            g="boule"
            c={c.latte}
            f="pelage"
            v={boisClair}
            p={[0, hauteur + 0.05, 0]}
            s={[0.22, 0.22, 0.22]}
            ombre
          />
        </group>
      ))}
      {/* Arche ronde au-dessus du portillon, avec trois petites fleurs */}
      <group position={[MILIEU_PORTILLON, hauteur - 0.02, z]}>
        <mesh
          geometry={boite(largeur, 0.1, 0.1, 0.05, 3)}
          material={matPelage(m.arche, boisClair)}
          position={[0, 0.16, 0]}
          castShadow
        />
        {m.fleurs.map((f, k) => (
          <group key={f} position={[(k - 1) * 0.3, 0.24, 0.03]}>
            <Bloc g="corolle" c={f} s={[0.18, 0.18, 0.18]} r={[Math.PI / 2 - 0.3, 0, 0]} />
            <Bloc
              g="bille"
              c={palette.cactus.coeurFleur}
              p={[0, 0.01, 0.03]}
              s={[0.05, 0.05, 0.05]}
            />
          </group>
        ))}
      </group>
      {/* Portillon : il tourne autour du poteau de gauche */}
      <group ref={battant} position={[x0 + 0.06, 0, z]}>
        {[0.18, 0.46].map((y) => (
          <Bloc
            key={y}
            g="capsule"
            c={c.latte}
            p={[(largeur - 0.12) / 2, y, 0]}
            s={[0.07, (largeur - 0.2) / 2, 0.07]}
            r={[0, 0, Math.PI / 2]}
            ombre
          />
        ))}
        {[0.2, 0.42, 0.64].map((u) => (
          <Bloc
            key={u}
            g="capsule"
            c={c.poteau}
            p={[u * (largeur - 0.12) + 0.05, 0.33, 0.03]}
            s={[0.08, 0.2, 0.06]}
            ombre
          />
        ))}
      </group>
    </group>
  );
}

/**
 * Le marché du village dans la Prairie (J3) : la barrière et son portillon, le chemin du village
 * et ses deux portes magiques, les
 * villageois qui attendent avec leur bulle de commande (arrivée, attente, départ, seul ou avec
 * le cochon d'Inde confié), et les emplacements de la mangeoire et de l'abreuvoir.
 * Sans `marche`, seuls la barrière, le chemin et les portes (décor) sont dessinés.
 */
export function Marche({
  palette,
  marche,
  departs = [],
  positions,
  foule = 1,
  mouvementReduit = false,
  onToucherVillageois,
  onToucherEmplacement,
  onAutre,
}: {
  palette: Palette;
  marche: MarcheEnScene | null | undefined;
  departs?: readonly DepartEnScene[] | undefined;
  /** Positions partagées des cochons d'Inde (d'où part un cochon d'Inde confié). */
  positions: RefObject<Positions>;
  foule?: number | undefined;
  mouvementReduit?: boolean | undefined;
  onToucherVillageois?: ((id: VillageoisId) => void) | undefined;
  onToucherEmplacement?: ((achat: AchatEmplacement) => void) | undefined;
  onAutre?: (() => void) | undefined;
}): JSX.Element {
  const enRoute = useRef<Set<string>>(new Set());
  const passants = useRef<Passants>(new Map());
  const numero = useRef(0);
  const [affiches, setAffiches] = useState<readonly Affiche[]>([]);
  const premier = useRef(true);
  /** Dernière position connue de chaque cochon d'Inde (il quitte `positions` en partant). */
  const memoire = useRef(new Map<string, { x: number; z: number }>());

  const actuels = marche?.villageois;
  useEffect(() => {
    if (!actuels) return;
    const instantane = premier.current;
    premier.current = false;
    setAffiches((avant) =>
      synchroniserAffiches(avant, actuels, departs, instantane, () => ++numero.current),
    );
  }, [actuels, departs]);

  useFrame(() => {
    const carte = positions.current;
    if (!carte) return;
    for (const [id, p] of carte) {
      const m = memoire.current.get(id);
      if (m) {
        m.x = p.x;
        m.z = p.z;
      } else memoire.current.set(id, { x: p.x, z: p.z });
    }
  });

  const depart = useCallback((cochonId: string): readonly [number, number] => {
    const p = memoire.current.get(cochonId);
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return [p.x, p.z];
    return [(ENCLOS.xMin + ENCLOS.xMax) / 2, (ENCLOS.zMin + ENCLOS.zMax) / 2];
  }, []);

  const fini = useCallback((cle: string) => {
    setAffiches((avant) => {
      const parti = avant.find((a) => a.cle === cle);
      if (parti?.cochon) memoire.current.delete(parti.cochon.cochonId);
      return avant.filter((a) => a.cle !== cle);
    });
  }, []);

  return (
    <group name="marche">
      <CheminVillage palette={palette} />
      <Barriere palette={palette} ouvert={enRoute} mouvementReduit={mouvementReduit} />
      <Porte
        nom="porte-arrivee"
        pose={PORTE_ARRIVEE}
        palette={palette}
        passants={passants}
        mouvementReduit={mouvementReduit}
      />
      <Porte
        nom="porte-depart"
        pose={PORTE_DEPART}
        palette={palette}
        passants={passants}
        mouvementReduit={mouvementReduit}
      />
      {affiches.map((a) => (
        <VillageoisAuMarche
          key={a.cle}
          affiche={a}
          palette={palette}
          depart={depart}
          foule={foule}
          mouvementReduit={mouvementReduit}
          onToucher={onToucherVillageois}
          onAutre={onAutre}
          onFini={fini}
          enRoute={enRoute}
          passants={passants}
        />
      ))}
      {marche &&
        ACHATS_EMPLACEMENT.map((achat) => (
          <Emplacement
            key={achat}
            achat={achat}
            etat={marche.emplacements[achat]}
            palette={palette}
            mouvementReduit={mouvementReduit}
            onToucher={onToucherEmplacement}
            onAutre={onAutre}
          />
        ))}
    </group>
  );
}
