import { describe, expect, it } from 'vitest';
import { dejaTente, fichiersDe } from './derniereVersion';

const page = (js: string, css: string) => `<!doctype html><html><head>
  <link rel="manifest" href="/manifest.webmanifest" />
  <script src="/farm/compte.js"></script>
  <script type="module" crossorigin src="/pop/assets/${js}"></script>
  <link rel="modulepreload" crossorigin href="/pop/assets/commun-1.js">
  <link rel="stylesheet" crossorigin href="/pop/assets/${css}"></head></html>`;

describe('fichiersDe', () => {
  it('lit le code et le style, pas le reste', () => {
    expect(fichiersDe(page('index-A.js', 'index-B.css'))).toEqual([
      '/pop/assets/index-A.js',
      '/pop/assets/index-B.css',
    ]);
  });
  it('ne trouve rien dans une page qui n’est pas la nôtre', () => {
    expect(fichiersDe('<html><body>Wi-Fi gratuit : <a href="/ok">OK</a></body></html>')).toEqual(
      [],
    );
    expect(fichiersDe('<script type="module" src="/src/main.tsx"></script>')).toEqual([]);
  });
});

describe('dejaTente', () => {
  it('ne recharge pas deux fois de suite pour la même version', () => {
    expect(dejaTente(null, 'a', 1000)).toBe(false);
    expect(dejaTente('1000|a', 'a', 2000)).toBe(true);
    expect(dejaTente('1000|a', 'b', 2000)).toBe(false);
    expect(dejaTente('1000|a', 'a', 1000 + 11 * 60_000)).toBe(false);
  });
});
