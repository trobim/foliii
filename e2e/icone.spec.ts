import { expect, test } from '@playwright/test';

type Manifeste = {
  start_url: string;
  display: string;
  icons: { src: string; sizes: string; purpose?: string }[];
};

/** Une seule icône Foliii sur l'écran d'accueil, quel que soit le jeu d'où on l'ajoute. */
test('@fumee chaque page propose la même icône Foliii, installable', async ({ request }) => {
  for (const page of [
    '/',
    '/farm/',
    '/metal/',
    '/pop/',
    '/guard/',
    '/tricycle/',
    '/machine/',
    '/steam/',
    '/cannon/',
  ]) {
    const html = await (await request.get(page)).text();
    expect(html, page).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html, page).toContain('rel="icon" href="/icones/foliii-48.png"');
    expect(html, page).toContain('rel="apple-touch-icon" href="/icones/foliii-180.png"');
  }

  const manifeste = (await (await request.get('/manifest.webmanifest')).json()) as Manifeste;
  expect(manifeste).toMatchObject({ start_url: '/', display: 'fullscreen' });
  for (const taille of ['192x192', '512x512']) {
    const icones = manifeste.icons.filter((i) => i.sizes === taille);
    expect(icones.map((i) => i.purpose ?? 'any').sort()).toEqual(['any', 'maskable']);
  }

  const images = [
    ...manifeste.icons.map((i) => ({ src: i.src, cote: parseInt(i.sizes, 10) })),
    { src: '/icones/foliii-48.png', cote: 48 },
    { src: '/icones/foliii-180.png', cote: 180 },
  ];
  for (const { src, cote } of images) {
    const reponse = await request.get(src);
    expect(reponse.headers()['content-type'], src).toBe('image/png');
    // Largeur et hauteur écrites au début du fichier PNG.
    const png = await reponse.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], src).toEqual([cote, cote]);
  }
});
