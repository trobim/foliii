import {
  ENCRE,
  peindreCiseaux,
  peindreClou,
  peindreCorde,
  peindreEclat,
  peindreEquerres,
  peindreEtagere,
  peindreGlace,
  peindreGlacon,
  peindreMarmite,
  peindreNacelle,
  peindreNumero,
  peindrePoids,
  peindrePorte,
  peindrePrisme,
  peindreRoue,
  peindreSocle,
  peindreTrou,
  peindreVerre,
} from './formes';
import type { Images, NomImage } from './images';
import type { Monde } from './mondes';
import {
  cordesDe,
  COURSE,
  eclairer,
  en,
  poidsDe,
  type Case,
  type Corde,
  type Couleur,
  type Etat,
  type Outil,
  type Piece,
  type Plateau,
  type Rayon,
} from './regles';

export { ENCRE };
/** Une image couvre 4/3 de case : tous les objets gardent la même échelle. */
const COUVRE = 4 / 3;
const TEINTES: Readonly<Record<Couleur, readonly [string, string]>> = {
  blanc: ['#fff1a0', '#ffffff'],
  jaune: ['#ffbe1a', '#fff0b0'],
  rouge: ['#ee4438', '#ffcfc8'],
  bleu: ['#2b86ea', '#cfe6ff'],
};

export const imageGrain = (couleur: Couleur): NomImage =>
  couleur === 'rouge' ? 'grain-rouge' : couleur === 'bleu' ? 'grain-bleu' : 'jaune';

/** Ce que la scène ajoute aux règles : où en est chaque mouvement. */
export interface Vue {
  monde: Monde;
  plateau: Plateau;
  pieces: readonly Piece[];
  etat: Etat;
  temps: number;
  /** Grains déjà sautés pendant l'essai. */
  sautes?: ReadonlySet<number>;
  /** Mobile en train de tomber, à la place de sa case. */
  vol?: { rang: number; x: number; y: number };
  /** Poulie en train de bouger, de 0 à 1, et l'état d'arrivée. */
  monte?: { rang: number; part: number; apres: Etat };
  /** Outil tenu ou choisi qui ne va qu'à certaines places : elles s'éclairent. */
  cherche?: Outil | null;
  /** Glaçons en train de fondre, de 0 à 1. */
  fonte?: { glaces: readonly Case[]; part: number };
  /** Marmites pleines. */
  pleines?: boolean;
  /** Case visée par l'objet tenu. */
  visee?: (Case & { bonne: boolean }) | null;
  /** Objet posé qu'on vient de toucher : il rebondit, de 1 à 0. */
  rebond?: { piece: Case; force: number } | null;
}

/** Où tiennent les ciseaux sur une corde, et leur angle : les lames en travers, les anneaux dehors. */
export function pincer({ clou }: Corde, m: Case): Case & { angle: number } {
  const [x, y] = [clou.x + (m.x - clou.x) * 0.45, clou.y + (m.y - clou.y) * 0.45];
  const angle =
    Math.atan2(m.y - clou.y, m.x - clou.x) + (m.x > clou.x + 0.01 ? -1 : 1) * (Math.PI / 2);
  return { x, y, angle };
}

