import type { CanvasTexture } from 'three';
import type { RecolteId } from '@foliii/content';
import { textureBulle, trait, type Dessin } from './iconesMarche';
import type { Palette } from './palettes';

/**
 * Bulles « prêt à récolter » du potager et du verger (rendus CULT-B et ARBRE-B) : la même bulle
 * crème ronde que celles du marché, avec le dessin rond et coloré de la récolte (jamais d'émoji
 * système ni de texte). Une seule texture par récolte, partagée.
 */

type Ctx = CanvasRenderingContext2D;

/** Petite feuille verte en goutte, de (x, y) vers l'angle `a`. */
function feuilleDessin(ctx: Ctx, p: Palette, x: number, y: number, a: number, l = 16) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = p.cultures.feuilleFruit;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(l * 0.5, -l * 0.45, l, 0);
  ctx.quadraticCurveTo(l * 0.5, l * 0.45, 0, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Reflet clair arrondi (bulle crème) sur un fruit ou un légume. */
function reflet(ctx: Ctx, p: Palette, x: number, y: number, rx = 6, ry = 4) {
  ctx.fillStyle = p.marche.bulleBord;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

const carotte: Dessin = (ctx, p) => {
  const c = p.cultures;
  trait(ctx, p);
  // Fanes en trois boucles.
  ctx.fillStyle = c.fane;
  for (const [x, y, a] of [
    [60, 30, -2.2],
    [66, 28, -1.6],
    [72, 30, -1],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 6, 12, a + Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Corps dodu en pointe arrondie, penché.
  ctx.fillStyle = c.carotte;
  ctx.beginPath();
  ctx.moveTo(48, 40);
  ctx.quadraticCurveTo(66, 26, 84, 40);
  ctx.quadraticCurveTo(80, 70, 62, 90);
  ctx.quadraticCurveTo(56, 94, 54, 86);
  ctx.quadraticCurveTo(44, 60, 48, 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Petits traits de la carotte.
  ctx.beginPath();
  ctx.moveTo(58, 54);
  ctx.lineTo(66, 54);
  ctx.moveTo(60, 68);
  ctx.lineTo(68, 67);
  ctx.stroke();
  reflet(ctx, p, 56, 46);
};

const salade: Dessin = (ctx, p) => {
  const c = p.cultures;
  trait(ctx, p);
  ctx.fillStyle = c.salade;
  // Feuilles ondulées tout autour.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * 20, 58 + Math.sin(a) * 18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(64, 58, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.saladeCoeur;
  ctx.beginPath();
  ctx.arc(64, 56, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  reflet(ctx, p, 58, 50, 5, 3);
};

const pissenlit: Dessin = (ctx, p) => {
  const c = p.cultures;
  trait(ctx, p);
  // Feuilles en rosette.
  ctx.fillStyle = c.pissenlitFeuille;
  for (const a of [2.6, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(64 + Math.cos(a) * 18, 78 - Math.abs(Math.sin(a)) * 4, 20, 8, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Tige et fleur en pompon.
  ctx.beginPath();
  ctx.moveTo(64, 80);
  ctx.lineTo(64, 56);
  ctx.stroke();
  ctx.fillStyle = c.pissenlitFleur;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * 14, 44 + Math.sin(a) * 14, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(64, 44, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  reflet(ctx, p, 58, 38, 5, 3);
};

const pomme: Dessin = (ctx, p) => {
  const c = p.cultures;
  trait(ctx, p);
  ctx.fillStyle = c.pomme;
  ctx.beginPath();
  ctx.moveTo(64, 40);
  ctx.bezierCurveTo(80, 28, 100, 44, 92, 66);
  ctx.bezierCurveTo(86, 86, 72, 90, 64, 84);
  ctx.bezierCurveTo(56, 90, 42, 86, 36, 66);
  ctx.bezierCurveTo(28, 44, 48, 28, 64, 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 40);
  ctx.quadraticCurveTo(64, 30, 68, 24);
  ctx.stroke();
  feuilleDessin(ctx, p, 67, 30, -0.4);
  reflet(ctx, p, 50, 52, 7, 5);
};

const poire: Dessin = (ctx, p) => {
  const c = p.cultures;
  trait(ctx, p);
  ctx.fillStyle = c.poire;
  ctx.beginPath();
  ctx.moveTo(64, 30);
  ctx.bezierCurveTo(76, 30, 74, 50, 84, 62);
  ctx.bezierCurveTo(96, 80, 82, 92, 64, 92);
  ctx.bezierCurveTo(46, 92, 32, 80, 44, 62);
  ctx.bezierCurveTo(54, 50, 52, 30, 64, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 30);
  ctx.quadraticCurveTo(64, 24, 68, 18);
  ctx.stroke();
  feuilleDessin(ctx, p, 66, 24, -0.3, 14);
  reflet(ctx, p, 54, 66, 6, 5);
};

const cerise: Dessin = (ctx, p) => {
  const c = p.cultures;
  trait(ctx, p);
  // Les deux queues reliées en haut.
  ctx.beginPath();
  ctx.moveTo(48, 66);
  ctx.quadraticCurveTo(54, 40, 70, 26);
  ctx.moveTo(80, 70);
  ctx.quadraticCurveTo(78, 44, 70, 26);
  ctx.stroke();
  feuilleDessin(ctx, p, 70, 26, -0.2, 18);
  for (const [x, y] of [
    [46, 74],
    [80, 76],
  ] as const) {
    ctx.fillStyle = c.cerise;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    reflet(ctx, p, x - 5, y - 6, 4, 3);
  }
};

const DESSINS: Record<RecolteId, Dessin> = { carotte, salade, pissenlit, pomme, poire, cerise };

/** Bulle « prêt » d'une récolte : son dessin dans la bulle crème. */
export function textureRecolte(recolte: RecolteId, palette: Palette): CanvasTexture {
  return textureBulle(`recolte|${recolte}`, palette, DESSINS[recolte] ?? carotte);
}
