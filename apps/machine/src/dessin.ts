import type { Images, NomImage } from './images';
import {
  eclairer,
  type Case,
  type Couleur,
  type Etat,
  type Piece,
  type Plateau,
  type Rayon,
} from './regles';

export const ENCRE = '#3a2012';
/** Une image couvre 4/3 de case : tous les objets gardent la même échelle. */
const COUVRE = 4 / 3;
const TEINTES: Readonly<Record<Couleur, readonly [string, string]>> = {
  blanc: ['#fff1a0', '#ffffff'],
  jaune: ['#ffbe1a', '#fff0b0'],
  rouge: ['#ee4438', '#ffcfc8'],
  bleu: ['#2b86ea', '#cfe6ff'],
};
export const imageDe = (piece: Pick<Piece, 'outil' | 'sens'>): NomImage =>
  piece.outil === 'miroir' && piece.sens === '\\' ? 'miroir2' : piece.outil;

/** Ce que la scène ajoute aux règles : où en est chaque mouvement. */
export interface Vue {
  plateau: Plateau;
  pieces: readonly Piece[];
  etat: Etat;
  temps: number;
  /** Grains déjà sautés pendant l'essai. */
  sautes?: ReadonlySet<number>;
  /** Mobile en train de tomber, à la place de sa case. */
  vol?: { rang: number; x: number; y: number };
  /** Glaçons en train de fondre, de 0 à 1. */
  fonte?: { glaces: readonly Case[]; part: number };
  /** Marmites pleines. */
  pleines?: boolean;
  /** Case visée par l'objet tenu. */
  visee?: (Case & { bonne: boolean }) | null;
  /** Objet posé qu'on vient de toucher : il rebondit, de 1 à 0. */
  rebond?: { piece: Case; force: number } | null;
}

