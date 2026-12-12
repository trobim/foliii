import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SOINS } from '@foliii/content';
import {
  CanvasTexture,
  Color,
  SRGBColorSpace,
  SpriteMaterial,
  Vector3,
  type Camera,
  type Group,
  type Sprite,
} from 'three';
import { melange } from './partage';
import type { Palette } from './palettes';

/**
 * Habillage de la barre, le même que l'interface (style.css, skill style-foliii) : contour blanc,
 * piste brun doux translucide, petit cœur rose, ombre brune douce. Les couleurs de remplissage
 * (bien, moyen, faible) restent celles de la palette du monde.
 */
export const HABILLAGE = {
  fond: 'rgba(74, 59, 44, 0.72)',
  contour: '#ffffff',
  coeur: '#f2607a',
  reflet: '#ffffff',
  ombre: 'rgba(74, 59, 44, 0.45)',
  /** Petit biberon de la barre du nid : bouteille bleu pâle, lait crème, tétine rose. */
  biberon: { bouteille: '#cdeeff', lait: '#fdf0d5', tetine: '#ff8fb8', bague: '#ffffff' },
} as const;

/** Icône à gauche de la barre : cœur (santé, propreté) ou biberon (nid douillet). */
export type IconeBarre = 'coeur' | 'biberon';

/**
 * Mesures de la barre juste au-dessus de la tête (ou du toit), en pixels CSS à l'écran
 * (constantes quel que soit le zoom) : une pilule épaisse au contour blanc, et un petit cœur
 * qui déborde à gauche.
 */
export const PX: Gabarit = {
  ecart: 4,
  /** Largeur de la pilule seule (sans le cœur qui dépasse à gauche). */
  barreLargeur: 50,
  barreHauteur: 14,
  /** Épaisseur du contour blanc. */
  contour: 2.5,
  /** Diamètre du cœur, plus haut que la pilule. */
  coeur: 20,
} as const;

/** Mesures d'une barre (pixels CSS). */
export type Gabarit = {
  ecart: number;
  barreLargeur: number;
  barreHauteur: number;
  contour: number;
  coeur: number;
};

/**
 * Barre fine (demande de Fabio, 12 décembre 2026 : les barres cachaient la scène) : environ
 * deux fois plus petite que PX, contour fin, petit cœur.
 */
export const PX_FIN: Gabarit = {
  ecart: 3,
  barreLargeur: 30,
  barreHauteur: 8,
  contour: 1.5,
  coeur: 12,
};

/**
 * Comment les barres se montrent (prototype, choix de Fabio à venir, `?barres=a|b|c`) :
 * - a : fines, toujours là ;
 * - b : fines, seulement quand il faut s'en occuper (ou quand on touche le cochon d'Inde) ;
 * - c : un petit cœur coloré seul, la barre fine n'apparaît qu'au toucher.
 */
export type ModeBarres = 'a' | 'b' | 'c';
export function lireModeBarres(recherche: string): ModeBarres {
  const m = new URLSearchParams(recherche).get('barres');
  return m === 'a' || m === 'c' ? m : 'b';
}
const MODE: ModeBarres =
  typeof window === 'undefined' ? 'b' : lireModeBarres(window.location.search);

/** La barre est-elle montrée ? Mode b : seulement sous le seuil « content », ou au toucher. */
export function barreVisible(mode: ModeBarres, sante: number, selectionne: boolean): boolean {
  if (mode === 'b') return selectionne || sante < SOINS.humeur.content;
  return true;
}

const PX_NORMAL = PX;

/** Part du cœur qui dépasse à gauche de la pilule (le reste chevauche son bout arrondi). */
const DEBORD_COEUR = 0.55;

/** Taille totale du sprite (px CSS) pour une pilule de `largeur` px. */
export function tailleBarre(
  largeur: number,
  g: Gabarit = PX,
): { largeur: number; hauteur: number } {
  return { largeur: largeur + g.coeur * DEBORD_COEUR, hauteur: g.coeur };
}

