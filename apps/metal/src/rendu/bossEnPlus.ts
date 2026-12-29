import {
  ATTAQUES,
  COU,
  GEYSER,
  morsure,
  SENSEI,
  SOL,
  type Ennemi,
  type Monde,
  type Tir,
  type TypeEnnemi,
} from '../regles';
import { dessinerBulle } from './fondMarin';
import { poser, type Planches } from './sprites';

/** Les boss écrits avec `attaques.ts` : leurs poses, et les tirs qui n'existaient pas avant eux. */

type PoseDe = (e: Ennemi, visee: boolean) => string;
const furieux = (e: Ennemi): string => (e.vie < e.vieMax / 2 ? 'furieux' : 'repos');
/** Levé avant chaque onde, puis baissé au moment du coup. */
const coup = (e: Ennemi, visee: boolean, ecart: number, leve: string, bas: string): string =>
  visee || (e.t - ATTAQUES.visee) % ecart > ecart - 26 ? leve : bas;

export const POSES_FICHES: Partial<Record<TypeEnnemi, PoseDe>> = {
  tortue: (e, visee) =>
    e.etat === 'lance'
      ? 'ouverte'
      : e.etat === 'frappe'
        ? coup(e, visee, ATTAQUES.ecartOndes, 'ouverte', 'repos')
        : 'repos',
  murene: (e) => (['canon', 'lance', 'rugit'].includes(e.etat) ? 'pret' : 'repos'),
  rutabaga(e, visee) {
    if (e.etat === 'canon' || e.etat === 'lance') return visee ? 'tourne' : 'frappe';
    if (e.etat === 'frappe') return coup(e, visee, ATTAQUES.ecartOndes, 'tourne', 'frappe');
    if (e.etat === 'rugit') return visee ? 'tourne' : 'frappe';
    return 'repos';
  },
  baleine(e) {
    if (e.etat === 'aspire') return 'avale';
    return ['rugit', 'lance', 'elan'].includes(e.etat) ? 'jet' : 'repos';
  },
  baudroie(e) {
    if (e.etat === 'charge') return e.t < ATTAQUES.suit + ATTAQUES.signal ? 'eteinte' : 'mord';
    if (e.etat === 'rugit' || e.etat === 'lance') return 'flash';
    return furieux(e);
  },
  rhubarbe(e, visee) {
    if (['bond', 'saute'].includes(e.etat)) return 'bond';
    if (e.etat === 'charge') return visee || e.t % 14 < 7 ? 'pret' : 'bond';
    return e.etat === 'elan' || (e.etat !== 'attente' && visee) ? 'pret' : 'repos';
  },
  maman(e, visee) {
    if (e.etat === 'lance') return 'lance';
    if (e.etat === 'charge') return visee ? 'furieux' : 'court';
    if (e.etat === 'frappe') return coup(e, visee, 52, 'court', 'frappe');
    return furieux(e);
  },
  diplo(e, visee) {
    if (e.etat === 'frappe')
      return visee || (e.t - ATTAQUES.visee) % COU.ecart > COU.dure ? 'pret' : 'frappe';
    return e.etat === 'rugit' || e.etat === 'lance' ? 'pret' : 'repos';
  },
  spino(e, visee) {
    if (e.etat === 'rugit' || e.etat === 'lance') return 'rugit';
    return e.etat === 'charge' && !visee && e.t % 12 < 6 ? 'court' : 'repos';
  },
  sensei(e, visee) {
    if (e.etat === 'disparait') return e.t > SENSEI.efface ? 'lance' : 'repos';
    if (e.etat === 'charge') return 'file';
    return e.etat === 'lance' || e.etat === 'rugit' || visee ? 'lance' : 'repos';
  },
  helichou(e) {
    if (e.etat === 'canon') return 'phare';
    return e.etat === 'lance' || e.etat === 'rugit' ? 'largue' : 'repos';
  },
  sumo(e, visee) {
    if (e.etat === 'frappe') return coup(e, visee, 54, 'leve', 'repos');
    if (e.etat === 'charge' || e.etat === 'souffle') return 'charge';
    if (e.etat === 'elan') return 'leve';
    return e.etat === 'lance' ? 'leve' : 'repos';
  },
  metro(e, visee) {
    if (e.etat === 'lance') return 'ouvre';
    if (e.etat === 'charge') return !visee && e.t % 10 < 5 ? 'repos' : 'fonce';
    return e.etat === 'canon' || e.etat === 'rugit' ? 'fonce' : 'repos';
  },
  dragster(e, visee) {
    if (e.etat === 'lance') return 'pneus';
    if (e.etat === 'charge') return visee || e.t < ATTAQUES.visee + 22 ? 'cabre' : 'repos';
    return e.etat === 'rugit' ? 'cabre' : 'repos';
  },
  araignee(e) {
    if (['saute', 'tombe', 'elan'].includes(e.etat)) return 'griffes';
    return ['canon', 'lance', 'rugit'].includes(e.etat) ? 'charge' : 'repos';
  },
  dj(e, visee) {
    if (e.etat === 'lance') return 'disque';
    if (e.etat === 'frappe') return coup(e, visee, 46, 'mixe', 'basse');
    if (e.etat === 'rugit') return e.t % 20 < 10 ? 'mixe' : 'basse';
    return furieux(e);
  },
  robochou(e, visee) {
    if (e.etat === 'frappe') return coup(e, visee, ATTAQUES.ecartOndes, 'leve', 'frappe');
    if (e.etat === 'lance' || e.etat === 'rugit') return 'missiles';
    if (e.etat === 'charge') return visee ? 'leve' : 'frappe';
    if (e.etat === 'elan') return 'leve';
    return furieux(e);
  },
  scorpion(e) {
    if (e.etat === 'canon' || e.etat === 'lance' || e.etat === 'frappe') return 'dard';
    return e.etat === 'charge' ? 'charge' : 'repos';
  },
  croco(e, visee) {
    if (e.etat === 'lance') return 'gueule';
    if (e.etat === 'charge') return visee || e.t % 12 < 6 ? 'gueule' : 'fonce';
    return 'repos';
  },
  genie(e) {
    if (e.etat === 'souffle') return 'souffle';
    return ['rugit', 'lance', 'frappe'].includes(e.etat) ? 'magie' : 'repos';
  },
  sphinx(e, visee) {
    if (e.etat === 'frappe') return coup(e, visee, 56, 'patte', 'repos');
    if (e.etat === 'canon') return visee ? 'patte' : 'repos';
    return e.etat === 'souffle' || e.etat === 'lance' ? 'sable' : 'repos';
  },
  momiarque(e) {
    return e.etat === 'canon' || e.etat === 'lance' || e.etat === 'rugit' ? 'lance' : 'repos';
  },
  cobra(e, visee) {
    if (e.etat === 'charge') return visee ? 'crache' : 'mord';
    return ['canon', 'lance', 'rugit'].includes(e.etat) ? 'crache' : 'repos';
  },
  scarabor(e, visee) {
    if (e.etat === 'lance') return visee ? 'boule' : 'repos';
    if (e.etat === 'rugit') return 'vole';
    if (e.etat === 'charge') return 'charge';
    if (e.etat === 'frappe') return coup(e, visee, 54, 'furieux', 'charge');
    return furieux(e);
  },
  pharaon(e, visee) {
    if (e.etat === 'lance') return 'cuillere';
    if (e.etat === 'frappe') return coup(e, visee, 54, 'leve', 'repos');
    if (e.etat === 'canon') return 'leve';
    return e.etat === 'rugit' || e.etat === 'souffle' ? 'magie' : furieux(e);
  },
  panais(e, visee) {
    if (e.etat === 'charge') return visee ? 'vise' : 'charge';
    if (e.etat === 'canon') return 'vise';
    return e.etat === 'frappe' ? coup(e, visee, 66, 'vise', 'repos') : 'repos';
  },
  archer(e) {
    if (e.etat === 'canon' || e.etat === 'frappe') return 'ciel';
    return e.etat === 'lance' ? 'vise' : 'repos';
  },
  cuistot(e, visee) {
    if (e.etat === 'canon' && !visee) return 'verse';
    if (e.etat === 'frappe') return coup(e, visee, 56, 'louche', 'repos');
    return ['canon', 'lance', 'rugit'].includes(e.etat) ? 'louche' : 'repos';
  },
  geolier(e, visee) {
    if (e.etat === 'canon' || e.etat === 'lance') return 'cle';
    if (e.etat === 'frappe') return coup(e, visee, 54, 'boulet', 'repos');
    return e.etat === 'charge' ? 'boulet' : 'repos';
  },
  sorciere(e) {
    if (e.etat === 'lance') return 'magie';
    return e.etat === 'rugit' || e.etat === 'frappe' ? 'potion' : 'repos';
  },
  catapulte(e, visee) {
    if (e.etat === 'canon' || e.etat === 'lance') return visee ? 'charge' : 'lance';
    if (e.etat === 'frappe') return coup(e, visee, 54, 'charge', 'lance');
    return e.etat === 'charge' ? 'charge' : 'repos';
  },
  romanesco(e, visee) {
    if (e.etat === 'canon') return 'lance';
    if (e.etat === 'frappe') return coup(e, visee, 54, 'sceptre', 'frappe');
    return e.etat === 'rugit' || e.etat === 'lance' ? 'sceptre' : furieux(e);
  },
  dragon(e, visee) {
    if (e.etat === 'canon' || e.etat === 'lance') return visee ? 'gonfle' : 'souffle';
    if (e.etat === 'souffle' || e.etat === 'rugit') return 'vole';
    if (e.etat === 'frappe') return coup(e, visee, 54, 'gonfle', 'repos');
    return furieux(e);
  },
  avocat(e, visee) {
    if (e.etat === 'charge') return visee ? 'vise' : 'fonce';
    return e.etat === 'canon' || e.etat === 'lance' ? 'vise' : 'repos';
  },
  costaud(e, visee) {
    if (e.etat === 'canon') return 'leve';
    if (e.etat === 'frappe') return coup(e, visee, 66, 'leve', 'masse');
    return e.etat === 'charge' ? 'masse' : 'repos';
  },
  comte(e, visee) {
    if (e.etat === 'charge') return visee ? 'rit' : 'vole';
    return e.etat === 'canon' || e.etat === 'lance' ? 'rit' : 'repos';
  },
  patisson(e, visee) {
    if (e.etat === 'frappe') return coup(e, visee, 70, 'brille', 'repos');
    return e.etat === 'canon' || e.etat === 'lance' ? 'brille' : 'repos';
  },
  clown(e, visee) {
    if (e.etat === 'canon') return 'jongle';
    if (e.etat === 'lance') return e.t % 14 < 7 ? 'tarte' : 'lance';
    return e.etat === 'frappe' && !visee ? 'lance' : 'repos';
  },
  hommecanon(e, visee) {
    if (e.etat === 'canon') return visee ? 'pret' : 'vide';
    return e.etat === 'lance' || e.etat === 'frappe' ? 'pret' : 'repos';
  },
  voyante(e) {
    if (e.etat === 'lance') return 'cartes';
    return e.etat === 'canon' || e.etat === 'frappe' ? 'boule' : 'repos';
  },
  loyal(e, visee) {
    if (e.etat === 'charge') return visee ? 'saute' : 'cheval';
    if (e.etat === 'canon') return 'fouet';
    if (e.etat === 'frappe') return coup(e, visee, 66, 'fouet', 'claque');
    if (e.etat === 'lance') return 'colombes';
    return e.etat === 'rugit' ? 'chapeau' : furieux(e);
  },
  tracteur(e, visee) {
    if (e.etat === 'charge') return visee ? 'cabre' : 'fonce';
    if (e.etat === 'canon') return 'crache';
    return e.etat === 'lance' ? 'lance' : 'repos';
  },
  germe(e, visee) {
    if (e.etat === 'canon' || e.etat === 'rugit') return 'racines';
    if (e.etat === 'lance') return 'spores';
    return e.etat === 'frappe' ? coup(e, visee, 66, 'branche', 'fouet') : 'repos';
  },
  essoreuse(e, visee) {
    if (e.etat === 'charge') return visee ? 'tourne' : 'couche';
    if (e.etat === 'aspire') return 'ouvert';
    if (e.etat === 'canon') return 'tourbillon';
    return e.etat === 'lance' ? 'tourne' : 'repos';
  },
  yeti(e, visee) {
    if (e.etat === 'canon') return 'boule';
    if (e.etat === 'frappe') return coup(e, visee, 66, 'leve', 'tape');
    if (e.etat === 'souffle') return 'souffle';
    if (e.etat === 'lance') return 'leve';
    return e.etat === 'charge' ? (visee ? 'leve' : 'tape') : 'repos';
  },
  jalapeno(e, visee) {
    if (e.etat === 'canon') return 'tire';
    if (e.etat === 'lance') return 'ciel';
    if (e.etat === 'rugit') return 'lasso';
    return e.etat === 'charge' && !visee ? 'saute' : 'repos';
  },
  mammouth(e, visee) {
    if (e.etat === 'lance') return 'crache';
    if (e.etat === 'souffle') return 'souffle';
    if (e.etat === 'charge') return visee ? 'repos' : 'furieux';
    if (e.etat === 'frappe') return coup(e, visee, ATTAQUES.ecartOndes, 'leve', 'repos');
    return furieux(e);
  },
};

