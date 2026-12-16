/**
 * La porte de glace (J7, rendu NEIGE-A choisi par Fabio) : le même gabarit que la porte magique
 * des villageois (brique 2 × 2, portePlan.ts), en glace bleu pâle et neige dodue. Fermée (avant
 * le niveau de déblocage) : un voile de givre bouche l'arche et une pancarte en bois montre le
 * cadenas et le niveau. Ouverte : un tourbillon bleu et blanc tourne dans l'arche et une petite
 * brume froide s'en échappe. On la touche pour partir au Mont Givre (ou pour rentrer, sur l'île).
 *
 * Modèle : l'arche Meshy de la porte magique (`porte-arche.glb`), recolorée en glace par la
 * clarté de sa texture (`teinte` de Modele.tsx), plus un bonnet de neige et des glaçons ronds en
 * code. Le modèle Meshy propre à la porte de glace (image Gemini `tools/meshy/images/
 * neige-porte-glace.png`) attend des crédits Meshy.
 */
import { useEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  MeshBasicMaterial,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type Sprite,
} from 'three';
import { Modele } from './Modele';
import {
  Bloc,
  GEO,
  MAT_INVISIBLE,
  OmbreDouce,
  boite,
  mat,
  matBrillant,
  matPelage,
  melange,
} from './partage';
import { EPAISSEUR_TUILE, GEO_TUILE } from './Decor';
import { couleurTuile } from './tuiles';
import type { PlacePorteGlace } from './porteGlacePlan';
import type { Palette } from './palettes';
import { PORTE, type PosePorte } from './portePlan';
import { SEUIL_GLISSE } from './CochonPromeneur';

/** Ouverture de l'arche (comme Porte.tsx) : centre en hauteur (× hauteur), rayon (× largeur). */
const OUVERTURE = { y: 0.45, rayon: 0.15, allonge: 1.8 } as const;

const GEO_DISQUE = new CircleGeometry(1, 40);
const GEO_GLACON = new CapsuleGeometry(0.5, 0.9, 6, 12);

const textures = new Map<string, CanvasTexture>();

/** Tourbillon bleu et blanc (une texture 128 × 128 par jeu de couleurs). */
function textureTourbillon(couleurs: readonly [string, string, string]): CanvasTexture {
  const cle = `tourbillon|${couleurs.join(',')}`;
  const deja = textures.get(cle);
  if (deja) return deja;
  const n = 128;
  const toile = document.createElement('canvas');
  toile.width = n;
  toile.height = n;
  const ctx = toile.getContext('2d');
  if (ctx) {
    const [coeur, bras, bord] = couleurs;
    const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, coeur);
    g.addColorStop(0.6, bras);
    g.addColorStop(0.97, bord);
    g.addColorStop(1, bord);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
    ctx.strokeStyle = coeur;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    for (const depart of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
      ctx.beginPath();
      for (let k = 0; k <= 36; k++) {
        const a = depart + k * 0.17;
        const r = 3 + k * 1.45;
        const x = n / 2 + Math.cos(a) * r;
        const y = n / 2 + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  textures.set(cle, t);
  return t;
}

/** Bouffée de brume froide : un rond flou (une texture 64 × 64). */
function textureBrume(couleur: string): CanvasTexture {
  const cle = `brume|${couleur}`;
  const deja = textures.get(cle);
  if (deja) return deja;
  const n = 64;
  const toile = document.createElement('canvas');
  toile.width = n;
  toile.height = n;
  const ctx = toile.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, couleur);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  textures.set(cle, t);
  return t;
}

/** Pancarte : étiquette crème avec le cadenas et le niveau (« 10 »), comme sur le rendu NEIGE-A. */
function texturePancarte(palette: Palette, niveau: number): CanvasTexture {
  const m = palette.marche;
  const cle = ['pancarte', niveau, m.bulle, m.trait, m.cadenas, m.cadenasAnse].join('|');
  const deja = textures.get(cle);
  if (deja) return deja;
  const l = 256;
  const h = 160;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const tex = new CanvasTexture(toile);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const dessiner = () => {
    const ctx = toile.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, l, h);
    ctx.fillStyle = m.trait;
    ctx.beginPath();
    ctx.roundRect(8, 18, l - 16, h - 36, 56);
    ctx.fill();
    ctx.fillStyle = m.bulle;
    ctx.beginPath();
    ctx.roundRect(14, 24, l - 28, h - 48, 50);
    ctx.fill();
    // Cadenas
    const cx = 74;
    const cy = h / 2 + 4;
    ctx.lineWidth = 12;
    ctx.strokeStyle = m.cadenasAnse;
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 19, Math.PI, 0);
    ctx.lineTo(cx + 19, cy);
    ctx.moveTo(cx - 19, cy);
    ctx.lineTo(cx - 19, cy - 12);
    ctx.stroke();
    ctx.fillStyle = m.cadenas;
    ctx.beginPath();
    ctx.roundRect(cx - 31, cy - 8, 62, 44, 14);
    ctx.fill();
    ctx.fillStyle = m.trait;
    ctx.beginPath();
    ctx.arc(cx, cy + 13, 7, 0, Math.PI * 2);
    ctx.fill();
    // Niveau
    ctx.font = '800 76px Nunito, "Baloo 2", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = m.trait;
    ctx.fillText(String(niveau), 172, h / 2 + 5);
    tex.needsUpdate = true;
  };
  dessiner();
  // La police arrondie arrive parfois après le premier dessin : on redessine une fois.
  void document.fonts?.ready.then(dessiner);
  textures.set(cle, tex);
  return tex;
}

