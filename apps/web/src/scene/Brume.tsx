import { useMemo, type JSX } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace, SphereGeometry } from 'three';
import { TEXTES_MARCHE } from '@foliii/content';
import { GEO, MAT_INVISIBLE } from './partage';
import { SEUIL_GLISSE } from './CochonPromeneur';
import type { BrumeEnScene } from './Pre';
import { centreRect, rectZone } from './zonesPlan';
import { hasardFixe } from './plan';
import type { Palette } from './palettes';

/** Boule de brume : comme les nuages peints du ciel (crème, ourlet plus foncé dessous). */
const GEO_BOULE = new SphereGeometry(1, 16, 12);
const materiaux = new Map<string, MeshBasicMaterial>();
const matPlat = (couleur: string) => {
  let m = materiaux.get(couleur);
  if (!m) {
    m = new MeshBasicMaterial({ color: couleur });
    materiaux.set(couleur, m);
  }
  return m;
};

/**
 * La brume du monde plus grand : sur la case de zone où la prochaine zone peut aller, quelques
 * gros nuages de coton posés au ras du vide, et une pastille avec le prix (ou le cadenas et le
 * niveau). Toucher la brume ou la pastille ouvre la carte d'achat. Pas d'ombre, pas d'animation :
 * décor léger (un appel de dessin par boule, une dizaine au plus).
 */
export function Brume({
  brume,
  taille,
  palette,
  onToucher,
}: {
  brume: BrumeEnScene;
  palette: Palette;
  taille: number;
  onToucher?: (() => void) | undefined;
}): JSX.Element {
  const r = rectZone(brume.zone, taille);
  const { x, z } = centreRect(r);
  const l = r.xMax - r.xMin;
  const p = r.zMax - r.zMin;
  const boules = useMemo(() => {
    const liste: Array<{ p: [number, number, number]; s: number }> = [];
    const n = Math.max(4, Math.min(10, Math.round((l * p) / 9)));
    for (let k = 0; k < n; k++) {
      const a = hasardFixe(k, brume.zone.colonne + 7);
      const b = hasardFixe(brume.zone.rangee + 3, k);
      liste.push({
        p: [(a - 0.5) * (l - 2.4), 0.2 + 0.3 * b, (b - 0.5) * (p - 2.4)],
        s: 1.3 + 0.7 * hasardFixe(k, k + 1),
      });
    }
    return liste;
  }, [l, p, brume.zone.colonne, brume.zone.rangee]);
  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    onToucher?.();
  };
  const T = TEXTES_MARCHE.libelles;
  const texte =
    brume.etat === 'niveau'
      ? T.niveau.replace('{n}', String(brume.niveau))
      : String(brume.prix);
  return (
    <group name="brume" position={[x, 0, z]} onClick={appui}>
      {boules.map((b, k) => (
        <group key={k} position={b.p}>
          <mesh
            geometry={GEO_BOULE}
            material={matPlat(palette.ambiance.nuageOmbre)}
            position={[0.06, -0.12, 0.06]}
            scale={[b.s, b.s * 0.5, b.s]}
          />
          <mesh
            geometry={GEO_BOULE}
            material={matPlat(palette.ambiance.nuage)}
            scale={[b.s * 0.97, b.s * 0.52, b.s * 0.97]}
          />
        </group>
      ))}
      {/* Zone d'appui : toute la case de zone (doigts d'enfant). */}
      <mesh
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        scale={[l, 1.2, p]}
        position={[0, 0.4, 0]}
      />
      <sprite position={[0, 2.2, 0]} scale={[4, 1.5, 1]} renderOrder={5}>
        <spriteMaterial map={texturePastille(texte, brume.etat === 'niveau')} depthTest={false} />
      </sprite>
    </group>
  );
}

const pastilles = new Map<string, CanvasTexture>();

/**
 * Pastille de la brume, dessinée une fois par texte : une pilule crème à bord blanc (comme la
 * pastille des pièces), une pièce (prix) ou un cadenas (niveau à atteindre), puis le texte.
 */
function texturePastille(texte: string, cadenas: boolean): CanvasTexture {
  const cle = `${cadenas ? 'c' : 'p'}|${texte}`;
  const deja = pastilles.get(cle);
  if (deja) return deja;
  const toile = document.createElement('canvas');
  toile.width = 320;
  toile.height = 120;
  const g = toile.getContext('2d');
  if (g) {
    const pilule = (x: number, y: number, l: number, h: number) => {
      g.beginPath();
      g.roundRect(x, y, l, h, h / 2);
    };
    pilule(6, 6, 308, 108);
    g.fillStyle = '#ffffff';
    g.fill();
    pilule(14, 14, 292, 92);
    const degrade = g.createLinearGradient(0, 14, 0, 106);
    degrade.addColorStop(0, '#fff3c8');
    degrade.addColorStop(1, '#f3dcb0');
    g.fillStyle = degrade;
    g.fill();
    if (cadenas) {
      g.lineWidth = 9;
      g.strokeStyle = '#8a6a4a';
      g.beginPath();
      g.arc(66, 50, 15, Math.PI, 0);
      g.stroke();
      g.fillStyle = '#c99a5b';
      g.beginPath();
      g.roundRect(42, 50, 48, 38, 8);
      g.fill();
    } else {
      g.fillStyle = '#d9a520';
      g.beginPath();
      g.arc(66, 60, 30, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f6cf45';
      g.beginPath();
      g.arc(66, 60, 22, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#4a3b2c';
    g.font = `800 ${cadenas ? 40 : 52}px Nunito, "Nunito Variable", system-ui, sans-serif`;
    g.textBaseline = 'middle';
    g.fillText(texte, 110, 62, 190);
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  pastilles.set(cle, t);
  return t;
}
