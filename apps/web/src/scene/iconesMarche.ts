import { CanvasTexture, SRGBColorSpace } from 'three';
import { TYPES, type IconeCommande, type NourritureId, type TypeId } from '@foliii/content';
import type { Palette } from './palettes';

/**
 * Petites bulles dessinées du marché (J3), en textures de sprite : bulle crème ronde à contour
 * blanc et petite queue, avec un dessin rond et coloré dedans (jamais d'émoji système ni de
 * texte). Une seule texture par dessin, partagée par toute la scène.
 *
 * - Bulle de commande au-dessus d'un villageois : tête de cochon d'Inde aux couleurs de la race,
 *   biberon, cœur ou étoile.
 * - Bulle d'envie au-dessus d'un cochon d'Inde : foin, carotte, granulés ou champignon.
 */

const TAILLE = 128;
const textures = new Map<string, CanvasTexture>();

type Ctx = CanvasRenderingContext2D;

/** Dessin d'une bulle (sans le fond) : centre (64, 56), rayon utile ~34 px. */
export type Dessin = (ctx: Ctx, p: Palette) => void;

function bulle(ctx: Ctx, p: Palette) {
  const m = p.marche;
  // Ombre douce sous la bulle.
  ctx.fillStyle = m.bulleOmbre;
  ctx.beginPath();
  ctx.ellipse(64, 62, 52, 50, 0, 0, Math.PI * 2);
  ctx.fill();
  // Queue vers le bas (vers la tête), puis la bulle ronde.
  ctx.fillStyle = m.bulleBord;
  ctx.beginPath();
  ctx.moveTo(50, 96);
  ctx.quadraticCurveTo(62, 112, 64, 124);
  ctx.quadraticCurveTo(70, 108, 82, 94);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(64, 56, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = m.bulle;
  ctx.beginPath();
  ctx.arc(64, 56, 46, 0, Math.PI * 2);
  ctx.fill();
}

export function trait(ctx: Ctx, p: Palette, epaisseur = 4) {
  ctx.strokeStyle = p.marche.trait;
  ctx.lineWidth = epaisseur;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function rondRect(ctx: Ctx, x: number, y: number, l: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, l, h, r);
}

const coeur: Dessin = (ctx, p) => {
  ctx.fillStyle = p.marche.coeur;
  trait(ctx, p);
  ctx.beginPath();
  ctx.moveTo(64, 84);
  ctx.bezierCurveTo(30, 62, 32, 30, 52, 32);
  ctx.bezierCurveTo(60, 33, 63, 40, 64, 44);
  ctx.bezierCurveTo(65, 40, 68, 33, 76, 32);
  ctx.bezierCurveTo(96, 30, 98, 62, 64, 84);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Reflet
  ctx.fillStyle = p.marche.bulleBord;
  ctx.beginPath();
  ctx.ellipse(50, 44, 6, 4, -0.6, 0, Math.PI * 2);
  ctx.fill();
};

const etoile: Dessin = (ctx, p) => {
  ctx.fillStyle = p.marche.etoile;
  ctx.strokeStyle = p.marche.etoileBord;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? 34 : 16;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const x = 64 + Math.cos(a) * r;
    const y = 60 + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = p.marche.trait;
  ctx.beginPath();
  ctx.arc(57, 60, 3, 0, Math.PI * 2);
  ctx.arc(71, 60, 3, 0, Math.PI * 2);
  ctx.fill();
};

const biberon: Dessin = (ctx, p) => {
  const r = p.repas;
  trait(ctx, p);
  // Tétine et bague
  ctx.fillStyle = r.bouchon;
  ctx.beginPath();
  ctx.ellipse(64, 24, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  rondRect(ctx, 50, 30, 28, 10, 5);
  ctx.fill();
  ctx.stroke();
  // Bouteille, lait jusqu'aux deux tiers
  ctx.fillStyle = p.marche.verre;
  rondRect(ctx, 46, 40, 36, 50, 14);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = p.marche.lait;
  ctx.fillRect(46, 58, 36, 34);
  ctx.restore();
  rondRect(ctx, 46, 40, 36, 50, 14);
  ctx.stroke();
  // Graduations
  ctx.beginPath();
  ctx.moveTo(52, 66);
  ctx.lineTo(58, 66);
  ctx.moveTo(52, 76);
  ctx.lineTo(58, 76);
  ctx.lineWidth = 3;
  ctx.stroke();
};

function teteCochon(race: TypeId | undefined): Dessin {
  return (ctx, p) => {
    const teintes = TYPES.find((t) => t.id === race)?.visuel.teintes ?? [];
    const pelage = teintes[0] ?? p.marche.lait;
    const tache = teintes[1] ?? pelage;
    const c = p.cochon;
    trait(ctx, p);
    // Oreilles en pétale
    ctx.fillStyle = c.oreillesInterieur;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(64 + s * 24, 34, 10, 8, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Tête ronde, tache de la deuxième teinte
    ctx.fillStyle = pelage;
    ctx.beginPath();
    ctx.ellipse(64, 60, 32, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = tache;
    ctx.beginPath();
    ctx.ellipse(86, 48, 22, 26, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(64, 60, 32, 27, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Yeux brillants, joues, nez
    ctx.fillStyle = c.yeux;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(64 + s * 13, 56, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = c.reflet;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(64 + s * 13 + 2, 54, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = c.joues;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(64 + s * 21, 68, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = c.nez;
    ctx.beginPath();
    ctx.ellipse(64, 66, 4.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  };
}

const foin: Dessin = (ctx, p) => {
  const r = p.repas;
  trait(ctx, p);
  // Botte ronde ficelée
  ctx.fillStyle = r.foin;
  rondRect(ctx, 34, 36, 60, 44, 16);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = r.foinClair;
  ctx.lineWidth = 3;
  for (const y of [46, 56, 66]) {
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.quadraticCurveTo(64, y - 4, 86, y);
    ctx.stroke();
  }
  ctx.strokeStyle = r.granule;
  ctx.lineWidth = 5;
  for (const x of [52, 76]) {
    ctx.beginPath();
    ctx.moveTo(x, 37);
    ctx.lineTo(x, 79);
    ctx.stroke();
  }
  // Brins qui dépassent
  trait(ctx, p, 3);
  ctx.strokeStyle = r.foin;
  ctx.beginPath();
  ctx.moveTo(40, 36);
  ctx.lineTo(34, 26);
  ctx.moveTo(64, 36);
  ctx.lineTo(66, 24);
  ctx.moveTo(86, 36);
  ctx.lineTo(94, 27);
  ctx.stroke();
};

const legumes: Dessin = (ctx, p) => {
  const r = p.repas;
  // Fanes
  ctx.fillStyle = r.salade;
  for (const a of [-0.5, 0, 0.5]) {
    ctx.save();
    ctx.translate(76, 36);
    ctx.rotate(a + 0.6);
    ctx.beginPath();
    ctx.ellipse(0, -12, 6, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Carotte ronde et dodue, en biais
  trait(ctx, p);
  ctx.fillStyle = r.carotte;
  ctx.beginPath();
  ctx.moveTo(84, 32);
  ctx.quadraticCurveTo(96, 46, 80, 56);
  ctx.lineTo(42, 86);
  ctx.quadraticCurveTo(34, 88, 38, 80);
  ctx.lineTo(64, 40);
  ctx.quadraticCurveTo(72, 26, 84, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(66, 52);
  ctx.lineTo(74, 56);
  ctx.moveTo(56, 66);
  ctx.lineTo(63, 70);
  ctx.stroke();
};

const granules: Dessin = (ctx, p) => {
  const r = p.repas;
  trait(ctx, p);
  // Tas de granulés
  ctx.fillStyle = r.granule;
  for (const [x, y] of [
    [50, 50],
    [62, 44],
    [76, 50],
    [56, 56],
    [70, 56],
    [64, 50],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Bol bleu
  ctx.lineWidth = 4;
  ctx.fillStyle = r.gamelle;
  ctx.beginPath();
  ctx.moveTo(32, 58);
  ctx.lineTo(96, 58);
  ctx.quadraticCurveTo(94, 88, 64, 88);
  ctx.quadraticCurveTo(34, 88, 32, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};

const champignon: Dessin = (ctx, p) => {
  const a = p.ambiance.champignon;
  trait(ctx, p);
  ctx.fillStyle = a.pied;
  rondRect(ctx, 54, 56, 20, 30, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = a.chapeau[0] ?? p.repas.carotte;
  ctx.beginPath();
  ctx.moveTo(30, 62);
  ctx.quadraticCurveTo(30, 26, 64, 26);
  ctx.quadraticCurveTo(98, 26, 98, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = a.points;
  for (const [x, y, r] of [
    [50, 44, 6],
    [72, 38, 5],
    [82, 52, 5],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
};

const NOURRITURES_DESSINS: Record<NourritureId, Dessin> = {
  foin,
  legumes,
  granules,
  'champignons-exotiques': champignon,
};

/** Texture d'une bulle (fond crème rond et queue) avec ce dessin dedans, une seule par `cle`. */
export function textureBulle(cle: string, palette: Palette, dessin: Dessin): CanvasTexture {
  let t = textures.get(cle);
  if (t) return t;
  const toile = document.createElement('canvas');
  toile.width = TAILLE;
  toile.height = TAILLE;
  const ctx = toile.getContext('2d');
  if (ctx) {
    bulle(ctx, palette);
    dessin(ctx, palette);
  }
  t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  textures.set(cle, t);
  return t;
}

/** Bulle de commande d'un villageois. `race` : couleurs de la petite tête (icône `race`). */
export function textureCommande(
  icone: IconeCommande,
  race: TypeId | undefined,
  palette: Palette,
): CanvasTexture {
  const dessin =
    icone === 'race'
      ? teteCochon(race)
      : icone === 'biberon'
        ? biberon
        : icone === 'coeur'
          ? coeur
          : etoile;
  return textureBulle(`commande|${icone}|${race ?? ''}`, palette, dessin);
}

/** Bulle d'envie d'un cochon d'Inde : sa nourriture préférée. */
export function textureEnvie(nourriture: NourritureId, palette: Palette): CanvasTexture {
  return textureBulle(`envie|${nourriture}`, palette, NOURRITURES_DESSINS[nourriture] ?? foin);
}