/** Arche de secours (pendant le chargement du modèle) : piliers et arche de glace en feutre. */
function PorteGlaceSecours({ palette }: { palette: Palette }) {
  const n = palette.neige;
  const l = PORTE.largeur;
  const h = PORTE.hauteur;
  return (
    <group>
      {[-1, 1].map((cote) => (
        <Bloc
          key={cote}
          g="capsule"
          c={n.glace}
          f="pelage"
          v={n.glaceClair}
          p={[cote * l * 0.36, h * 0.36, 0]}
          s={[l * 0.22, h * 0.36, l * 0.22]}
        />
      ))}
      <Bloc
        g="tore"
        c={n.glace}
        f="pelage"
        v={n.glaceClair}
        p={[0, h * 0.72, 0]}
        s={[l * 0.72, l * 0.72, l * 1.4]}
        r={[Math.PI / 2, 0, 0]}
      />
      <Bloc g="galet" c={n.neige} f="pelage" v={n.glaceClair} p={[0, 0.06, 0]} s={[l, 0.12, l]} />
    </group>
  );
}

/** Neige sur l'arche : (x × largeur, y × hauteur, rayon), du pilier gauche au pilier droit. */
const NEIGE_ARCHE: ReadonlyArray<readonly [number, number, number]> = [
  [-0.37, 0.64, 0.19],
  [-0.24, 0.74, 0.22],
  [0, 0.79, 0.26],
  [0.24, 0.74, 0.22],
  [0.37, 0.64, 0.19],
];

/** Glaçons ronds sous le haut de l'arche (fraction de la largeur, longueur). */
const GLACONS: ReadonlyArray<readonly [number, number]> = [
  [-0.3, 0.2],
  [-0.2, 0.13],
  [0.19, 0.16],
  [0.29, 0.22],
];

export interface PorteGlaceProps {
  pose: PosePorte;
  palette: Palette;
  /** Ouverte (niveau atteint) : tourbillon et brume ; fermée : givre, pancarte et cadenas. */
  ouverte: boolean;
  /** Niveau écrit sur la pancarte de la porte fermée (NEIGE.niveauDeblocage). */
  niveau?: number | undefined;
  /** Appui sur la porte (zone généreuse, pancarte comprise ; un glissé ne touche pas). */
  onToucher?: (() => void) | undefined;
  mouvementReduit?: boolean | undefined;
  nom?: string | undefined;
}