const teinte = (e: Ennemi): 'pale' | 'normal' => (e.touche > 3 ? 'pale' : 'normal');

/** La tortue dans sa carapace tremble, puis roule sur elle-même. */
export function dessinerToupie(ctx: CanvasRenderingContext2D, p: Planches, e: Ennemi): void {
  const visee = e.t < ATTAQUES.visee;
  const angle = visee ? Math.sin(e.t * 0.8) * 0.14 : e.x / 26;
  const [dx, dy] = [-Math.sin(angle) * 37, Math.cos(angle) * 37];
  const o = { angle, retourne: true, teinte: teinte(e) };
  poser(ctx, p, 'tortue-boule', e.x + dx, e.y - 34 + dy, o);
}

/** La baudroie éteint sa lampe : le fond s'assombrit, le temps de sa charge. */
export function assombrir(ctx: CanvasRenderingContext2D, m: Monde, h: number): void {
  const e = m.ennemis.find((x) => x.type === 'baudroie' && x.etat === 'charge');
  if (!e) return;
  ctx.fillStyle = `rgba(4, 2, 14, ${Math.min(1, e.t / 30) * 0.72})`;
  ctx.fillRect(m.camera - 20, 0, m.largeurVue + 40, h);
}

/** La murène étirée, de son trou jusqu'à sa tête ; faux tant qu'elle vise. */
export function dessinerMorsure(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  m: Monde,
  e: Ennemi,
): boolean {
  const etat = morsure(m, e);
  if (!etat || etat.bout === null) return false;
  const { y, bout } = etat;
  for (let x = m.camera + m.largeurVue + 20; x > bout + 44; x -= 31)
    poser(ctx, p, 'murene-corps', x, y + 15, { teinte: teinte(e) });
  poser(ctx, p, 'murene-tete', bout + 26, y + 20, { retourne: true, teinte: teinte(e) });
  return true;
}

