import { useRef, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { matNuage } from './Nuages';
import {
  AdditiveBlending,
  BoxGeometry,
  SphereGeometry,
  CanvasTexture,
  CircleGeometry,
  MeshBasicMaterial,
  SRGBColorSpace,
  type Mesh,
} from 'three';
import { OmbreDouce } from './partage';
import type { Palette } from './palettes';
import { PORTE, presDe, type PosePorte } from './portePlan';

/** Qui passe près des portes magiques en ce moment (clé → position au sol). */
export type Passants = Map<string, { x: number; z: number }>;

/**
 * Ordres de dessin : le décor (0), puis le « monde caché » derrière une porte éveillée (1), qui
 * n'écrit que la profondeur, puis ceux qui passent la porte (2) : la partie d'eux déjà derrière la
 * porte est cachée par le monde caché. Le décor, dessiné avant, n'est jamais effacé.
 */
export const ORDRE_CACHE = 1;
export const ORDRE_PASSANT = 2;

/** Le monde caché : une boîte invisible qui n'écrit que la profondeur. */
const MAT_CACHE = new MeshBasicMaterial({ colorWrite: false });
const GEO_CACHE = new BoxGeometry(1, 1, 1);

/**
 * Ouverture de l'arche dans le modèle (part de la largeur et de la hauteur de la porte) : centrée,
 * un peu plus basse que le milieu, deux fois plus haute que large.
 */
const OUVERTURE = { x: 0, y: 0.45, rayon: 0.15, allonge: 1.8 } as const;

let tourbillon: CanvasTexture | null = null;

/** Halo du tourbillon (rose et lilas, doux) : une seule texture 128 × 128 pour toutes les portes. */
function textureTourbillon(): CanvasTexture {
  if (tourbillon) return tourbillon;
  const n = 128;
  const toile = document.createElement('canvas');
  toile.width = n;
  toile.height = n;
  const ctx = toile.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,190,235,0.85)');
    g.addColorStop(0.7, 'rgba(200,170,255,0.35)');
    g.addColorStop(1, 'rgba(200,170,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
    // Deux bras de spirale plus clairs : on voit le tourbillon tourner.
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const depart of [0, Math.PI]) {
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = depart + k * 0.16;
        const r = 4 + k * 1.2;
        const x = n / 2 + Math.cos(a) * r;
        const y = n / 2 + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  tourbillon = new CanvasTexture(toile);
  tourbillon.colorSpace = SRGBColorSpace;
  return tourbillon;
}

/**
 * Porte magique (voir portePlan.ts) : une arche de nuages (clairière dans les nuages), un halo de
 * tourbillon qui tourne doucement et s'illumine quand quelqu'un passe, et le « monde caché »
 * derrière elle, qui efface ceux qui sont déjà passés de l'autre côté. Réutilisable pour les
 * voyages vers les mondes : il suffit d'une pose et d'une carte des passants.
 */
export function Porte({
  pose,
  palette,
  passants,
  nom,
  mouvementReduit = false,
}: {
  pose: PosePorte;
  palette: Palette;
  passants: RefObject<Passants>;
  nom: string;
  mouvementReduit?: boolean | undefined;
}): JSX.Element {
  const cache = useRef<Mesh>(null);
  const halo = useRef<Mesh>(null);
  const eveil = useRef(0);
  const materiauHalo = useRef<MeshBasicMaterial>(null);

  useFrame(({ clock }, delta) => {
    let quelquun = false;
    for (const q of passants.current.values()) {
      if (presDe(pose, q.x, q.z)) {
        quelquun = true;
        break;
      }
    }
    if (cache.current) cache.current.visible = quelquun;
    // L'éveil monte vite et redescend doucement.
    const cible = quelquun ? 1 : 0;
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * (quelquun ? 6 : 1.5));
    eveil.current = mouvementReduit ? cible : eveil.current + (cible - eveil.current) * k;
    const t = mouvementReduit ? 0 : clock.elapsedTime;
    if (halo.current) {
      halo.current.rotation.z = -t * (0.6 + eveil.current * 1.6);
      const pouls = 1 + Math.sin(t * 2.4) * 0.04;
      halo.current.scale.setScalar(pouls * (1 + eveil.current * 0.12));
    }
    if (materiauHalo.current) materiauHalo.current.opacity = 0.18 + eveil.current * 0.55;
  });

  const l = PORTE.largeur;
  const h = PORTE.hauteur;
  const c = PORTE.cache;
  return (
    <group name={nom} position={[pose.x, 0, pose.z]} rotation={[0, pose.angle, 0]}>
      {/* Ombre douce seulement devant la porte : derrière, le monde caché l'effacerait. */}
      <OmbreDouce
        c={palette.lumiere.ombre}
        p={[0.05, 0, l * 0.3]}
        s={[l * 1.05, l * 0.5]}
        opacite={0.35}
      />
      {/* Clairière dans les nuages (Fabio, 19 décembre 2026) : la porte est une arche de nuages. */}
      <ArcheNuages couleur={palette.ambiance.nuage} />
      {/* Halo du tourbillon, juste devant l'ouverture (étiré en hauteur comme elle) */}
      <group position={[OUVERTURE.x * l, OUVERTURE.y * h, 0.06]} scale={[1, OUVERTURE.allonge, 1]}>
        <mesh ref={halo} geometry={GEO_HALO} renderOrder={3}>
          <meshBasicMaterial
            ref={materiauHalo}
            map={textureTourbillon()}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            toneMapped={false}
            opacity={0.18}
          />
        </mesh>
      </group>
      {/* Le monde caché, derrière la porte (seulement quand quelqu'un passe) */}
      <mesh
        ref={cache}
        geometry={GEO_CACHE}
        material={MAT_CACHE}
        visible={false}
        scale={[c.demiLargeur * 2, c.hauteur, c.profondeur]}
        position={[0, c.hauteur / 2, -c.profondeur / 2 - 0.02]}
        renderOrder={ORDRE_CACHE}
      />
    </group>
  );
}

/** Disque du halo (rayon en unités de la scène, proportionnel à la largeur de la porte). */
const GEO_HALO = new CircleGeometry(OUVERTURE.rayon * PORTE.largeur * 1.4, 40);

/** Arche de nuages : deux gros piliers moelleux et un nuage par-dessus, l'ouverture au milieu. */
function ArcheNuages({ couleur }: { couleur: string }) {
  const m = matNuage(couleur);
  const l = PORTE.largeur;
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh
            geometry={GEO_BOULE_ARCHE}
            material={m}
            position={[s * l * 0.62, 0.5, -0.1]}
            scale={[0.72, 0.75, 0.72]}
          />
          <mesh
            geometry={GEO_BOULE_ARCHE}
            material={m}
            position={[s * l * 0.6, 1.3, -0.1]}
            scale={[0.66, 0.7, 0.66]}
          />
          <mesh
            geometry={GEO_BOULE_ARCHE}
            material={m}
            position={[s * l * 0.45, 2.05, -0.1]}
            scale={0.66}
          />
        </group>
      ))}
      <mesh
        geometry={GEO_BOULE_ARCHE}
        material={m}
        position={[0, 2.45, -0.1]}
        scale={[1.05, 0.7, 0.7]}
      />
    </group>
  );
}

const GEO_BOULE_ARCHE = new SphereGeometry(1, 18, 12);