/** La porte de glace debout à sa pose (voir l'en-tête du fichier). */
export function PorteGlace({
  pose,
  palette,
  ouverte,
  niveau = 10,
  onToucher,
  mouvementReduit = false,
  nom = 'porte-de-glace',
}: PorteGlaceProps): JSX.Element {
  const n = palette.neige;
  const l = PORTE.largeur;
  const h = PORTE.hauteur;
  const halo = useRef<Mesh>(null);
  const brumes = useRef<Array<Sprite | null>>([]);
  const curseur = useRef(false);
  const teinte = useMemo(
    () => ({ sombre: n.glaceVive, clair: n.glaceClair }),
    [n.glaceVive, n.glaceClair],
  );
  const tourbillon = useMemo(
    () =>
      new MeshBasicMaterial({
        map: textureTourbillon(n.tourbillon),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [n.tourbillon],
  );
  const brume = useMemo(() => textureBrume(n.brume), [n.brume]);
  useEffect(() => () => tourbillon.dispose(), [tourbillon]);
  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );

  useFrame(({ clock }) => {
    const t = mouvementReduit ? 0 : clock.elapsedTime;
    if (halo.current) {
      halo.current.rotation.z = -t * 1.1;
      halo.current.scale.setScalar(1 + Math.sin(t * 2.2) * 0.03);
    }
    brumes.current.forEach((s, k) => {
      if (!s) return;
      // Chaque bouffée sort de l'arche, glisse devant au ras du sol et s'efface, puis recommence.
      const u = mouvementReduit ? 0.35 : (t * 0.22 + k / 4) % 1;
      const cote = (k % 2 === 0 ? -1 : 1) * (0.2 + 0.25 * u);
      s.position.set(cote * l * 0.4, 0.18 + u * 0.12, 0.25 + u * 0.75);
      s.scale.setScalar(0.55 + u * 0.7);
      s.material.opacity = 0.55 * Math.sin(Math.PI * u);
    });
  });

  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    onToucher?.();
  };

  const yOuverture = OUVERTURE.y * h;
  const rOuverture = OUVERTURE.rayon * l;
  return (
    <group
      name={nom}
      position={[pose.x, 0, pose.z]}
      rotation={[0, pose.angle, 0]}
      onClick={appui}
      onPointerOver={(ev) => {
        if (!onToucher) return;
        ev.stopPropagation();
        document.body.style.cursor = 'pointer';
        curseur.current = true;
      }}
      onPointerOut={() => {
        if (curseur.current) document.body.style.cursor = '';
        curseur.current = false;
      }}
    >
      <OmbreDouce c={palette.lumiere.ombre} p={[0, 0, 0.1]} s={[l * 1.05, l * 0.8]} opacite={0.3} />
      <Modele
        nom="porte"
        taille={l}
        axe="x"
        ombre={false}
        teinte={teinte}
        secours={<PorteGlaceSecours palette={palette} />}
      />
      {/* Bonnet de neige dodu sur le haut de l'arche, et glaçons ronds dessous */}
      {NEIGE_ARCHE.map(([x, y, r], k) => (
        <mesh
          key={k}
          geometry={GEO.boule}
          material={matPelage(n.neige, n.glaceClair)}
          position={[x * l, y * h, 0]}
          scale={[r * 1.9, r * 1.35, r * 1.6]}
        />
      ))}
      {GLACONS.map(([x, lg], k) => (
        <mesh
          key={k}
          geometry={GEO_GLACON}
          material={matPelage(n.glaceClair, n.neige)}
          position={[x * l, h * 0.66 - lg * 0.6, 0.1]}
          scale={[0.08, lg, 0.08]}
        />
      ))}
      {ouverte ? (
        <>
          <group
            position={[0, yOuverture, 0.05]}
            scale={[rOuverture * 1.3, rOuverture * 1.3 * 1.9, 1]}
          >
            <mesh ref={halo} geometry={GEO_DISQUE} material={tourbillon} renderOrder={3} />
          </group>
          {[0, 1, 2, 3].map((k) => (
            <sprite
              key={k}
              ref={(s) => {
                brumes.current[k] = s;
              }}
              renderOrder={4}
            >
              <spriteMaterial
                map={brume}
                transparent
                depthWrite={false}
                opacity={0}
                toneMapped={false}
              />
            </sprite>
          ))}
        </>
      ) : (
        <>
          {/* Voile de givre qui bouche l'arche */}
          <mesh
            geometry={GEO_DISQUE}
            material={matBrillant(n.givre)}
            position={[0, yOuverture, 0.03]}
            scale={[rOuverture * 1.3, rOuverture * 1.3 * 1.9, 1]}
          />
          <Pancarte palette={palette} niveau={niveau} />
        </>
      )}
      {/* Zone d'appui invisible : toute l'arche, plus large (doigts d'enfant) */}
      <mesh
        name="zone-porte-de-glace"
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        scale={[l * 1.1, h, l * 0.9]}
        position={[0, h / 2, 0.1]}
      />
    </group>
  );
}

