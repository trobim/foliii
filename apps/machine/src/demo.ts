import { peindrePlateau, type Vue } from './dessin';
import type { Images } from './images';
import { lire, suivre, type Etape, type Etat, type Niveau, type Piece } from './regles';

/** Ce qu'on découvre : un mini plateau où l'objet arrive et montre son effet, sans un mot. */
export type Decouverte = 'miroir' | 'verre' | 'prisme' | 'loupe' | 'trous';

const piece = (outil: Piece['outil'], x: number, y: number, sens: Piece['sens'] = '/'): Piece => ({
  outil,
  x,
  y,
  sens,
});
const SCENES: Readonly<Record<Decouverte, { carte: Niveau['carte']; pieces: Piece[] }>> = {
  miroir: { carte: ['..j.', '....', '>...'], pieces: [piece('miroir', 2, 2)] },
  verre: { carte: ['....', '>..r', '....'], pieces: [piece('rouge', 1, 1)] },
  prisme: { carte: ['.r..', '>..j', '.b..'], pieces: [piece('prisme', 1, 1)] },
  loupe: { carte: ['..o.', '>.g.', '..M.'], pieces: [piece('loupe', 1, 1)] },
  trous: { carte: ['>.1.', '....', '1..j'], pieces: [] },
};
const DUREE = 4.6;

/** Joue la démonstration en boucle ; rend de quoi l'arrêter. */
export function montrer(toile: HTMLCanvasElement, images: Images, quoi: Decouverte): () => void {
  const { carte, pieces } = SCENES[quoi];
  const plateau = lire({ carte, tiroir: [] });
  const g = toile.getContext('2d')!;
  const densite = Math.min(2, devicePixelRatio || 1);
  const c = 64;
  const marge = 10;
  toile.width = (plateau.largeur * c + marge * 2) * densite;
  toile.height = (plateau.hauteur * c + marge * 2) * densite;
  const debut = performance.now();
  let cadre = 0;

  const peindre = (maintenant: number): void => {
    const temps = ((maintenant - debut) / 1000) % DUREE;
    const pose = temps > 1.1 ? pieces : [];
    const vue: Vue = { plateau, pieces: pose, etat: plateau.depart, temps };
    if (quoi === 'loupe' && pose.length) {
      const fonte: Etape | null = suivre(plateau, pose, plateau.depart);
      const chute = fonte && suivre(plateau, pose, fonte.etat);
      if (fonte?.quoi === 'fond' && chute?.quoi === 'tombe') {
        const f = (temps - 1.5) / 0.9;
        const t = (temps - 2.5) / 0.3;
        const apres: Etat = t >= 1 ? chute.etat : fonte.etat;
        if (f > 0) {
          vue.etat = apres;
          if (f < 1) vue.fonte = { glaces: fonte.glaces, part: f };
          if (t > 0 && t < 1) vue.vol = { rang: 0, x: 2, y: t * t * 2 };
          vue.pleines = t >= 1;
        }
      }
    } else if (temps > (pieces.length ? 1.9 : 1.2)) {
      vue.sautes = new Set(plateau.grains.map((_, i) => i));
    }
    if (temps > 1.1 && temps < 1.4 && pieces[0])
      vue.rebond = { piece: pieces[0], force: (1.4 - temps) / 0.3 };
    g.setTransform(densite, 0, 0, densite, 0, 0);
    g.clearRect(0, 0, toile.width, toile.height);
    g.translate(marge, marge);
    peindrePlateau(g, images, vue, c);
    cadre = requestAnimationFrame(peindre);
  };
  cadre = requestAnimationFrame(peindre);
  return () => cancelAnimationFrame(cadre);
}