/** Plancher de la taille d'un pixel (unités) : très zoomé, la barre grandit avec la scène. */
export const UNITE_PIXEL_MIN = 0.8 / 46;

/**
 * Taille d'un pixel CSS en unités de la scène, à `distance` de la caméra, pour un canvas de
 * `hauteur` px (avec un plancher). Orthographique : 1 / zoom ; perspective : selon le champ.
 */
export function unitesParPixel(
  camera: Pick<Camera, 'type'> & { zoom?: number; fov?: number },
  hauteur: number,
  distance: number,
): number {
  const zoom = Math.max(camera.zoom ?? 1, 1e-3);
  const brut =
    camera.type === 'PerspectiveCamera' && camera.fov !== undefined
      ? (2 * distance * Math.tan((camera.fov * Math.PI) / 360)) / (zoom * Math.max(hauteur, 1))
      : 1 / Math.max(zoom, 1);
  return Math.max(UNITE_PIXEL_MIN, brut);
}

/** Hauteur du centre de la barre au-dessus du haut de la tête, en pixels. */
export const PX_CENTRE_BARRE = PX.ecart + PX.coeur / 2;
/** Hauteur du haut de la barre au-dessus du haut de la tête, en pixels. */
export const PX_HAUT_BARRE = PX.ecart + PX.coeur;

/** Couleur de la barre selon la santé (ou la propreté) : seuils de `SOINS.humeur`. */
export function couleurSante(sante: number, palette: Palette): string {
  if (sante >= SOINS.humeur.content) return palette.sante.bien;
  if (sante >= SOINS.humeur.bof) return palette.sante.moyen;
  return palette.sante.faible;
}

const hsl = { h: 0, s: 0, l: 0 };

/** Même teinte et même saturation (vues à l'écran), plus claire (ou plus sombre si `ecart` < 0). */
function eclaircir(couleur: string, ecart: number): string {
  new Color(couleur).getHSL(hsl, SRGBColorSpace);
  return `#${new Color().setHSL(hsl.h, hsl.s, Math.min(0.92, Math.max(0, hsl.l + ecart)), SRGBColorSpace).getHexString(SRGBColorSpace)}`;
}

/** Les trois teintes du remplissage brillant : haut clair, milieu, bas plus soutenu. */
export function teintesRemplissage(couleur: string): [string, string, string] {
  return [
    eclaircir(couleur, 0.14),
    couleur,
    // Bas plus soutenu : même teinte, un peu plus sombre (jamais vers le rouge).
    eclaircir(couleur, -0.1),
  ];
}

/** Remplissage arrondi au pas de 2 % : les barres de même valeur partagent leur texture. */
export function partArrondie(sante: number): number {
  return Math.round(Math.min(1, Math.max(0, sante / 100)) * 50) / 50;
}

/** Résolution de la texture (pixels de texture par pixel CSS) : nette sur écran Retina. */
const DENSITE = 4;

function pilule(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, h: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, l, h, h / 2);
}

function coeur(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number) {
  // Cœur dodu : deux lobes ronds et une pointe douce (taille t = largeur).
  ctx.beginPath();
  ctx.moveTo(cx, cy + t * 0.42);
  ctx.bezierCurveTo(cx - t * 0.62, cy + t * 0.02, cx - t * 0.48, cy - t * 0.46, cx, cy - t * 0.2);
  ctx.bezierCurveTo(cx + t * 0.48, cy - t * 0.46, cx + t * 0.62, cy + t * 0.02, cx, cy + t * 0.42);
  ctx.closePath();
}