/** Pancarte en bois plantée devant la porte fermée, à droite : cadenas et niveau. */
function Pancarte({ palette, niveau }: { palette: Palette; niveau: number }) {
  const m = palette.marche;
  const face = useMemo(
    () =>
      new MeshBasicMaterial({
        map: texturePancarte(palette, niveau),
        transparent: true,
        toneMapped: false,
      }),
    [palette, niveau],
  );
  useEffect(() => () => face.dispose(), [face]);
  const bois = m.panneau;
  const L = 0.62;
  const H = 0.4;
  const planche = useRef<Group>(null);
  return (
    <group position={[PORTE.largeur * 0.52, 0, 0.62]} rotation={[0, -0.35, 0]}>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.45, 0.35]} opacite={0.3} />
      <Bloc
        g="capsule"
        c={melange(bois, m.trait, 0.15)}
        p={[0, 0.32, -0.03]}
        s={[0.1, 0.42, 0.1]}
      />
      <group ref={planche} position={[0, 0.72, 0]}>
        <Bloc
          g="galet"
          c={melange(bois, m.trait, 0.3)}
          p={[0, 0, -0.02]}
          s={[L + 0.08, H + 0.08, 0.08]}
        />
        <Bloc
          g="galet"
          c={bois}
          f="pelage"
          v={melange(bois, m.lait, 0.45)}
          p={[0, 0, 0.01]}
          s={[L, H, 0.08]}
        />
        {/* Petit bonnet de neige sur la planche */}
        <Bloc
          g="galet"
          c={palette.neige.neige}
          f="pelage"
          v={palette.neige.glaceClair}
          p={[0, H / 2 + 0.03, 0]}
          s={[L * 0.9, 0.08, 0.1]}
        />
        <mesh
          geometry={GEO.plan}
          material={face}
          position={[0, 0, 0.055]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[L * 0.94, 1, H * 0.94]}
        />
      </group>
    </group>
  );
}

/**
 * La porte de glace sur la ferme : sa dalle de neige collée au bord gauche de l'île (tuiles de
 * neige sans joint, couche de neige et tranche de terre comme l'île), et la porte dessus
 * (porteGlacePlan.ts). Décor : pas d'ombre en direct.
 */
export function PorteGlaceFerme({
  place,
  ...props
}: Omit<PorteGlaceProps, 'pose'> & { place: PlacePorteGlace }): JSX.Element {
  const { palette } = props;
  const { dalle } = place;
  const l = dalle.xMax - dalle.xMin;
  const p = dalle.zMax - dalle.zMin;
  const cx = (dalle.xMin + dalle.xMax) / 2;
  const cz = (dalle.zMin + dalle.zMax) / 2;
  const tuiles: Array<[number, number]> = [];
  for (let x = dalle.xMin + 0.5; x < dalle.xMax; x++) {
    for (let z = dalle.zMin + 0.5; z < dalle.zMax; z++) tuiles.push([x, z]);
  }
  const s = palette.sol;
  return (
    <group>
      {tuiles.map(([x, z]) => (
        <mesh
          key={`${x},${z}`}
          geometry={GEO_TUILE}
          material={mat(couleurTuile(palette, 'neige', x, z))}
          position={[x, -EPAISSEUR_TUILE / 2, z]}
          receiveShadow
        />
      ))}
      {/* Socle : il entre un peu sous l'île pour que les deux tranches n'en fassent qu'une. */}
      <group position={[cx + RECOUVREMENT / 2, 0, cz]}>
        <mesh
          geometry={boite(l + RECOUVREMENT + 0.06, 0.3, p + 0.06, 0.15, 6)}
          material={mat(palette.neige.neigeOmbre)}
          position={[0, -0.21, 0]}
        />
        <mesh
          geometry={boite(l + RECOUVREMENT + 0.02, 0.55, p + 0.02, 0.27, 6)}
          material={mat(s.terre)}
          position={[0, -0.6, 0]}
        />
        <mesh
          geometry={boite(l + RECOUVREMENT - 0.16, 0.3, p - 0.16, 0.15, 6)}
          material={mat(s.terreFoncee)}
          position={[0, -0.95, 0]}
        />
      </group>
      {/* Quelques boules de neige au pied */}
      {[
        [dalle.xMin + 0.3, dalle.zMax - 0.25, 0.14],
        [dalle.xMin + 0.55, dalle.zMax - 0.18, 0.1],
        [dalle.xMax - 0.25, dalle.zMin + 0.3, 0.12],
      ].map(([x, z, r], k) => (
        <mesh
          key={k}
          geometry={GEO.boule}
          material={matPelage(palette.neige.neige, palette.neige.glaceClair)}
          position={[x!, r! * 0.6, z!]}
          scale={[r! * 2, r! * 1.7, r! * 2]}
        />
      ))}
      <PorteGlace pose={place.pose} {...props} />
    </group>
  );
}

/** La dalle glisse de tant sous le bord de l'île (sa tranche se fond dans celle de l'île). */
const RECOUVREMENT = 0.4;
