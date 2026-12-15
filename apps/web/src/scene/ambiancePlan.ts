/**
 * Où poser les petits détails d'ambiance (herbes hautes, cailloux, champignons) : uniquement
 * dans les coins libres de la Prairie, jamais dans l'enclos où marchent les cochons d'Inde.
 * Toujours au même endroit (pas de Math.random) : la ferme garde le même visage d'une visite à
 * l'autre. Tous les objets déplaçables (la cabane depuis l'étape B, foin, gamelle, biberon,
 * mangeoire, abreuvoir, nid, Piquou, boîte aux lettres) bougent, et le chemin les suit : la scène
 * cache les détails des cases qu'ils occupent et des pavés du chemin (`detailVisible`).
 */
import { SANS_BANDES, sansBande, type BandesScene } from './formeScene';
import { dansCouloirRuisseau } from './jardinPlan';
import { glisserVersBandes, hasardFixe, planDe } from './plan';
import { caseSousPointLibre } from './placementScene';

/** Largeur de la lisière le long de la clôture où poussent touffes et galets. */
const LARGEUR_LISIERE = 1.6;

/** Retrait du bord utilisable par rapport au bord de la ferme (la clôture est à 0,15 : on reste juste devant). */
const RETRAIT_AMBIANCE = 0.32;

export interface Detail {
  x: number;
  z: number;
  /** Rotation autour de l'axe vertical (radians). */
  angle: number;
  /** Taille relative (1 = normale). */
  taille: number;
  /** Petit numéro fixe pour choisir une teinte. */
  teinte: number;
}

/** Les détails d'ambiance d'une ferme de côté `taille` (voir `ambianceDe`). */
export interface PlanAmbiance {
  /** Bord intérieur utilisable de la ferme de la cabane (|x| et |z| au plus), sans les bandes. */
  bord: number;
  /** Vrai si un détail de rayon `marge` peut se poser en (x, z) sans rien gêner. */
  estLibre: (x: number, z: number, marge?: number) => boolean;
  /** Gros buissons ronds dans les coins libres (pompons de feutre, 3 fois plus grands). */
  buissons: readonly Detail[];
  /** Touffes d'herbe haute qui ondulent au vent, le long de la clôture et autour du décor. */
  herbesHautes: readonly Detail[];
  /** Petits galets ronds posés dans l'herbe. */
  cailloux: readonly Detail[];
  /** Petites familles de champignons (chapeau rouge à pois). */
  champignons: readonly Detail[];
}

/** Gros buissons de la ferme de départ (x, z, taille) ; ils suivent le bord le plus proche. */
const COINS_BUISSONS: ReadonlyArray<readonly [number, number, number]> = [
  // J5 : poussé dans le coin et un peu plus petit, pour laisser sa place à la boîte aux lettres.
  [-3.35, 3.45, 0.8],
  [-3.35, -0.6, 0.85],
  [3.35, -3.35, 0.9],
  [-0.55, 3.4, 0.8],
  [3.35, 0.45, 0.75],
  // J3 : remplace celui qui a laissé la place à la mangeoire.
  [3.35, -1.3, 0.7],
];

/** Familles de champignons de la ferme de départ (centre) ; elles suivent le bord le plus proche. */
const COINS_CHAMPIGNONS: ReadonlyArray<readonly [number, number]> = [
  [-3.5, 2.05],
  [3.45, -1.15],
  [1.05, -3.4],
  [2.35, 3.45],
  [3.45, 2.5],
];

/** Une coordonnée proche d'un bord (≥ 2,5 du centre) suit ce bord quand la ferme grandit. */
function versLeBord(v: number, d: number): number {
  return Math.abs(v) >= 2.5 ? v + Math.sign(v) * d : v;
}