/** Dessine un plateau ; `c` est le côté d'une case, l'origine son coin haut gauche. */
export function peindrePlateau(
  g: CanvasRenderingContext2D,
  images: Images,
  vue: Vue,
  c: number,
): void {
  const { plateau: p, pieces, etat, temps } = vue;
  const decor = p.chute ? vue.monde.face : vue.monde.dessus;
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
    // De face, rien n'est posé sur un sol : tout est accroché au mur.
    if (p.chute) return;
    // D'en haut, l'ombre est juste dessous, un peu décalée.
    g.fillStyle = 'rgb(30 50 90 / 0.25)';
    g.beginPath();
    g.arc(milieu(x) + c * 0.04, milieu(y) + c * 0.07, c * r, 0, 7);
    g.fill();
  };

  // --- Le sol, ou le mur du fond quand on regarde de face ---
  g.lineJoin = g.lineCap = 'round';
  decor.plateau(g, p.largeur, p.hauteur, c);
  if (vue.visee) {
    g.fillStyle = vue.visee.bonne ? 'rgb(255 255 255 / 0.55)' : 'rgb(230 70 50 / 0.45)';
    g.beginPath();
    g.roundRect((vue.visee.x + 0.05) * c, (vue.visee.y + 0.05) * c, c * 0.9, c * 0.9, c * 0.14);
    g.fill();
  }

  const elan = (q: Case): number => {
    const b = vue.rebond;
    return b && b.piece.x === q.x && b.piece.y === q.y ? Math.sin(b.force * Math.PI) * 0.18 : 0;
  };

  // --- Les poulies : la porte, la nacelle ou la caisse, et la corde qui les relie ---
  const eclat = 0.55 + 0.25 * Math.sin(temps * 6);
  const descente = (rang: number): number =>
    COURSE * (vue.monte?.rang === rang ? vue.monte.part : etat.levees[rang] ? 1 : 0);
  p.poulies.forEach(({ porte, charge, poids, caisse }, i) => {
    const d = descente(i);
    const [px, cx] = [milieu(porte.x), milieu(charge.x)];
    const axe = milieu(0);
    const [bp, bc] = [milieu(porte.y - d) - c * 1.5, milieu(charge.y + d) - c * 0.45];
    const sens = Math.sign(cx - px);
    const r = c * 0.36;
    peindreCorde(
      g,
      [
        [px, Math.max(axe, bp)],
        [px, axe - r * 0.3],
        [px + sens * r * 0.4, axe - r],
        [cx - sens * r * 0.4, axe - r],
        [cx, axe - r * 0.3],
        [cx, bc],
      ],
      c,
    );
    for (const x of [px, cx]) peindreRoue(g, x, axe, c, sens * d * 2.6);
    peindrePorte(g, px, milieu(porte.y - d), c, poids);
    if (caisse !== null) return;
    const pose = en(pieces, charge.x, charge.y);
    const y = milieu(charge.y + d);
    peindreNacelle(g, cx, y, c, vue.cherche && poidsDe(vue.cherche) ? eclat : 0);
    if (!pose) return;
    const n = poidsDe(pose.outil);
    peindrePoids(g, cx, y + c * (0.14 - n * 0.05), c * (1 + elan(pose)), n);
  });

  const miroirs = pieces.filter((q) => q.outil === 'miroir');
  for (const q of miroirs) peindreSocle(g, milieu(q.x), milieu(q.y), c, q.sens);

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
  // La glace passe sur la lumière sans la cacher : on la voit arriver, taper et repartir.
  for (const q of miroirs) peindreGlace(g, milieu(q.x), milieu(q.y), c * (1 + elan(q)), q.sens);
  for (const q of miroirs)
    for (const r of lumiere.rayons) {
      if (r.a.x !== q.x || r.a.y !== q.y) continue;
      const [vx, vy] = [Math.sign(r.de.x - q.x), Math.sign(r.de.y - q.y)];
      const s = q.sens === '/' ? 1 : -1;
      // Du côté d'où vient la lumière.
      const cote = Math.sign(vx + s * vy) * 0.09;
      peindreEclat(
        g,
        milieu(q.x) + cote * c,
        milieu(q.y) + s * cote * c,
        c * (0.17 + souffle * 0.035),
        temps * 0.8,
      );
    }

  // --- Les objets, du fond vers l'avant ---
  const objets: { y: number; peindre: () => void }[] = [];
  const ajouter = (y: number, peindre: () => void): void => void objets.push({ y, peindre });
  for (const { x, y, paire } of p.trous)
    ajouter(y - 1, () => peindreTrou(g, milieu(x), milieu(y), c, paire));
  p.murs.forEach(({ x, y }, i) =>
    ajouter(y, () => {
      g.save();
      g.translate(x * c, y * c);
      decor.obstacle(g, c, i, images);
      g.restore();
    }),
  );
  for (const { x, y, dx, dy } of p.torches)
    ajouter(y, () => {
      ombre(x, y, 0.26);
      peindreTorche(g, images, dx, dy, milieu(x), milieu(y), c);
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
      if (p.chute && y + 1 < p.hauteur && !en(p.murs, x, y + 1))
        peindreEtagere(g, milieu(x), milieu(y), c);
      // Un grain bien éclairé frétille : il est prêt à sauter.
      poser(imageGrain(couleur), x, y, 0.86, 0.02, allume ? Math.sin(temps * 26 + i) * 0.13 : 0);
    }),
  );
  for (const { x, y } of p.marmites)
    ajouter(y, () => {
      if (vue.pleines)
        for (const [dx, haut] of [
          [-0.24, 0.24],
          [0.24, 0.24],
          [0, 0.36],
        ] as const)
          poser('popcorn', x + dx, y, 0.55, haut);
      peindreMarmite(g, x * c, y * c, c);
    });
  for (const { x, y } of p.depart.glaces) ajouter(y - 1, () => peindreEquerres(g, x * c, y * c, c));
  for (const { x, y } of etat.glaces) ajouter(y, () => peindreGlacon(g, x * c, y * c, c));
  for (const { x, y } of vue.fonte?.glaces ?? [])
    ajouter(y, () => {
      const f = vue.fonte!.part;
      g.globalAlpha = Math.min(1, (1 - f) * 3);
      peindreGlacon(g, x * c, y * c, c, f * 0.9);
      g.globalAlpha = 1;
    });
  const place = (i: number): Case => {
    const m = etat.mobiles[i]!;
    if (vue.vol?.rang === i) return vue.vol;
    const y = vue.monte ? m.y + (vue.monte.apres.mobiles[i]!.y - m.y) * vue.monte.part : m.y;
    return { x: m.x, y };
  };
  // Les cordes restent derrière ce qu'elles portent ; coupées, il en pend un bout.
  const tendues = cordesDe(p, pieces, etat);
  p.cordes.forEach((q) =>
    ajouter(-2, () => {
      const [x, y] = [milieu(q.clou.x), milieu(q.clou.y)];
      const m = place(q.mobile);
      const tendue = tendues.includes(q);
      peindreCorde(
        g,
        [[x, y], tendue ? [milieu(m.x), milieu(m.y) - c * 0.1] : [x, y + c * 0.62]],
        c,
        tendue && vue.cherche === 'ciseaux' ? eclat : 0,
      );
      peindreClou(g, x, y, c);
    }),
  );
  etat.mobiles.forEach((m, i) => {
    const vol = vue.vol?.rang === i ? vue.vol : null;
    if (m.cuit && !vol) return;
    const { x, y } = place(i);
    ajouter(y + 0.1, () =>
      m.genre === 'grain'
        ? poser('jaune', x, y, 0.95, -0.13, vol ? Math.sin(temps * 14) * 0.25 : 0)
        : poser('caisse2', x, y, 1, -0.07),
    );
  });
  for (const piece of pieces) {
    if (piece.outil === 'miroir' || poidsDe(piece.outil)) continue;
    if (piece.outil === 'ciseaux') {
      const corde = p.cordes.find((q) => q.clou.x === piece.x && q.clou.y === piece.y);
      if (!corde || !tendues.includes(corde)) continue;
      const { x, y, angle } = pincer(corde, place(corde.mobile));
      const ordre = pieces.filter((q) => q.outil === 'ciseaux').indexOf(piece) + 1;
      ajouter(90, () => {
        const k = c * (1 + elan(piece));
        peindreCiseaux(g, milieu(x), milieu(y), k, angle);
        if (p.cordes.length < 2) return;
        // Le numéro se tient au bout des anneaux.
        const loin = -0.62 * c;
        const [dx, dy] = [Math.cos(angle) * loin, Math.sin(angle) * loin];
        peindreNumero(g, milieu(x) + dx, milieu(y) + dy, k, ordre);
      });
      continue;
    }
    ajouter(piece.y, () => {
      if (piece.outil !== 'prisme') ombre(piece.x, piece.y);
      peindreObjet(g, images, piece, milieu(piece.x), milieu(piece.y), c * (1 + elan(piece)));
    });
  }
  objets.sort((a, b) => a.y - b.y).forEach((o) => o.peindre());
}

