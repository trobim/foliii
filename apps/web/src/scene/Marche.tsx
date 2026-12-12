import { useCallback, useEffect, useRef, useState, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { VillageoisId } from '@foliii/content';
import type { Positions } from './CochonPromeneur';
import { Emplacement } from './Achats3D';
import { VillageoisAuMarche } from './Villageois';
import { Bloc, boite, mat, matPelage, melange } from './partage';
import type { Palette } from './palettes';
import { ENCLOS } from './plan';
import { MILIEU_PORTILLON, PARVIS, PORTILLON } from './marchePlan';
import type { DeplacementEnScene, PlacementEnScene } from './placementScene';
import {
  ACHATS_EMPLACEMENT,
  synchroniserAffiches,
  type Affiche,
  type AchatEmplacement,
  type DepartEnScene,
  type MarcheEnScene,
} from './marcheScene';

/**
 * Parvis du village : dalle de chemin aux bords arrondis collée à l'île devant le portillon,
 * avec sa tranche de terre (comme l'île). Les villageois y attendent.
 */
function Parvis({ palette }: { palette: Palette }) {
  const m = palette.marche;
  const l = PARVIS.xMax - PARVIS.xMin;
  const p = PARVIS.zMax - PARVIS.zMin;
  const cx = (PARVIS.xMin + PARVIS.xMax) / 2;
  const cz = (PARVIS.zMin + PARVIS.zMax) / 2;
  return (
    <group position={[cx, 0, cz]}>
      <mesh
        geometry={boite(l, 0.3, p, 0.15, 6)}
        material={matPelage(m.parvis, m.lait)}
        position={[0, -0.17, 0]}
        receiveShadow
      />
      <mesh
        geometry={boite(l - 0.04, 0.5, p - 0.04, 0.24, 6)}
        material={mat(m.parvisBord)}
        position={[0, -0.56, -0.02]}
      />
      <mesh
        geometry={boite(l - 0.3, 0.3, p - 0.3, 0.15, 6)}
        material={mat(palette.sol.terreFoncee)}
        position={[0, -0.9, -0.05]}
      />
    </group>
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
 * Le marché du village dans la Prairie (J3) : la barrière et son portillon, le parvis, les
 * villageois qui attendent avec leur bulle de commande (arrivée, attente, départ, seul ou avec
 * le cochon d'Inde confié), et les emplacements de la mangeoire et de l'abreuvoir.
 * Sans `marche`, seuls la barrière et le parvis (décor) sont dessinés.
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
  placement,
  deplacement,
}: {
  palette: Palette;
  marche: MarcheEnScene | null | undefined;
  /** Où sont les objets (la mangeoire, l'abreuvoir, et le foin et le biberon qu'ils remplacent). */
  placement: PlacementEnScene;
  /** Déplacement en cours (l'objet acheté levé suit la case visée). */
  deplacement?: DeplacementEnScene | null | undefined;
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
      <Parvis palette={palette} />
      <Barriere palette={palette} ouvert={enRoute} mouvementReduit={mouvementReduit} />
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
        />
      ))}
      {marche &&
        ACHATS_EMPLACEMENT.map((achat) => (
          <Emplacement
            key={achat}
            achat={achat}
            etat={marche.emplacements[achat]}
            palette={palette}
            placement={placement}
            deplacement={deplacement}
            mouvementReduit={mouvementReduit}
            onToucher={onToucherEmplacement}
            onAutre={onAutre}
          />
        ))}
    </group>
  );
}