function construireAmbiance(taille: number): PlanAmbiance {
  const f = planDe(taille);
  const d = f.decalage;
  const bord = f.taille / 2 - RETRAIT_AMBIANCE;
  const { enclos } = f;

  /**
   * Obstacles ronds fixes : centre et rayon (les fleurs). La cabane, le chemin et les autres objets
   * se déplacent : leurs cases cachent les détails (`detailVisible`).
   */
  const ronds: ReadonlyArray<readonly [number, number, number]> = f.fleurs.map(
    ([x, z]) => [x, z, 0.3] as const,
  );

  const estLibre = (x: number, z: number, marge = 0.1): boolean => {
    if (Math.abs(x) > bord || Math.abs(z) > bord) return false;
    if (
      x > enclos.xMin - marge &&
      x < enclos.xMax + marge &&
      z > enclos.zMin - marge &&
      z < enclos.zMax + marge
    )
      return false;
    return ronds.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r + marge);
  };

  /** Parcourt une grille légèrement secouée et garde les points libres choisis par le hasard fixe. */
  const semer = (pas: number, graine: number, densite: number, marge: number): Detail[] => {
    const res: Detail[] = [];
    const n = Math.ceil((2 * bord) / pas);
    for (let a = 0; a <= n; a++) {
      for (let b = 0; b <= n; b++) {
        const h1 = hasardFixe(a + graine, b * 1.7 + graine);
        if (h1 > densite) continue;
        const h2 = hasardFixe(b + graine * 3.1, a + 0.37);
        const h3 = hasardFixe(a * 2.3 + 0.11, b + graine * 0.7);
        const x = -bord + a * pas + (h2 - 0.5) * pas * 0.8;
        const z = -bord + b * pas + (h3 - 0.5) * pas * 0.8;
        // Le long de la clôture seulement : dans une grande ferme, le pré entre le coin repas et
        // l'enclos reste une belle herbe dégagée (pas un semis de touffes).
        if (d > 0 && Math.max(Math.abs(x), Math.abs(z)) < bord - LARGEUR_LISIERE) continue;
        if (!estLibre(x, z, marge)) continue;
        res.push({
          x,
          z,
          angle: h2 * Math.PI * 2,
          taille: 0.75 + h3 * 0.5,
          teinte: Math.floor(h1 * 97),
        });
      }
    }
    return res;
  };

  const buissons = COINS_BUISSONS.map(
    ([x, z, t]) => [versLeBord(x, d), versLeBord(z, d), t] as const,
  )
    .filter(([x, z]) => estLibre(x, z, 0.2))
    .map(([x, z, t], k) => ({ x, z, angle: k * 1.7, taille: t, teinte: k }));

  const herbesHautes = semer(0.45, 3, 0.9, 0.08).filter(
    (h) => !buissons.some((b) => Math.hypot(b.x - h.x, b.z - h.z) < 0.55 * b.taille + 0.15),
  );

  const cailloux = semer(0.6, 11, 0.7, 0.12).filter(
    (c) => !herbesHautes.some((h) => Math.hypot(h.x - c.x, h.z - c.z) < 0.18),
  );

  const voisins: ReadonlyArray<readonly [number, number, number]> = [
    [0, 0, 1],
    [0.16, 0.1, 0.65],
    [-0.08, 0.17, 0.5],
  ];
  const champignons = COINS_CHAMPIGNONS.flatMap(([x0, z0], k) => {
    const cx = versLeBord(x0, d);
    // Le long de la clôture de gauche, devant la cabane : ils avancent avec la cabane.
    const cz = x0 <= -2.5 && Math.abs(z0) < 2.5 ? z0 + f.avanceGauche : versLeBord(z0, d);
    return voisins
      .slice(0, k % 2 === 0 ? 3 : 2)
      .map(([dx, dz, t], n) => ({
        x: cx + dx,
        z: cz + dz,
        angle: hasardFixe(k, n) * Math.PI * 2,
        taille: t,
        teinte: (k + n) % 2,
      }))
      .filter((c) => estLibre(c.x, c.z, 0.05));
  });

  return { bord, estLibre, buissons, herbesHautes, cailloux, champignons };
}

