/**
 * Restes de la porte de glace (J7), remplacée le 19 décembre 2026 par la place des cristaux
 * (CoinAventures.tsx) à la ferme et par la petite place du retour au Mont Givre : la brume froide
 * (halo des cristaux) et la pancarte « cadenas + niveau » du monde encore fermé.
 */
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace, type Group } from 'three';
import { Bloc, GEO, OmbreDouce, melange } from './partage';
import type { Palette } from './palettes';

const textures = new Map<string, CanvasTexture>();

/** Bouffée de brume froide : un rond flou (une texture 64 × 64). */
export function textureBrume(couleur: string): CanvasTexture {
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

/** Pancarte en bois plantée devant la porte fermée, à droite : cadenas et niveau. */
/** Pancarte « cadenas + niveau » ; `p` et `r` : sa place (par défaut, à droite de la porte). */
export function Pancarte({
  palette,
  niveau,
  p = [1.04, 0, 0.62],
  r = -0.35,
}: {
  palette: Palette;
  niveau: number;
  p?: readonly [number, number, number];
  r?: number;
}) {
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
    <group position={p as [number, number, number]} rotation={[0, r, 0]}>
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