export function dessinerFeuille(ctx: CanvasRenderingContext2D, t: Tir): void {
  const angle = t.cible === undefined ? Math.PI + Math.sin(t.reste / 4) * 0.35 : t.reste * 0.22;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  for (const [couleur, large, long] of [
    ['#16300c', 8, 16],
    ['#5fae3c', 6, 14],
    ['#d3f58a', 1, 12],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let k = -long; k <= long; k += 2) {
      const demi = Math.max(1, Math.round(large * Math.sqrt(1 - (k / (long + 1)) ** 2)));
      for (let n = -demi; n <= demi; n += 2)
        ctx.fillRect(Math.round(t.x + c * k - s * n), Math.round(t.y + s * k + c * n), 2, 2);
    }
  }
}

const GOUDRON = ['#050408', '#241c2c', '#8a7aa8'] as const;
/** Une boule de goudron, puis une flaque qui colle et fait des bulles. */
function goudron(ctx: CanvasRenderingContext2D, t: Tir, temps: number): void {
  if (t.vx !== 0 || t.vy !== 0 || t.y < SOL - 20) {
    for (const [couleur, r] of [
      ['#f0a848', 10],
      [GOUDRON[0], 9],
      [GOUDRON[1], 6],
    ] as const) {
      ctx.fillStyle = couleur;
      for (let y = -r; y <= r; y++) {
        const demi = Math.round(Math.sqrt(r * r - y * y));
        ctx.fillRect(Math.round(t.x) - demi, Math.round(t.y) + y, demi * 2, 1);
      }
    }
    ctx.fillStyle = GOUDRON[2];
    ctx.fillRect(Math.round(t.x) - 4, Math.round(t.y) - 5, 4, 3);
    return;
  }
  const l = Math.min(18, 6 + t.reste / 4);
  for (const [couleur, demi, y, h] of [
    // Un bord orangé : sur la terre sombre, on voit où ne pas marcher.
    ['#f0a848', l + 3, -7, 8],
    [GOUDRON[0], l + 1, -6, 7],
    [GOUDRON[1], l - 2, -5, 3],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(Math.round(t.x - demi), SOL + y, Math.round(demi * 2), h);
  }
  ctx.fillStyle = GOUDRON[2];
  const bulle = Math.round((temps % 30) / 8);
  ctx.fillRect(Math.round(t.x) - 7, SOL - 6 - bulle, 3 + (bulle % 2), 3);
}

/** L'ancre du capitaine et sa chaîne, jusqu'à sa main. */
function ancre(ctx: CanvasRenderingContext2D, p: Planches, t: Tir, boss?: Ennemi): void {
  const [bx, by] = [boss ? boss.x - 34 : t.x, SOL - 46];
  const long = Math.max(8, Math.hypot(bx - t.x, by - t.y));
  for (let i = 0; i < 1; i += 8 / long) {
    const [x, y] = [Math.round(t.x + (bx - t.x) * i), Math.round(t.y + (by - t.y) * i ** 3)];
    ctx.fillStyle = '#17121a';
    ctx.fillRect(x - 3, y - 2, 6, 5);
    ctx.fillStyle = '#b9a48a';
    ctx.fillRect(x - 2, y - 1, 4, 3);
  }
  const o = { angle: -Math.PI / 2, echelleX: 0.8, echelleY: 0.8 };
  poser(ctx, p, 'ancre-rouille', t.x - 26, t.y - 4, o);
}

/** Le jet d'eau : ça bouillonne sur son repère, puis une colonne monte d'un coup. */
function jet(ctx: CanvasRenderingContext2D, t: Tir, temps: number): void {
  if (t.reste > GEYSER.duree) {
    for (let i = 0; i < 6; i++)
      dessinerBulle(ctx, t.x - 13 + i * 5, SOL - 4 - ((temps + i * 9) % 22), 1 + (i % 3));
    return;
  }
  const pousse = Math.min(1, (GEYSER.duree - t.reste) / 5 + 0.15, t.reste / 6);
  const h = Math.round(GEYSER.h * pousse);
  for (const [couleur, demi] of [
    ['#1a5a8a', 14],
    ['#58c0e8', 11],
    ['#d8f8ff', 5],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let y = 0; y < h; y += 4) {
      const large = demi + (y > h - 16 ? 5 : 0) + Math.sin((y + temps * 6) / 9) * 2;
      ctx.fillRect(Math.round(t.x - large), SOL - y - 4, Math.round(large * 2), 4);
    }
  }
  for (let i = 0; i < 7; i++)
    dessinerBulle(ctx, t.x - 20 + i * 7, SOL - h - 6 + ((temps * 2 + i * 13) % 26), 2 + (i % 2));
}

/** La lueur de la baudroie : une petite ampoule qui flotte. */
function lueur(ctx: CanvasRenderingContext2D, t: Tir): void {
  const r = 8 + Math.round(Math.sin(t.reste / 4));
  for (const [couleur, d] of [
    ['#8a4a10', r + 2],
    ['#ffb52e', r],
    ['#fff6c8', r - 4],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let y = -d; y <= d; y++) {
      const demi = Math.round(Math.sqrt(d * d - y * y));
      ctx.fillRect(Math.round(t.x) - demi, Math.round(t.y) + y, demi * 2, 1);
    }
  }
}

/** Les tirs de ces boss. Dans la mer, le geyser est un jet d'eau ; ailleurs, il brûle. Faux si ce n'en est pas un. */
export function dessinerTirBoss(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  t: Tir,
  temps: number,
  { mer, boss }: { mer: boolean; boss: Ennemi | undefined },
): boolean {
  if (t.type === 'feuille') dessinerFeuille(ctx, t);
  else if (t.type === 'goudron') goudron(ctx, t, temps);
  else if (t.type === 'ancre') ancre(ctx, p, t, boss);
  else if (t.type === 'geyser' && mer) jet(ctx, t, temps);
  else if (t.type === 'orbe' && mer) lueur(ctx, t);
  else return false;
  return true;
}
