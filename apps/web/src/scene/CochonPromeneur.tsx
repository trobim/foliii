import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { VISAGES } from '@foliii/content';
import type { Group, Mesh, SpriteMaterial } from 'three';
import { CochonLowPoly } from './CochonLowPoly';
import { GEO, mat, textureEmoji } from './partage';
import type { Palette } from './palettes';
import { DEPARTS, ECART, ENCLOS } from './plan';
import type { CochonEnScene } from './Prairie';

/** Positions de tous les cochons d'Inde, partagées pour ne jamais se chevaucher. */
export type Positions = Map<string, { x: number; z: number }>;

interface Props {
  cochon: CochonEnScene;
  index: number;
  palette: Palette;
  selectionne: boolean;
  onSelection: (id: string) => void;
  positions: RefObject<Positions>;
}

interface Etat {
  x: number;
  z: number;
  cibleX: number;
  cibleZ: number;
  marche: boolean;
  attente: number;
  angle: number;
}

const VITESSE = 0.75; // unités par seconde : une promenade tranquille
const MARGE = 0.55; // ne pas frôler la clôture
const DUREE_SAUT = 0.6;
const DUREE_EMOJI = 1.4;
const TAILLE_VISAGE = 0.8;
const TAILLE_EMOJI = 0.75;

function auHasard(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/** Un cochon d'Inde qui se promène dans l'enclos, avec son visage d'humeur au-dessus. */
export function CochonPromeneur({
  cochon,
  index,
  palette,
  selectionne,
  onSelection,
  positions,
}: Props) {
  const { heros, humeur, animation } = cochon;
  const [departX, departZ] = DEPARTS[index % DEPARTS.length] ?? [0, 0];

  const racine = useRef<Group>(null);
  const modele = useRef<Group>(null);
  const anneau = useRef<Mesh>(null);
  const envol = useRef<Group>(null);
  const envolMat = useRef<SpriteMaterial>(null);
  const etat = useRef<Etat | null>(null);
  const nPrecedent = useRef(animation?.n);
  const sautDemande = useRef(false);
  const sautDebut = useRef<number | null>(null);

  // Une nouvelle action (animation.n change) : petit saut joyeux et émoji qui s'envole.
  const n = animation?.n;
  useEffect(() => {
    if (n !== undefined && n !== nPrecedent.current) sautDemande.current = true;
    nPrecedent.current = n;
  }, [n]);

  // Remet le curseur normal si le cochon d'Inde disparaît sous la souris.
  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    [],
  );

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    const e = (etat.current ??= {
      x: departX,
      z: departZ,
      cibleX: departX,
      cibleZ: departZ,
      marche: false,
      attente: auHasard(0.4, 1.8),
      angle: 0.6 + index * 1.7,
    });
    const autres = [...positions.current.entries()]
      .filter(([id]) => id !== heros.id)
      .map(([, p]) => p);
    const tropPres = (x: number, z: number) =>
      autres.some((p) => Math.hypot(p.x - x, p.z - z) < ECART);

    if (!e.marche) {
      e.attente -= dt;
      if (e.attente <= 0) {
        // Choisit un nouveau coin de l'enclos, loin des copains.
        for (let essai = 0; essai < 12; essai++) {
          const x = auHasard(ENCLOS.xMin + MARGE, ENCLOS.xMax - MARGE);
          const z = auHasard(ENCLOS.zMin + MARGE, ENCLOS.zMax - MARGE);
          if (Math.hypot(x - e.x, z - e.z) > 1 && !tropPres(x, z)) {
            e.cibleX = x;
            e.cibleZ = z;
            e.marche = true;
            break;
          }
        }
        if (!e.marche) e.attente = auHasard(0.5, 1.5);
      }
    } else {
      const dx = e.cibleX - e.x;
      const dz = e.cibleZ - e.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.05) {
        e.marche = false;
        e.attente = auHasard(1.2, 4);
      } else {
        const pas = Math.min(distance, VITESSE * dt);
        const nx = e.x + (dx / distance) * pas;
        const nz = e.z + (dz / distance) * pas;
        const seRapproche = autres.some(
          (p) => Math.hypot(p.x - nx, p.z - nz) < Math.max(ECART, Math.hypot(p.x - e.x, p.z - e.z)),
        );
        if (tropPres(nx, nz) && seRapproche) {
          // Un copain sur le chemin : on s'arrête poliment et on repart ailleurs.
          e.marche = false;
          e.attente = auHasard(0.3, 1);
        } else {
          e.x = nx;
          e.z = nz;
        }
        // Se tourne doucement vers sa direction de marche.
        const visee = Math.atan2(dx, dz);
        const ecart = Math.atan2(Math.sin(visee - e.angle), Math.cos(visee - e.angle));
        e.angle += ecart * Math.min(1, dt * 8);
      }
    }
    positions.current.set(heros.id, { x: e.x, z: e.z });

    // Saut joyeux.
    if (sautDemande.current) {
      sautDemande.current = false;
      sautDebut.current = t;
    }
    const u = sautDebut.current === null ? 1 : (t - sautDebut.current) / DUREE_SAUT;
    const saut = u < 1 ? Math.sin(u * Math.PI) * 0.6 : 0;
    const dandine = e.marche ? Math.abs(Math.sin(t * 11)) * 0.05 : 0;
    const respire = 1 + Math.sin(t * 3 + index) * 0.025;

    if (racine.current) racine.current.position.set(e.x, 0, e.z);
    if (modele.current) {
      modele.current.position.y = saut + dandine;
      modele.current.rotation.y = e.angle;
      modele.current.rotation.z = e.marche ? Math.sin(t * 11) * 0.04 : 0;
      modele.current.scale.set(1, respire * (u < 1 ? 1 + saut * 0.15 : 1), 1);
    }
    if (anneau.current) anneau.current.scale.setScalar(1 + Math.sin(t * 4) * 0.06);

    // Émoji qui monte et disparaît.
    const v = sautDebut.current === null ? 1 : (t - sautDebut.current) / DUREE_EMOJI;
    if (envol.current) {
      envol.current.position.y = 1.95 + Math.min(v, 1) * 1.1;
      envol.current.visible = v < 1;
    }
    if (envolMat.current) envolMat.current.opacity = v < 1 ? 1 - v * v : 0;
  });

  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    onSelection(heros.id);
  };

  return (
    <group ref={racine} position={[departX, 0, departZ]}>
      {selectionne && (
        <mesh
          ref={anneau}
          geometry={GEO.anneau}
          material={mat(palette.selection)}
          position={[0, 0.04, 0]}
        />
      )}
      <group
        ref={modele}
        onClick={appui}
        onPointerOver={(ev) => {
          ev.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <CochonLowPoly heros={heros} palette={palette} />
      </group>
      {/* Visage d'humeur : un sprite toujours tourné vers la caméra, jamais caché */}
      <sprite position={[0, 1.4, 0]} scale={[TAILLE_VISAGE, TAILLE_VISAGE, 1]} renderOrder={10}>
        <spriteMaterial
          map={textureEmoji(VISAGES[humeur], palette.bulle)}
          depthTest={false}
          toneMapped={false}
        />
      </sprite>
      {animation && (
        <group ref={envol} position={[0, 1.5, 0]} visible={false}>
          <sprite scale={[TAILLE_EMOJI, TAILLE_EMOJI, 1]} renderOrder={11}>
            <spriteMaterial
              ref={envolMat}
              map={textureEmoji(animation.emoji)}
              transparent
              opacity={0}
              depthTest={false}
              toneMapped={false}
            />
          </sprite>
        </group>
      )}
    </group>
  );
}