/** Dessine un plateau ; `c` est le côté d'une case, l'origine son coin haut gauche. */
export function peindrePlateau(
  g: CanvasRenderingContext2D,
  images: Images,
  vue: Vue,
  c: number,
): void {
  const { plateau: p, pieces, etat, temps } = vue;
  const milieu = (v: number): number => (v + 0.5) * c;
  const poser = (nom: NomImage, x: number, y: number, k = 1, haut = 0, penche = 0): void => {
    const t = c * COUVRE * k;
    g.save();
    g.translate(milieu(x), milieu(y) - haut * c);
    if (penche) g.rotate(penche);
    g.drawImage(images[nom], -t / 2, -t / 2, t, t);
    g.restore();
  };
  const ombre = (x: number, y: number, r = 0.34): void => {
    g.fillStyle = 'rgb(30 50 90 / 0.25)';
    g.beginPath();
    g.ellipse(milieu(x), milieu(y) + c * 0.36, c * r, c * 0.09, 0, 0, 7);
    g.fill();
  };

  // --- Le sol, ou le mur du fond quand on regarde de face ---
  g.lineJoin = g.lineCap = 'round';
  if (p.chute) {
    g.fillStyle = '#a9dcf7';
    g.strokeStyle = ENCRE;
    g.lineWidth = Math.max(3, c * 0.07);
    g.beginPath();
    g.roundRect(0, 0, p.largeur * c, p.hauteur * c, c * 0.14);
    g.stroke();
    g.fill();
    g.strokeStyle = '#8cc6e8';
    g.lineWidth = Math.max(1, c * 0.03);
    g.beginPath();
    for (let x = 1; x < p.largeur; x++) {
      g.moveTo(x * c, c * 0.06);
      g.lineTo(x * c, (p.hauteur - 0.06) * c);
    }
    for (let y = 1; y < p.hauteur; y++) {
      g.moveTo(c * 0.06, y * c);
      g.lineTo((p.largeur - 0.06) * c, y * c);
    }
    g.stroke();
  } else {
    for (let y = 0; y < p.hauteur; y++)
      for (let x = 0; x < p.largeur; x++) {
        g.beginPath();
        g.roundRect(x * c + c * 0.03, y * c + c * 0.03, c * 0.94, c * 0.94, c * 0.15);
        g.fillStyle = '#5fa9dd';
        g.fill();
        g.beginPath();
        g.roundRect(x * c + c * 0.03, y * c + c * 0.03, c * 0.94, c * 0.88, c * 0.15);
        g.fillStyle = '#74b9ea';
        g.fill();
        g.beginPath();
        g.roundRect(x * c + c * 0.03, y * c + c * 0.03, c * 0.94, c * 0.94, c * 0.15);
        g.strokeStyle = ENCRE;
        g.lineWidth = Math.max(1.5, c * 0.035);
        g.stroke();
      }
  }
  if (vue.visee) {
    g.fillStyle = vue.visee.bonne ? 'rgb(255 255 255 / 0.55)' : 'rgb(230 70 50 / 0.45)';
    g.beginPath();
    g.roundRect((vue.visee.x + 0.05) * c, (vue.visee.y + 0.05) * c, c * 0.9, c * 0.9, c * 0.14);
    g.fill();
  }

  // --- La lumière ---
  const lumiere = eclairer(p, pieces, etat);
  const trait = (r: Rayon, largeur: number, couleur: string, opacite: number): void => {
    g.globalAlpha = opacite;
    g.strokeStyle = couleur;
    g.lineWidth = largeur * c;
    g.beginPath();
    g.moveTo(milieu(r.de.x), milieu(r.de.y));
    g.lineTo(milieu(r.a.x), milieu(r.a.y));
    g.stroke();
  };
  const souffle = 0.5 + 0.5 * Math.sin(temps * 5);
  for (const r of lumiere.rayons)
    trait(
      r,
      r.chaud ? 0.5 + souffle * 0.12 : 0.4,
      r.chaud ? '#ff9a2e' : TEINTES[r.couleur][0],
      0.28,
    );
  for (const r of lumiere.rayons) trait(r, 0.2, TEINTES[r.couleur][0], 1);
  for (const r of lumiere.rayons) trait(r, 0.075, TEINTES[r.couleur][1], 0.95);
  g.globalAlpha = 1;

  // --- Les objets, du fond vers l'avant ---
  const objets: { y: number; peindre: () => void }[] = [];
  const ajouter = (y: number, peindre: () => void): void => void objets.push({ y, peindre });
  for (const { x, y, paire } of p.trous)
    ajouter(y - 1, () => poser(paire === '1' ? 'trou1' : 'trou2', x, y, 1));
  for (const { x, y } of p.murs)
    ajouter(y, () => poser('caisse', x, y, 0.95, p.chute ? 0.02 : 0.08));
  for (const { x, y, dx, dy } of p.torches)
    ajouter(y, () => {
      ombre(x, y);
      // Vers la gauche, on retourne l'image plutôt que de mettre la torche sur le dos.
      g.save();
      g.translate(milieu(x), milieu(y));
      if (dx < 0) g.scale(-1, 1);
      else g.rotate(Math.atan2(dy, dx));
      const t = c * COUVRE;
      g.drawImage(images.torche, -t / 2, -t / 2, t, t);
      g.restore();
    });
  p.grains.forEach(({ x, y, couleur }, i) =>
    ajouter(y, () => {
      const allume = lumiere.allumes.has(i);
      if (allume || vue.sautes?.has(i)) {
        g.fillStyle = TEINTES[couleur][0];
        g.globalAlpha = 0.3 + souffle * 0.15;
        g.beginPath();
        g.arc(milieu(x), milieu(y), c * (0.52 + souffle * 0.06), 0, 7);
        g.fill();
        g.globalAlpha = 1;
      }
      if (vue.sautes?.has(i)) return poser('popcorn', x, y, 1.05, 0.04);
      ombre(x, y, 0.24);
      const nom = couleur === 'rouge' ? 'grain-rouge' : couleur === 'bleu' ? 'grain-bleu' : 'jaune';
      // Un grain bien éclairé frétille : il est prêt à sauter.
      poser(nom, x, y, 0.86, 0.02, allume ? Math.sin(temps * 26 + i) * 0.13 : 0);
    }),
  );
  for (const { x, y } of p.marmites)
    ajouter(y, () => poser(vue.pleines ? 'marmite2' : 'marmite', x, y, 1, 0.02));
  for (const { x, y } of etat.glaces)
    ajouter(y, () => {
      poser('flaque', x, y, 0.75, -0.34);
      poser('glace', x, y, 1, 0.02);
    });
  for (const { x, y } of vue.fonte?.glaces ?? [])
    ajouter(y, () => {
      const f = vue.fonte!.part;
      g.globalAlpha = Math.min(1, (1 - f) * 3);
      poser('flaque', x, y, 0.75 + f * 0.35, -0.34);
      poser('glace', x, y, 1 - f * 0.8, -0.36 * f);
      g.globalAlpha = 1;
    });
  etat.mobiles.forEach((m, i) => {
    const vol = vue.vol?.rang === i ? vue.vol : null;
    if (m.cuit && !vol) return;
    const { x, y } = vol ?? m;
    ajouter(y + 0.1, () =>
      m.genre === 'grain'
        ? poser('jaune', x, y, 0.86, -0.06, vol ? Math.sin(temps * 14) * 0.25 : 0)
        : poser('caisse2', x, y, 0.95, 0),
    );
  });
  for (const piece of pieces)
    ajouter(piece.y, () => {
      const r = vue.rebond;
      const force = r && r.piece.x === piece.x && r.piece.y === piece.y ? r.force : 0;
      ombre(piece.x, piece.y);
      poser(imageDe(piece), piece.x, piece.y, 1 + Math.sin(force * Math.PI) * 0.18, 0.02);
    });
  objets.sort((a, b) => a.y - b.y).forEach((o) => o.peindre());
}

/** Un objet seul, tenu au doigt ou rangé dans le tiroir. */
export function peindreObjet(
  g: CanvasRenderingContext2D,
  images: Images,
  piece: Pick<Piece, 'outil' | 'sens'>,
  x: number,
  y: number,
  c: number,
): void {
  const t = c * COUVRE;
  g.drawImage(images[imageDe(piece)], x - t / 2, y - t / 2, t, t);
}
