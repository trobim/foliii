// Dessine les images de la boutique de Popcorn Cannon et les blocs d'or et de cristal,
// à partir des images et des dessins du jeu.
//   node tools/cannon/boutique.mjs (CHROMIUM=... pour un autre navigateur que celui de Playwright)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';

const cannon = join(dirname(fileURLToPath(import.meta.url)), '../../apps/cannon/src');
const images = join(cannon, 'images');
const SOURCES = [
  'blocs/metal',
  'blocs/grand-metal',
  'blocs/grand-cloche',
  'canons/tube-1',
  'canons/tube-2',
  'canons/tube-3',
  'obus/boulet',
  'heros/grand-popcorn-calme',
];
const { outputFiles } = await build({
  entryPoints: [join(cannon, 'jeu/chateau.ts')],
  bundle: true,
  format: 'iife',
  globalName: 'Chateau',
  write: false,
});

const navigateur = await chromium.launch({ executablePath: process.env.CHROMIUM });
const page = await navigateur.newPage();
await page.addScriptTag({ content: outputFiles[0].text });
const faites = await page.evaluate(
  async (sources) => {
    const { Chateau } = window;
    const ENCRE = '#34201e';
    const img = {};
    for (const [nom, url] of sources) {
      img[nom] = new Image();
      img[nom].src = url;
      await img[nom].decode();
    }
    const toile = (l, h) => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [l, h];
      return [c, c.getContext('2d')];
    };
    /** L'or : l'acier repeint, avec un grand reflet. */
    const or = (source) => {
      const t = source.width;
      const [c, x] = toile(t, t);
      const g = t / 14;
      x.drawImage(source, 0, 0);
      for (const [mode, couleur] of [
        ['color', '#ffb300'],
        ['soft-light', '#ffe27a'],
        ['multiply', '#ffdf63'],
        ['screen', '#4a2a00'],
      ]) {
        x.globalCompositeOperation = mode;
        x.fillStyle = couleur;
        x.fillRect(0, 0, t, t);
      }
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = 'rgba(255,252,220,.85)';
      x.beginPath();
      x.moveTo(3 * g, 8 * g);
      x.lineTo(8 * g, 3 * g);
      x.lineTo(9.6 * g, 3 * g);
      x.lineTo(3 * g, 9.6 * g);
      x.fill();
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(source, 0, 0);
      return c;
    };
    /** Le cristal : des facettes, de la plus claire à la plus sombre. */
    const cristal = (t) => {
      const [c, x] = toile(t, t);
      const g = t / 14;
      x.beginPath();
      x.roundRect(0, 0, t, t, g);
      x.fillStyle = '#173a6b';
      x.fill();
      x.clip();
      for (const [couleur, ...points] of [
        ['#7fe9ff', [1, 1], [13, 1], [10, 4], [4, 4]],
        ['#4fc3f5', [1, 1], [4, 4], [4, 10], [1, 13]],
        ['#2b86d9', [13, 1], [13, 13], [10, 10], [10, 4]],
        ['#2369bd', [1, 13], [4, 10], [10, 10], [13, 13]],
        ['#a9f3ff', [4, 4], [10, 4], [4, 10]],
        ['#63d2fb', [10, 4], [10, 10], [4, 10]],
        ['#ffffff', [5, 5], [7.5, 5], [5, 7.5]],
      ]) {
        x.fillStyle = couleur;
        x.beginPath();
        for (const [a, b] of points) x.lineTo(a * g, b * g);
        x.fill();
      }
      return c;
    };
    const bouclier = () => {
      const [c, x] = toile(80, 80);
      x.lineWidth = 5;
      x.strokeStyle = ENCRE;
      x.fillStyle = '#8fe3ff';
      x.beginPath();
      x.arc(40, 60, 34, Math.PI, 0);
      x.closePath();
      x.fill();
      x.stroke();
      x.strokeStyle = '#fff';
      x.beginPath();
      x.arc(40, 60, 25, Math.PI * 1.12, Math.PI * 1.4);
      x.stroke();
      x.drawImage(img['blocs/grand-cloche'], 26, 34, 27, 27);
      return c;
    };
    const cave = () => {
      const [c, x] = toile(80, 80);
      x.fillStyle = ENCRE;
      x.beginPath();
      x.roundRect(2, 14, 76, 62, 8);
      x.fill();
      x.fillStyle = '#8a5a34';
      x.fillRect(7, 26, 66, 45);
      x.fillStyle = '#7cc043';
      x.fillRect(7, 19, 66, 10);
      x.drawImage(img['blocs/grand-cloche'], 23, 34, 34, 34);
      return c;
    };
    const reparation = () => {
      const [c, x] = toile(80, 80);
      x.translate(40, 42);
      x.rotate(0.7);
      const piece = (couleur, a, b, l, h) => {
        x.fillStyle = ENCRE;
        x.fillRect(a - 4, b - 4, l + 8, h + 8);
        x.fillStyle = couleur;
        x.fillRect(a, b, l, h);
      };
      piece('#c98a4b', -5, -12, 10, 46);
      piece('#aab4c2', -20, -30, 40, 18);
      x.fillStyle = '#dfe6ee';
      x.fillRect(-20, -30, 40, 6);
      return c;
    };
    const canons = () => {
      const [c, x] = toile(100, 80);
      for (const [nom, a, b, l] of [
        ['canons/tube-1', 8, 0, 60],
        ['canons/tube-2', 22, 24, 66],
        ['canons/tube-3', 30, 50, 68],
      ])
        x.drawImage(img[nom], a, b, l, (img[nom].height * l) / img[nom].width);
      return c;
    };
    /** Une petite pile de boulets. */
    const munitions = () => {
      const [c, x] = toile(84, 76);
      const o = img['obus/boulet'];
      const g = Math.min(44 / o.width, 40 / o.height);
      for (const [a, b] of [
        [22, 54],
        [62, 54],
        [42, 22],
      ])
        x.drawImage(o, a - (o.width * g) / 2, b - (o.height * g) / 2, o.width * g, o.height * g);
      return c;
    };
    const vigie = () => {
      const [c, x] = toile(80, 80);
      x.imageSmoothingEnabled = false;
      x.drawImage(img['heros/grand-popcorn-calme'], 38, 8, 37, 22, 2, 20, 76, 45);
      return c;
    };
    const drapeau = () => {
      const [c, x] = toile(80, 88);
      Chateau.dessinerDrapeau(x, 12, 80, 0, 4);
      return c;
    };
    const ventilateur = () => {
      const [t, x] = toile(80, 60);
      Chateau.dessinerVentilateur(x, 15, 46, 1, 0);
      const [c, y] = toile(120, 184);
      y.imageSmoothingEnabled = false;
      y.drawImage(t, 0, 0, 30, 46, 0, 0, 120, 184);
      return c;
    };
    const tout = {
      'blocs/or': or(img['blocs/metal']),
      'blocs/grand-or': or(img['blocs/grand-metal']),
      'blocs/cristal': cristal(img['blocs/metal'].width),
      'blocs/grand-cristal': cristal(img['blocs/grand-metal'].width),
      'boutique/bouclier': bouclier(),
      'boutique/cave': cave(),
      'boutique/reparation': reparation(),
      'boutique/canons': canons(),
      'boutique/munitions': munitions(),
      'boutique/vigie': vigie(),
      'boutique/drapeau': drapeau(),
      'boutique/ventilateur': ventilateur(),
    };
    return Object.entries(tout).map(([nom, c]) => [nom, c.toDataURL('image/webp', 1)]);
  },
  SOURCES.map((nom) => [
    nom,
    `data:image/webp;base64,${readFileSync(join(images, `${nom}.webp`)).toString('base64')}`,
  ]),
);
await navigateur.close();
mkdirSync(join(images, 'boutique'), { recursive: true });
for (const [nom, url] of faites)
  writeFileSync(join(images, `${nom}.webp`), Buffer.from(url.split(',')[1], 'base64'));
console.log(faites.map(([nom]) => nom).join('\n'));
