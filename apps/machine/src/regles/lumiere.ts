import { barrages, debout, en, plein, surPlace } from './plateau';
import type { Couleur, Etat, Lumiere, Piece, Plateau } from './types';

/** Le chemin de la lumière, avec les objets posés et ce qui a déjà fondu ou bougé. */
export function eclairer(p: Plateau, pieces: readonly Piece[], etat: Etat = p.depart): Lumiere {
  const sortie: Lumiere = { rayons: [], allumes: new Set(), fondus: new Set() };
  const vus = new Set<string>();
  const obstacles = [...debout(etat), ...barrages(p, etat)];
  const outils = surPlace(pieces);

  const aller = (
    x0: number,
    y0: number,
    dx: number,
    dy: number,
    couleur: Couleur,
    chaud: boolean,
  ): void => {
    const cle = `${x0},${y0},${dx},${dy},${couleur},${chaud}`;
    if (vus.has(cle)) return;
    vus.add(cle);
    let x = x0;
    let y = y0;
    const finir = (bout: boolean): void => {
      if (x === x0 && y === y0 && !bout) return;
      sortie.rayons.push({ de: { x: x0, y: y0 }, a: { x, y }, couleur, chaud, bout });
    };
    for (;;) {
      if (plein(p, x + dx, y + dy)) {
        // Le trait va jusqu'au bord de la case.
        x += dx * 0.45;
        y += dy * 0.45;
        return finir(true);
      }
      x += dx;
      y += dy;
      const grain = p.grains.findIndex((g) => g.x === x && g.y === y);
      if (grain >= 0) {
        const voulue = p.grains[grain]!.couleur;
        if (couleur === voulue || (couleur === 'blanc' && voulue === 'jaune'))
          sortie.allumes.add(grain);
        return finir(true);
      }
      const glace = etat.glaces.findIndex((g) => g.x === x && g.y === y);
      if (glace >= 0) {
        if (chaud) sortie.fondus.add(glace);
        return finir(true);
      }
      if (en(p.marmites, x, y) || en(obstacles, x, y)) return finir(true);
      const trou = en(p.trous, x, y);
      if (trou) {
        finir(false);
        const autre = p.trous.find((t) => t !== trou && t.paire === trou.paire);
        if (autre) aller(autre.x, autre.y, dx, dy, couleur, chaud);
        return;
      }
      const piece = en(outils, x, y);
      if (!piece) continue;
      finir(false);
      switch (piece.outil) {
        case 'miroir':
          if (piece.sens === '/') aller(x, y, -dy, -dx, couleur, chaud);
          else aller(x, y, dy, dx, couleur, chaud);
          return;
        case 'prisme':
          if (couleur !== 'blanc') return aller(x, y, dx, dy, couleur, chaud);
          aller(x, y, dy, -dx, 'rouge', chaud);
          aller(x, y, dx, dy, 'jaune', chaud);
          aller(x, y, -dy, dx, 'bleu', chaud);
          return;
        case 'loupe':
          return aller(x, y, dx, dy, couleur, true);
        case 'rouge':
        case 'bleu':
          // Un verre ne laisse passer que sa couleur.
          if (couleur === 'blanc' || couleur === piece.outil)
            aller(x, y, dx, dy, piece.outil, chaud);
          return;
        default:
          return;
      }
    }
  };
  for (const t of p.torches) aller(t.x, t.y, t.dx, t.dy, 'blanc', false);
  return sortie;
}