/** Petit biberon dodu (largeur t), cerclé de blanc, tétine ronde en haut. */
function biberon(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, c: number) {
  const b = HABILLAGE.biberon;
  const l = t * 0.52;
  const h = t * 0.62;
  const x = cx - l / 2;
  const y = cy - h / 2 + t * 0.12;
  ctx.lineJoin = 'round';
  // Tétine (rond rose) puis bague blanche, sous le contour commun.
  ctx.beginPath();
  ctx.ellipse(cx, y - t * 0.14, t * 0.14, t * 0.15, 0, 0, Math.PI * 2);
  ctx.lineWidth = c * 1.4;
  ctx.strokeStyle = HABILLAGE.contour;
  ctx.stroke();
  ctx.fillStyle = b.tetine;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y, l, h, l * 0.38);
  ctx.stroke();
  ctx.fillStyle = b.bouteille;
  ctx.fill();
  // Lait dans le bas de la bouteille.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = b.lait;
  ctx.fillRect(x, y + h * 0.42, l, h);
  ctx.restore();
  // Bague blanche entre la tétine et la bouteille.
  ctx.beginPath();
  ctx.roundRect(x - t * 0.03, y - t * 0.06, l + t * 0.06, t * 0.12, t * 0.06);
  ctx.fillStyle = b.bague;
  ctx.fill();
}

const barres = new Map<string, SpriteMaterial>();

/**
 * Matériau de la barre complète (contour blanc, fond sombre doux, remplissage en dégradé
 * brillant avec reflet, cœur à gauche), dessiné une fois sur un canvas. Partagé par toutes les
 * barres de même largeur, couleur et remplissage (au pas de 2 %).
 */