export function peindreTorche(
  g: CanvasRenderingContext2D,
  images: Images,
  dx: number,
  dy: number,
  x: number,
  y: number,
  c: number,
): void {
  g.save();
  g.translate(x, y);
  // Vers la gauche, on retourne l'image plutôt que de mettre la torche sur le dos.
  if (dx < 0) g.scale(-1, 1);
  else g.rotate(Math.atan2(dy, dx));
  const t = c * COUVRE;
  g.drawImage(images.torche, -t / 2, -t / 2, t, t);
  g.restore();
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
  if (piece.outil === 'miroir') {
    peindreSocle(g, x, y, c, piece.sens);
    return peindreGlace(g, x, y, c, piece.sens);
  }
  if (piece.outil === 'prisme') return peindrePrisme(g, x, y, c);
  if (piece.outil === 'rouge' || piece.outil === 'bleu')
    return peindreVerre(g, x, y, c, piece.outil);
  if (piece.outil === 'ciseaux') return peindreCiseaux(g, x, y, c * 1.05, -0.5);
  if (piece.outil !== 'loupe')
    return peindrePoids(g, x, y + c * 0.05, c * 0.92, poidsDe(piece.outil));
  const t = c * COUVRE;
  g.drawImage(images.loupe, x - t / 2, y - t / 2, t, t);
}

/** Le tiroir de bois, vide. */
export function peindreTiroir(
  g: CanvasRenderingContext2D,
  bac: { x: number; y: number; l: number; h: number },
): void {
  g.lineJoin = 'round';
  g.fillStyle = 'rgb(58 32 18 / 0.25)';
  g.beginPath();
  g.roundRect(bac.x + 2, bac.y + 6, bac.l, bac.h, 20);
  g.fill();
  g.beginPath();
  g.roundRect(bac.x, bac.y, bac.l, bac.h, 20);
  g.fillStyle = '#c17c45';
  g.fill();
  g.strokeStyle = ENCRE;
  g.lineWidth = 4;
  g.stroke();
  g.save();
  g.setLineDash([8, 7]);
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(bac.x + 8, bac.y + 8, bac.l - 16, bac.h - 16, 13);
  g.stroke();
  g.restore();
}