/**
 * Les détails de la ferme de côté `taille` dans la ferme agrandie de `bandes` : ceux de la lisière
 * suivent la clôture qui recule (`glisserVersBandes`), et aucun ne reste dans l'enclos agrandi
 * (là où se promènent les cochons d'Inde) ni sur une fleur.
 */
function agrandirAmbiance(base: PlanAmbiance, taille: number, bandes: BandesScene): PlanAmbiance {
  const f = planDe(taille, bandes);
  const { enclos } = f;
  const ronds = f.fleurs.map(([x, z]) => [x, z, 0.3] as const);
  const estLibre = (x: number, z: number, marge = 0.1): boolean => {
    if (
      x < f.rect.xMin + RETRAIT_AMBIANCE ||
      x > f.rect.xMax - RETRAIT_AMBIANCE ||
      z < f.rect.zMin + RETRAIT_AMBIANCE ||
      z > f.rect.zMax - RETRAIT_AMBIANCE
    )
      return false;
    if (
      x > enclos.xMin - marge &&
      x < enclos.xMax + marge &&
      z > enclos.zMin - marge &&
      z < enclos.zMax + marge
    )
      return false;
    // Le ruisseau du Jardin des copains longe le bord extérieur de sa bande : rien n'y pousse.
    if (dansCouloirRuisseau(f.forme.bandesAchetees, x, z)) return false;
    return ronds.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r + marge);
  };
  const glisser = (liste: readonly Detail[], marge: number): Detail[] =>
    liste
      .map((d) => {
        const [x, z] = glisserVersBandes(d.x, d.z, taille, bandes);
        return { ...d, x, z };
      })
      .filter((d) => estLibre(d.x, d.z, marge));
  return {
    bord: base.bord,
    estLibre,
    buissons: glisser(base.buissons, 0.2),
    herbesHautes: glisser(base.herbesHautes, 0.08),
    cailloux: glisser(base.cailloux, 0.12),
    champignons: glisser(base.champignons, 0.05),
  };
}

const AMBIANCES = new Map<string, PlanAmbiance>();

/** Les détails d'ambiance d'une ferme de côté `taille` (avec ses bandes), calculés une seule fois. */
export function ambianceDe(taille?: number, bandes: BandesScene = SANS_BANDES): PlanAmbiance {
  const t = planDe(taille).taille;
  const cleBase = `${t}`;
  let base = AMBIANCES.get(cleBase);
  if (!base) {
    base = construireAmbiance(t);
    AMBIANCES.set(cleBase, base);
  }
  if (sansBande(bandes)) return base;
  const cle = `${t}|${bandes.gauche},${bandes.arriere},${bandes.droite},${bandes.avant}`;
  let a = AMBIANCES.get(cle);
  if (!a) {
    a = agrandirAmbiance(base, t, bandes);
    AMBIANCES.set(cle, a);
  }
  return a;
}

/** Clé « i,j » de la case sous un détail (repère des poses, `caseSousPointLibre`). */
export function caseDuDetail(d: { x: number; z: number }, taille?: number): string {
  const c = caseSousPointLibre(d.x, d.z, taille);
  return `${c.i},${c.j}`;
}

/**
 * Vrai si le détail reste visible : sa case n'est pas prise par un objet déplaçable ni par un
 * pavé du chemin (`prises`, clés « i,j »). Un gros buisson (rayon `rayon`) se cache dès qu'il déborde sur une case prise.
 */
export function detailVisible(
  d: { x: number; z: number },
  prises: ReadonlySet<string>,
  rayon = 0,
  taille?: number,
): boolean {
  if (prises.size === 0) return true;
  for (const dx of rayon > 0 ? [-rayon, 0, rayon] : [0]) {
    for (const dz of rayon > 0 ? [-rayon, 0, rayon] : [0]) {
      if (prises.has(caseDuDetail({ x: d.x + dx, z: d.z + dz }, taille))) return false;
    }
  }
  return true;
}
