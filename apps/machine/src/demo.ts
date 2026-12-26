import { ENCRE, peindrePlateau, type Vue } from './dessin';
import type { Images } from './images';
import type { Monde } from './mondes';
import { finie, mouvement } from './mouvements';
import { eclairer, lire, suivre, type Niveau, type Piece } from './regles';

/** Ce qu'on découvre : un mini plateau où l'objet arrive et montre son effet, sans un mot. */
export type Decouverte = 'miroir' | 'verre' | 'prisme' | 'loupe' | 'trous' | 'ciseaux' | 'poids';

const piece = (outil: Piece['outil'], x: number, y: number, sens: Piece['sens'] = '/'): Piece => ({
  outil,
  x,
  y,
  sens,
});
const SCENES: Readonly<Record<Decouverte, Omit<Niveau, 'tiroir'> & { pieces: Piece[] }>> = {
  miroir: { carte: ['..j.', '>...', '..j.'], pieces: [piece('miroir', 2, 1)] },
  verre: { carte: ['....', '>..r', '....'], pieces: [piece('rouge', 1, 1)] },
  prisme: { carte: ['.r..', '>..j', '.b..'], pieces: [piece('prisme', 1, 1)] },
  loupe: { carte: ['..o.', '>.g.', '..M.'], pieces: [piece('loupe', 1, 1)] },
  trous: { carte: ['>.1.', '....', '1..j'], pieces: [] },
  ciseaux: {
    carte: ['....', '....', '.o..', '....', '...M'],
    cordes: [
      { clou: [0, 0], vers: [1, 2] },
      { clou: [3, 0], vers: [1, 2] },
    ],
    pieces: [piece('ciseaux', 0, 0), piece('ciseaux', 3, 0)],
  },
  poids: {
    carte: ['....', '....', '....', '....', '.>.j'],
    poulies: [{ porte: [2, 4], charge: [0, 1], poids: 1 }],
    pieces: [piece('poids2', 0, 1)],
  },
};
const DUREE = 4.6;
/** Quand le doigt touche le miroir. */
const TOUCHER = 2.9;

/** Un doigt monte, touche, repart ; `t` est nul au moment où il touche. */
function peindreDoigt(g: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  if (t < -0.6 || t > 0.6) return;
  const loin = Math.abs(t) / 0.6;
  g.save();
  g.globalAlpha = 1 - loin * loin;
  if (t > 0) {
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, 12 + t * 50, 0, 7);
    g.stroke();
  }
  g.translate(x, y + loin * 34);
  g.rotate(-0.35);
  g.fillStyle = '#ffd9b8';
  g.strokeStyle = ENCRE;
  g.lineWidth = 3.5;
  g.beginPath();
  g.roundRect(-9, -4, 18, 46, 9);
  g.fill();
  g.stroke();
  g.fillStyle = '#fff1e2';
  g.beginPath();
  g.roundRect(-5, 0, 10, 11, 5);
  g.fill();
  g.restore();
}

/** Joue la démonstration en boucle ; rend de quoi l'arrêter. */
export function montrer(
  toile: HTMLCanvasElement,
  images: Images,
  monde: Monde,
  quoi: Decouverte,
): () => void {
  const { pieces, ...niveau } = SCENES[quoi];
  const plateau = lire({ ...niveau, tiroir: [] });
  const g = toile.getContext('2d')!;
  const densite = Math.min(2, devicePixelRatio || 1);
  const c = 64;
  const marge = 22;
  toile.width = (plateau.largeur * c + marge * 2) * densite;
  toile.height = (plateau.hauteur * c + marge * 2) * densite;
  const duree = quoi === 'ciseaux' ? 6 : DUREE;
  const debut = performance.now();
  let cadre = 0;

  const peindre = (maintenant: number): void => {
    const temps = ((maintenant - debut) / 1000) % duree;
    const pose = temps > 1.1 ? pieces : [];
    const vue: Vue = { monde, plateau, pieces: pose, etat: plateau.depart, temps };
    if (quoi === 'miroir') {
      // Un toucher le tourne : la lumière part de l'autre côté.
      const tourne = temps > TOUCHER;
      if (tourne) vue.pieces = [piece('miroir', 2, 1, '\\')];
      if (temps > 1.9) vue.sautes = new Set(tourne && temps > TOUCHER + 0.6 ? [0, 1] : [0]);
      if (tourne && temps < TOUCHER + 0.3)
        vue.rebond = { piece: pieces[0]!, force: (TOUCHER + 0.3 - temps) / 0.3 };
    } else if (plateau.chute && pose.length) {
      // On suit les règles, étape par étape, avec les mêmes mouvements que dans le jeu.
      let etat = plateau.depart;
      let age = temps - 1.7;
      let e = suivre(plateau, pose, etat);
      for (; e && age > 0; e = suivre(plateau, pose, etat)) {
        let duree = 0;
        while (!finie(e, duree)) duree += 0.02;
        if (age < duree) break;
        age -= duree + 0.12;
        etat = e.etat;
      }
      vue.etat = etat;
      if (e && age > 0) Object.assign(vue, mouvement(e, etat, age));
      if (!e && age > 0.2) vue.sautes = eclairer(plateau, pose, etat).allumes;
      vue.pleines = etat.mobiles.some((m) => m.cuit);
    } else if (temps > (pieces.length ? 1.9 : 1.2)) {
      vue.sautes = new Set(plateau.grains.map((_, i) => i));
    }
    if (temps > 1.1 && temps < 1.4 && pieces[0])
      vue.rebond = { piece: pieces[0], force: (1.4 - temps) / 0.3 };
    g.setTransform(densite, 0, 0, densite, 0, 0);
    g.clearRect(0, 0, toile.width, toile.height);
    g.translate(marge, marge);
    peindrePlateau(g, images, vue, c);
    if (quoi === 'miroir') peindreDoigt(g, 2.5 * c, 1.5 * c, temps - TOUCHER);
    cadre = requestAnimationFrame(peindre);
  };
  cadre = requestAnimationFrame(peindre);
  return () => cancelAnimationFrame(cadre);
}