export function matBarre(
  largeur: number,
  part: number,
  couleur: string,
  icone: IconeBarre = 'coeur',
  PX: Gabarit = PX_NORMAL,
) {
  const s = HABILLAGE;
  const cle = `${largeur}|${part}|${couleur}|${icone}|${PX.coeur}`;
  let m = barres.get(cle);
  if (m) return m;
  const taille = tailleBarre(largeur, PX);
  const toile = document.createElement('canvas');
  toile.width = Math.ceil(taille.largeur * DENSITE);
  toile.height = Math.ceil(taille.hauteur * DENSITE);
  const ctx = toile.getContext('2d');
  if (ctx) {
    ctx.scale(DENSITE, DENSITE);
    const x0 = PX.coeur * DEBORD_COEUR;
    const y0 = (PX.coeur - PX.barreHauteur) / 2;
    const h = PX.barreHauteur;
    // Ombre portée très douce sous la pilule (elle se détache du décor).
    ctx.save();
    ctx.shadowColor = s.ombre;
    ctx.shadowBlur = PX.contour;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = s.contour;
    pilule(ctx, x0, y0, largeur - 1, h);
    ctx.fill();
    ctx.restore();
    // Fond sombre doux.
    const c = PX.contour;
    const hi = h - c * 2;
    ctx.fillStyle = s.fond;
    pilule(ctx, x0 + c, y0 + c, largeur - 1 - c * 2, hi);
    ctx.fill();
    // Remplissage : il garde au moins un bout rond visible.
    // Le cœur couvre le bout gauche : le remplissage commence juste sous sa pointe droite,
    // pour qu'une petite santé reste bien visible.
    const debut = PX.coeur * 0.72;
    const plein = x0 + largeur - 1 - c - debut;
    const l = part > 0 ? Math.max(hi, plein * part) : 0;
    if (l > 0) {
      const [clair, milieu, fonce] = teintesRemplissage(couleur);
      const g = ctx.createLinearGradient(0, y0 + c, 0, y0 + c + hi);
      g.addColorStop(0, clair);
      g.addColorStop(0.5, milieu);
      g.addColorStop(1, fonce);
      ctx.fillStyle = g;
      pilule(ctx, debut, y0 + c, l, hi);
      ctx.fill();
      // Reflet : une fine pilule blanche translucide en haut.
      if (l > hi * 1.2) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = s.reflet;
        pilule(ctx, debut + hi * 0.45, y0 + c + hi * 0.14, l - hi * 0.9, hi * 0.3);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // Petit cœur (ou biberon) à gauche, cerclé de blanc, avec son reflet.
    const cx = PX.coeur / 2;
    const cy = PX.coeur / 2 + 0.5;
    if (icone === 'biberon') biberon(ctx, cx, cy - 0.5, PX.coeur, c);
  }
  if (ctx && icone === 'coeur') {
    const c = PX.contour;
    const cx = PX.coeur / 2;
    const cy = PX.coeur / 2 + 0.5;
    ctx.lineJoin = 'round';
    coeur(ctx, cx, cy, PX.coeur * 0.92);
    ctx.lineWidth = c * 1.4;
    ctx.strokeStyle = s.contour;
    ctx.stroke();
    const gc = ctx.createLinearGradient(0, cy - PX.coeur * 0.4, 0, cy + PX.coeur * 0.4);
    gc.addColorStop(0, melange(s.coeur, s.reflet, 0.35));
    gc.addColorStop(1, s.coeur);
    ctx.fillStyle = gc;
    ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = s.reflet;
    ctx.beginPath();
    ctx.ellipse(
      cx - PX.coeur * 0.19,
      cy - PX.coeur * 0.13,
      PX.coeur * 0.09,
      PX.coeur * 0.06,
      -0.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  m = new SpriteMaterial({ map: t, depthTest: false, toneMapped: false, transparent: true });
  barres.set(cle, m);
  return m;
}

const coeurs = new Map<string, SpriteMaterial>();

/** Petit cœur seul (mode c), rempli de la couleur de la santé, cerclé de blanc. */
export function matCoeur(couleur: string, taille: number) {
  const cle = `${couleur}|${taille}`;
  let m = coeurs.get(cle);
  if (m) return m;
  const toile = document.createElement('canvas');
  toile.width = toile.height = Math.ceil(taille * DENSITE);
  const ctx = toile.getContext('2d');
  if (ctx) {
    ctx.scale(DENSITE, DENSITE);
    const c = taille / 2;
    ctx.lineJoin = 'round';
    ctx.shadowColor = HABILLAGE.ombre;
    ctx.shadowBlur = 1.5;
    coeur(ctx, c, c + 0.5, taille * 0.86);
    ctx.lineWidth = taille * 0.14;
    ctx.strokeStyle = HABILLAGE.contour;
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    const [clair, , fonce] = teintesRemplissage(couleur);
    const g = ctx.createLinearGradient(0, c - taille * 0.35, 0, c + taille * 0.4);
    g.addColorStop(0, clair);
    g.addColorStop(1, fonce);
    ctx.fillStyle = g;
    ctx.fill();
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  m = new SpriteMaterial({ map: t, depthTest: false, toneMapped: false, transparent: true });
  coeurs.set(cle, m);
  return m;
}

/** Vitesse du glissement de la barre (par seconde) : ~0,5 s pour presque tout rattraper. */
const VITESSE_GLISSEMENT = 6;

/** Un pas du glissement amorti de `de` vers `vers` pour `delta` secondes. */
export function vers(de: number, cible: number, delta: number): number {
  const suite = de + (cible - de) * (1 - Math.exp(-VITESSE_GLISSEMENT * Math.min(delta, 0.1)));
  return Math.abs(cible - suite) < 0.2 ? cible : suite;
}

interface Props {
  /** Santé de 0 à 100. */
  sante: number;
  palette: Palette;
  /** Hauteur du haut de la tête (unités de la scène). */
  tete: number;
  /** Largeur de la pilule en pixels CSS pour la grande barre (par défaut celle des cochons). */
  largeur?: number;
  /** Icône à gauche : cœur (par défaut) ou biberon (nid douillet). */
  icone?: IconeBarre;
  /** Couleur fixe du remplissage (sinon vert, jaune ou orange selon la valeur). */
  couleur?: string | undefined;
  /** Le cochon d'Inde est touché (fiche ouverte) : la barre se montre toujours. */
  selectionne?: boolean;
  /** Barre de progression (nid) : toujours montrée, en barre fine. */
  progression?: boolean;
}

/** Taille du petit cœur seul (mode c), en pixels CSS. */
const PX_COEUR_SEUL = 13;
/** Vitesse d'apparition et de disparition de la barre (par seconde). */
const VITESSE_APPARITION = 10;

/**
 * Barre de santé dans le style des rendus : pilule au contour blanc, fond sombre doux,
 * remplissage en dégradé brillant (vert, jaune ou orange, jamais rouge) et petit cœur à gauche.
 * Fine et discrète ; selon le mode, elle ne se montre qu'au besoin (voir `ModeBarres`).
 * Toujours tournée vers la caméra, dessinée par-dessus le décor, taille constante à l'écran.
 * Un seul sprite, texture partagée, aucune allocation par image.
 */
export function BarreSante({
  sante,
  palette,
  tete,
  largeur = PX.barreLargeur,
  icone = 'coeur',
  couleur,
  selectionne = false,
  progression = false,
}: Props) {
  const g = PX_FIN;
  const l = Math.round((largeur * g.barreLargeur) / PX.barreLargeur);
  const seulCoeur = MODE === 'c' && !selectionne && !progression;
  const teinte = (v: number) => couleur ?? couleurSante(v, palette);
  const groupe = useRef<Group>(null);
  const barre = useRef<Sprite>(null);
  const ici = useRef(new Vector3());
  const taille = seulCoeur ? { largeur: PX_COEUR_SEUL, hauteur: PX_COEUR_SEUL } : tailleBarre(l, g);
  const materiau = seulCoeur
    ? matCoeur(teinte(sante), PX_COEUR_SEUL)
    : matBarre(l, partArrondie(sante), teinte(sante), icone, g);
  // Valeur affichée : elle glisse vers la vraie santé (ressort amorti), sans saut.
  const affichee = useRef(sante);
  const partAffichee = useRef(partArrondie(sante));
  const montre = progression || barreVisible(MODE, sante, selectionne);
  const apparition = useRef(montre ? 1 : 0);
  const sansMouvement = useRef(
    typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  );

  useFrame(({ camera, size }, delta) => {
    const gr = groupe.current;
    if (!gr) return;
    affichee.current = sansMouvement.current ? sante : vers(affichee.current, sante, delta);
    const part = partArrondie(affichee.current);
    if (barre.current && part !== partAffichee.current) {
      partAffichee.current = part;
      barre.current.material = seulCoeur
        ? matCoeur(teinte(affichee.current), PX_COEUR_SEUL)
        : matBarre(l, part, teinte(affichee.current), icone, g);
    }
    const cible = montre ? 1 : 0;
    apparition.current = sansMouvement.current
      ? cible
      : apparition.current +
        (cible - apparition.current) * (1 - Math.exp(-VITESSE_APPARITION * Math.min(delta, 0.1)));
    const a = apparition.current;
    gr.visible = a > 0.02;
    const distance = gr.getWorldPosition(ici.current).distanceTo(camera.position);
    const k = unitesParPixel(camera, size.height, distance);
    gr.position.y = tete + (g.ecart + taille.hauteur / 2) * k;
    // Le cœur dépasse à gauche : le centre du sprite est décalé pour centrer la pilule.
    if (barre.current) barre.current.scale.set(taille.largeur * k * a, taille.hauteur * k * a, 1);
  });

  const centreX = seulCoeur ? 0.5 : (taille.largeur - l / 2) / taille.largeur;

  return (
    <group ref={groupe} position={[0, tete, 0]}>
      <sprite
        key={seulCoeur ? 'coeur' : 'barre'}
        ref={barre}
        material={materiau}
        center={[centreX, 0.5]}
        renderOrder={10}
      />
    </group>
  );
}
