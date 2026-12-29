import { construire } from './base';
import { longueur } from './exact';
import { Hasard } from './hasard';
import {
  BLOC,
  BORD,
  CHUTE,
  DUEL_LONG,
  FEU,
  FORCE_MIN,
  GLACE_TOUS_LES,
  GRAVITE,
  HAUTEUR,
  LARGEUR,
  MONDES,
  OBUS,
  PAS,
  PLUIE,
  POIS,
  PUISSANCE,
  PUISSANCE_LARGE,
  PV,
  REPARE_PART,
  REPARE_TOUS_LES,
  SOL,
  TIRS_DUEL_MAX,
  ROUES,
} from './reglages';
import { creerPortes, FILE_PORTE, PART_PORTE, POIS_PORTE } from './portes';
import { creerRelief } from './relief';
import { audessus, caseDe, colonne, courseDe, enFalaise, milieuDe, murDe, surRoues } from './socle';
import type {
  Atouts,
  Bloc,
  Camp,
  Canon,
  Champignon,
  Heros,
  Niveau,
  Obus,
  Partie,
  Visee,
} from './types';
import { aSonEffet, creerObus, largeurBase, sens, voler } from './vol';

export const autre = (c: Camp): Camp => (c === 0 ? 1 : 0);

export const SANS_ATOUT: Atouts = {
  puissance: 0,
  bouclier: 0,
  reparation: 0,
  ventilateur: 0,
  vigie: 0,
  obus: {},
  heros: {},
};
/** Tous les canons d'un camp, le principal d'abord. */
export const canonsDe = (p: Partie, camp: Camp): Canon[] => [p.canons[camp], ...p.renforts[camp]];
const tousLesCanons = (p: Partie): Canon[] => [...canonsDe(p, 0), ...canonsDe(p, 1)];
/** Celui qui vise ou vient de tirer ; pour l'autre camp, le principal. */
export const canonActif = (p: Partie, camp: Camp): Canon =>
  canonsDe(p, camp)[p.tour === camp ? p.actif : 0]!;

/** Une base plus large que le plateau, ou une cave : on aplanit, puis on creuse. */
function terrasser(p: Partie, camp: Camp): void {
  // Ni la route ni la falaise ne se creusent.
  if (p.niveau.special) return;
  const plan = p.niveau.bases[camp];
  const { cave = 0, colonnes } = plan;
  if (colonnes <= 6 && !cave) return;
  const poser = (x: number, y: number, v: number): void =>
    p.relief.poser(camp === 0 ? x : LARGEUR - 1 - x, y, v);
  const bord = largeurBase(plan);
  const fond = SOL + Math.min(2, cave) * BLOC;
  for (let x = BORD; x < bord + 6; x++) {
    for (let y = HAUTEUR >> 1; y <= SOL; y++) poser(x, y, 0);
    for (let y = SOL + 1; y < HAUTEUR; y++) poser(x, y, x < bord && y <= fond ? 0 : 1);
  }
  p.relief.version++;
}

/** `jauge` : la pluie de carottes déjà gagnée dans les niveaux d'avant. */
export function creerPartie(niveau: Niveau, equipes: [Heros[], Heros[]], jauge = 0): Partie {
  const hasard = new Hasard(niveau.graine);
  const atouts = niveau.atouts ?? [SANS_ATOUT, SANS_ATOUT];
  const relief = creerRelief(niveau, hasard);
  let id = 0;
  const suivant = (): number => ++id;
  // En duel, les deux bases ont exactement les mêmes blocs.
  const tirage = (): Hasard => (niveau.duel ? new Hasard(niveau.graine + 7) : hasard);
  const a = construire(0, niveau, tirage(), suivant);
  // Une tour géante ne dépend pas des achats du joueur : elle garde ses trous d'un essai à l'autre.
  const b = construire(
    1,
    niveau,
    niveau.bases[1].geante ? new Hasard(niveau.graine + 7) : tirage(),
    suivant,
  );
  const cx = milieuDe(niveau);
  const ecarts = [0, 1].map(() => 78 + hasard.tirer() * 14);
  // En duel, au pixel près : le sol se lit alors pareil des deux côtés.
  if (niveau.duel) ecarts[0] = ecarts[1] = Math.round(ecarts[0]!);
  // Sur la montagne plutôt que sur la route des chariots.
  if (surRoues(niveau)) ecarts[0] = ecarts[1] = 56;
  const champignons: Champignon[] =
    niveau.monde === 'jungle' && !enFalaise(niveau)
      ? ecarts
          .map((d, i) => cx + (i ? d : -d))
          .map((x) => ({
            x,
            y: relief.sommet(x - 4, 8, 60) - 24,
            r: 13,
          }))
      : [];
  const p: Partie = {
    niveau,
    relief,
    blocs: [...a.blocs, ...b.blocs],
    canons: [a.canons[0]!, b.canons[0]!],
    renforts: [a.canons.slice(1), b.canons.slice(1)],
    actif: 0,
    file: [],
    atouts,
    boucliers: [atouts[0].bouclier, atouts[1].bouclier],
    roule: [0, 0],
    champignons,
    portes: [],
    jauges: [Math.max(0, Math.min(PLUIE.pleine, jauge)), 0],
    pleut: false,
    equipes,
    munitions: [{ ...niveau.munitions[0] }, { ...niveau.munitions[1] }],
    obus: [],
    eboulis: [],
    phase: 'vise',
    tour: 0,
    tirs: [0, 0],
    tours: [0, 0],
    vent: 0,
    ventManche: 0,
    gagnant: null,
    riposte: false,
    egalite: false,
    depart: [a.blocs.length, b.blocs.length],
    hasard,
    faits: [],
    prochainId: id + 1,
    calme: 0,
  };
  soufflerVent(p);
  terrasser(p, 0);
  terrasser(p, 1);
  p.portes = creerPortes(niveau, relief);
  p.file = canonsDe(p, 0)
    .map((_, i) => i)
    .slice(1);
  return p;
}
/** En duel, le vent d'une manche est le même pour les deux : dans le dos, ou de face, autant pour l'un que pour l'autre. */
function soufflerVent(p: Partie): void {
  if (!p.niveau.duel || p.tour === 0)
    p.ventManche = Math.round((p.hasard.tirer() * 2 - 1) * p.niveau.ventMax);
  p.vent = p.niveau.duel && p.tour === 1 ? 0 - p.ventManche : p.ventManche;
}

/** Poupi entraîné gèle plus souvent. */
export const glaceTousLes = (niveau: number): number =>
  Math.max(1, GLACE_TOUS_LES - (niveau >= 3 ? 1 : 0) - (niveau >= 9 ? 1 : 0));
/** Mimou entraîné : des explosions encore plus grandes. */
export const feuDe = (niveau: number): number => FEU + niveau * 0.6;
/** Chocolat entraîné : combien de blocs, et tous les combien de tours. */
export const reparationDe = (niveau: number): { blocs: number; tous: number } => ({
  blocs: 1 + (niveau >= 3 ? 1 : 0) + (niveau >= 9 ? 1 : 0),
  tous: niveau >= 6 ? 1 : REPARE_TOUS_LES,
});
function remplir(p: Partie, camp: Camp, plus: number): void {
  if (!p.pleut) p.jauges[camp] = Math.min(PLUIE.pleine, p.jauges[camp] + plus);
}
/** La pluie de carottes : tout le ciel tombe sur l'autre château, de l'arrière à l'avant. */
function pleuvoir(p: Partie, camp: Camp): boolean {
  if (p.jauges[camp] < PLUIE.pleine) return false;
  p.jauges[camp] = 0;
  p.pleut = true;
  p.tirs[camp]++;
  const lui = autre(camp);
  const s = sens(camp);
  const { colonnes, hauteur, cave = 0 } = p.niveau.bases[lui];
  // Entre deux falaises, elle tombe tout droit : la montagne cacherait le château.
  const couche = enFalaise(p.niveau);
  const large = (couche ? hauteur + 2 + Math.min(2, cave) : colonnes) * BLOC;
  const bord = couche
    ? murDe(p.niveau, lui) - (lui === 0 ? large : 0)
    : colonne(lui, lui === 0 ? 0 : colonnes - 1) + sens(lui) * p.roule[lui];
  const vx = couche ? 0 : PLUIE.vx;
  const depart = -30;
  // Où il faut lâcher une carotte pour qu'elle tombe au milieu du château.
  const recul = (vx * (SOL - 40 - depart)) / PLUIE.vy;
  const visee: Visee = { sorte: 'boulet', angle: 0, force: 1 };
  for (let i = 0; i < PLUIE.carottes; i++) {
    // Un pas qui saute d'un bout à l'autre : jamais deux carottes de suite au même endroit.
    // En duel, elles tombent aux mêmes endroits pour les deux, vus de chaque château.
    const part =
      (((i * 7) % PLUIE.carottes) + (p.niveau.duel ? 0.5 : p.hasard.tirer())) / PLUIE.carottes;
    const ici = lui === 0 ? 1 - part : part;
    p.obus.push({
      ...creerObus(p, camp, canonActif(p, camp), visee),
      sorte: 'carotte',
      x: bord - 8 + ici * (large + 16) - s * recul,
      y: depart,
      vx: s * vx,
      vy: PLUIE.vy,
      rebonds: 0,
      sorti: true,
      rang: i,
      attend: i * PLUIE.file,
      feu: p.equipes[camp].includes('mimou'),
    });
  }
  if (!p.niveau.duel) canonActif(p, camp).abri = false;
  p.phase = 'vol';
  p.faits.push({ quoi: 'pluie', camp });
  return true;
}

/** Tire, si c'est bien à ce camp et s'il lui reste de ces obus. */
export function tirer(p: Partie, camp: Camp, v: Visee): boolean {
  if (p.phase !== 'vise' || p.tour !== camp || v.force < FORCE_MIN) return false;
  if (v.pluie) return pleuvoir(p, camp);
  const reste = p.munitions[camp][v.sorte];
  if (v.sorte !== 'boulet') {
    if (!reste) return false;
    p.munitions[camp][v.sorte] = reste - 1;
  }
  const c = canonActif(p, camp);
  const o = creerObus(p, camp, c, { ...v, force: Math.min(1, v.force) });
  p.tirs[camp]++;
  const glace = glaceTousLes(p.atouts[camp].heros.poupi ?? 0);
  o.feu = p.equipes[camp].includes('mimou');
  o.glace = p.equipes[camp].includes('poupi') && p.tirs[camp] % glace === 0;
  // En duel, il reste à l'abri toute la manche : sinon seul celui qui joue en second en profiterait.
  if (!p.niveau.duel) c.abri = false;
  p.obus.push(o);
  p.pleut = false;
  remplir(p, camp, PLUIE.tir);
  p.phase = 'vol';
  p.faits.push({ quoi: 'tir', camp, x: o.x, y: o.y, angle: v.angle });
  return true;
}

/** Un toucher pendant le vol : l'obus guidé file vers le doigt. */
export function guider(p: Partie, x: number, y: number): boolean {
  // Sortis à plusieurs d'une porte, ils obéissent tous ensemble.
  const tous = p.phase === 'vol' ? p.obus.filter((u) => u.guide) : [];
  const loin = (o: Obus): number => longueur(x - o.x, y - o.y);
  if (!tous.some((o) => loin(o) >= 6)) return false;
  for (const o of tous) {
    const l = loin(o);
    // Déjà sous le doigt, il garde son cap ; le toucher compte pour lui aussi.
    if (l >= 6) {
      const v = Math.max(170, longueur(o.vx, o.vy));
      o.vx = ((x - o.x) / l) * v;
      o.vy = ((y - o.y) / l) * v;
    }
    o.guide = o.encore;
    o.encore = false;
  }
  return true;
}

const decide = (p: Partie): boolean => p.gagnant !== null || p.egalite;
/**
 * En duel, celui qui a commencé ne gagne pas tout de suite : l'autre finit la manche, pour avoir eu
 * autant de tours que lui. S'il fait sonner aussi, c'est une égalité.
 */
function sonner(p: Partie, b: Bloc): void {
  const encore = p.niveau.duel === true && !p.riposte && b.camp === 1 && p.tour === 0;
  if (encore) p.riposte = true;
  else if (p.riposte) p.egalite = true;
  else p.gagnant = autre(b.camp);
  p.faits.push({ quoi: 'cloche', camp: b.camp, x: b.x + BLOC / 2, y: b.y + BLOC / 2, encore });
}
function casser(p: Partie, b: Bloc, force: number): void {
  b.pv -= force;
  if (b.pv > 0) {
    p.faits.push({ quoi: 'fele', bloc: b });
    return;
  }
  p.blocs = p.blocs.filter((x) => x !== b);
  if (b.camp !== p.tour) remplir(p, p.tour, PLUIE.casse);
  p.faits.push({ quoi: 'casse', bloc: b });
  if (b.matiere === 'cloche' && !decide(p)) sonner(p, b);
}
function bloquer(p: Partie, c: Canon, gele: boolean): void {
  if (c.bloque || c.bientot || c.abri || decide(p)) return;
  // En duel, il passera la prochaine manche : sinon qui commence coincerait l'autre un tour plus tôt.
  if (p.niveau.duel) c.bientot = true;
  else c.bloque = 1;
  c.gele = gele;
  p.faits.push({ quoi: gele ? 'gele' : 'bloque', camp: c.camp, x: c.x, y: c.y });
}

/** Les tours joués par ce camp après le temps normal d'un duel. */
const toursEnTrop = (p: Partie, camp: Camp): number =>
  p.niveau.duel ? Math.max(0, p.tours[camp] - DUEL_LONG.tours) : 0;

/** `petit` : la citrouille entraînée éclate un peu à chaque rebond. */
function exploser(p: Partie, o: Obus, petit = false): void {
  const { puissance, obus, heros } = p.atouts[o.camp];
  const sorte = o.sorte === 'pois' ? 'grappe' : o.sorte;
  const niveau = sorte === 'carotte' ? 0 : (obus[sorte] ?? 0);
  const effet = (s: typeof sorte): boolean =>
    sorte === s && s !== 'carotte' && aSonEffet(p, o.camp, s);
  const large = Math.min(puissance, PUISSANCE_LARGE);
  const r =
    (petit ? 7 : OBUS[o.sorte].souffle) *
      (o.multiple ? PART_PORTE[o.multiple] : 1) *
      (1 + (large * PUISSANCE) / 11) *
      (1 + niveau * 0.04) +
    (o.feu ? feuDe(heros.mimou ?? 0) : 0);
  // La betterave entraînée cogne deux fois plus fort.
  const degats =
    (1 + (puissance - large) * 0.15 + niveau * 0.08) *
    (effet('boulet') ? 2 : 1) *
    (1 + toursEnTrop(p, o.camp) * DUEL_LONG.plus) *
    (petit ? 0.5 : 1) *
    (sorte === 'carotte' ? PLUIE.degats : 1);
  p.faits.push({ quoi: 'boum', x: o.x, y: o.y, r, feu: o.feu, glace: o.glace });
  p.relief.creuser(o.x, o.y, r * MONDES[p.niveau.monde].creuse);
  const loin = (b: Bloc): number =>
    longueur(Math.max(b.x - o.x, 0, o.x - b.x - BLOC), Math.max(b.y - o.y, 0, o.y - b.y - BLOC));
  const touches = p.blocs.map((b) => ({ b, d: loin(b) })).filter(({ d }) => d <= r);
  const pres = Math.min(...touches.map(({ d }) => d));
  for (const { b, d } of touches) {
    // De si près, sur la falaise, un tir trop court casserait son propre château.
    if (b.camp === o.camp && enFalaise(p.niveau)) continue;
    // La cloche ne craint rien tant qu'un mur prend le coup pour elle ; la pluie la découvre seulement.
    if (b.matiere === 'cloche' && (d > pres || sorte === 'carotte')) continue;
    casser(p, b, degats);
  }
  const coince = r + (effet('mortier') ? 30 : 5);
  const gele = 90 + (heros.poupi ?? 0) * 8;
  for (const c of tousLesCanons(p))
    if (c.camp !== o.camp) {
      const milieu = audessus(p.niveau, c.camp, c, 8);
      const d = longueur(milieu.x - o.x, milieu.y - o.y);
      if (d < coince) bloquer(p, c, false);
      else if (o.glace && d < gele) bloquer(p, c, true);
    }
  p.champignons = p.champignons.filter((c) => longueur(c.x - o.x, c.y + 12 - o.y) > r);
}

/** Les blocs et les canons posés sur rien descendent. Vrai tant que quelque chose bouge. */
function tomber(p: Partie, dt: number): boolean {
  let bouge = false;
  // Sur la falaise, tout glisse vers la roche : `pente` dit de quel côté est « le bas ».
  const couche = enFalaise(p.niveau);
  const cale = (b: { x: number; y: number; camp: Camp }): number =>
    !couche ? b.y : b.camp === 0 ? b.x : -b.x - BLOC;
  const rangs = [...p.blocs].sort((a, b) => cale(b) - cale(a));
  const appui = new Map<string, number>();
  const cle = (camp: Camp, voie: number): string => `${camp}:${Math.round(voie)}`;
  const descendre = (
    c: { x: number; y: number; vy: number; depuis: number | null; camp: Camp },
    haut: number,
    long: number,
    sol: number,
  ): number | null => {
    const bas = haut + long;
    if (bas >= sol - 0.01 && c.depuis === null) return null;
    if (c.depuis === null) c.depuis = haut;
    c.vy += GRAVITE * 2.6 * dt;
    const pas = Math.min(c.vy * dt, sol - bas);
    if (couche) c.x += c.camp === 0 ? pas : -pas;
    else c.y += pas;
    bouge = true;
    if (bas + pas < sol - 0.01) return null;
    const chute = haut + pas - c.depuis;
    c.vy = 0;
    c.depuis = null;
    return chute;
  };
  const fond = (camp: Camp, x: number, y: number): number =>
    couche
      ? (camp === 0 ? 1 : -1) * murDe(p.niveau, camp)
      : surRoues(p.niveau)
        ? SOL - ROUES.haut
        : p.relief.sommet(x, BLOC, y);
  for (const b of rangs) {
    const k = cle(b.camp, couche ? b.y : b.x);
    const sol = appui.get(k) ?? fond(b.camp, b.x, b.y + BLOC - 1);
    const chute = descendre(b, cale(b), BLOC, sol);
    if (chute !== null && chute > 2) p.faits.push({ quoi: 'chute', bloc: b });
    if (chute !== null && chute > CHUTE && b.matiere !== 'cloche') casser(p, b, 1);
    appui.set(k, cale(b));
  }
  for (const c of tousLesCanons(p)) {
    const voie = (couche ? c.y : c.x) - BLOC / 2;
    const sol = appui.get(cle(c.camp, voie)) ?? fond(c.camp, voie, c.y - 1);
    const chute = descendre(c, !couche ? c.y : c.camp === 0 ? c.x : -c.x, 0, sol);
    if (chute !== null && chute > CHUTE) bloquer(p, c, false);
  }
  for (const e of [...p.eboulis]) {
    bouge = true;
    e.vy = Math.min(260, e.vy + GRAVITE * MONDES[p.niveau.monde].gravite * 2 * dt);
    const pas = Math.max(1, Math.round(e.vy * dt));
    let fini = false;
    for (let i = 0; i < pas && !fini; i++) {
      const dessous = p.blocs.filter(
        (b) => b.x < e.x + e.l && b.x + BLOC > e.x && b.y < e.y + e.h && b.y + BLOC > e.y,
      );
      const canon = tousLesCanons(p).find(
        (c) => c.x > e.x - 4 && c.x < e.x + e.l + 4 && c.y > e.y && c.y - 10 < e.y + e.h,
      );
      if (dessous.length || canon) {
        for (const b of dessous)
          if (b.matiere !== 'cloche' || dessous.length === 1) casser(p, b, 2);
        if (canon) bloquer(p, canon, false);
        fini = true;
      } else if (p.relief.touche(e)) {
        p.relief.reposer(e);
        fini = true;
      } else {
        e.y++;
        if (e.y > HAUTEUR) fini = true;
      }
    }
    if (fini) {
      p.eboulis = p.eboulis.filter((x) => x !== e);
      p.faits.push({ quoi: 'eboule-fini', x: e.x + e.l / 2, y: e.y + e.h });
    }
  }
  for (const c of p.champignons) {
    const sol = p.relief.sommet(c.x - 4, 8, c.y + 20) - 24;
    if (sol > c.y + 0.5) c.y = Math.min(sol, c.y + 120 * dt);
  }
  return bouge;
}

/** Remet un bloc fêlé d'aplomb, d'autant plus qu'il est solide, ou en repose un. */
function reparer(p: Partie, camp: Camp): void {
  const miens = p.blocs.filter((b) => b.camp === camp);
  const plein = (b: Bloc): number => b.max ?? PV[b.matiere];
  const fele = miens.find((b) => b.pv < plein(b));
  if (fele) fele.pv = Math.min(plein(fele), fele.pv + Math.max(1, plein(fele) * REPARE_PART));
  else if (miens.length < p.depart[camp]) {
    const n = p.niveau;
    const couche = enFalaise(n);
    const { colonnes } = n.bases[camp];
    const canons = canonsDe(p, camp).map((c) => Math.round((couche ? c.y : c.x) - BLOC / 2));
    // La colonne la plus basse, du côté de l'autre base d'abord ; jamais sous un canon.
    const voies = Array.from({ length: colonnes }, (_, i) => {
      const k = colonnes - 1 - i;
      return couche ? caseDe(n, camp, k, 0).y : colonne(camp, k) + sens(camp) * p.roule[camp];
    }).filter((v) => !canons.includes(v));
    // Comme pour la chute : plus c'est grand, plus c'est bas.
    const cale = (b: Bloc): number => (!couche ? b.y : camp === 0 ? b.x : -b.x - BLOC);
    const haut = (v: number): number =>
      Math.min(
        couche
          ? sens(camp) * murDe(n, camp)
          : surRoues(n)
            ? SOL - ROUES.haut
            : p.relief.sommet(v, BLOC, 60),
        ...miens.filter((b) => Math.round(couche ? b.y : b.x) === v).map(cale),
      );
    const v = voies.reduce((m, w) => (haut(w) > haut(m) ? w : m));
    const bout = haut(v) - BLOC;
    const [x, y] = !couche ? [v, bout] : [camp === 0 ? bout : -bout - BLOC, v];
    p.blocs.push({
      id: p.prochainId++,
      camp,
      matiere: 'bois',
      x,
      y,
      vy: 0,
      depuis: null,
      pv: PV.bois,
    });
    p.faits.push({ quoi: 'repare', camp, x: x + BLOC / 2, y: y + BLOC / 2 });
    return;
  } else return;
  p.faits.push({ quoi: 'repare', camp, x: fele.x + BLOC / 2, y: fele.y + BLOC / 2 });
}

/** Le chariot de ce camp roule jusque-là (0 : sa place de départ), avant de tirer. Rend où il s'arrête. */
export function rouler(p: Partie, camp: Camp, vers: number): number {
  if (!surRoues(p.niveau) || p.phase !== 'vise' || p.tour !== camp) return p.roule[camp];
  const [min, max] = courseDe(p.niveau, camp);
  const ici = Math.round(Math.max(min, Math.min(max, vers)));
  const pas = (ici - p.roule[camp]) * sens(camp);
  if (!pas) return ici;
  p.roule[camp] = ici;
  for (const b of p.blocs) if (b.camp === camp) b.x += pas;
  for (const c of canonsDe(p, camp)) c.x += pas;
  return ici;
}

/** Parmi ces canons, ceux qui tireront. Coincé ou gelé, un canon passe ce tour, et sera prêt au suivant. */
function reveiller(p: Partie, camp: Camp, lesquels?: readonly number[]): number[] {
  return canonsDe(p, camp).flatMap((c, i) => {
    if (lesquels && !lesquels.includes(i)) return [];
    if (!c.bloque) return [i];
    c.bloque = 0;
    c.gele = false;
    c.abri = true;
    return [];
  });
}

/** La part des blocs de ce camp encore debout. */
const debout = (p: Partie, camp: Camp): number =>
  p.blocs.filter((b) => b.camp === camp).length / p.depart[camp];

/** Le duel s'arrête sur cette manche : riposte manquée, ou bien trop de tirs. */
function departager(p: Partie): void {
  const [a, b] = p.riposte ? [1, 0] : [debout(p, 0), debout(p, 1)];
  if (a === b) p.egalite = true;
  else p.gagnant = a > b ? 0 : 1;
  p.phase = 'fini';
  p.faits.push({ quoi: 'fin' });
}

/** Ce que l'équipe et Chocolat réparent quand un tour commence. */
function soigner(p: Partie, camp: Camp): void {
  const { heros, reparation } = p.atouts[camp];
  const tours = p.tours[camp];
  if (tours === 0 || toursEnTrop(p, camp) > 0) return;
  const soin = reparationDe(heros.chocolat ?? 0);
  const chocolat = p.equipes[camp].includes('chocolat') && tours % soin.tous === 0;
  for (let i = reparation + (chocolat ? soin.blocs : 0); i > 0; i--) reparer(p, camp);
}

/** Donne la main à ce camp, avec ses canons prêts. false : ils sont tous coincés, il passe. */
function donnerLaMain(p: Partie, camp: Camp): boolean {
  const prets = canonsDe(p, camp).flatMap((c, i) => (c.bloque ? [] : [i]));
  if (!prets.length) return false;
  p.tour = camp;
  p.actif = prets.shift()!;
  p.file = prets;
  soufflerVent(p);
  p.phase = 'vise';
  p.faits.push({ quoi: 'tour', camp });
  return true;
}
/** Une manche, c'est un tour chacun. Tout ce qui change entre deux tours change pour les deux à la fois. */
function nouvelleManche(p: Partie): void {
  for (const c of tousLesCanons(p)) {
    c.abri = c.bloque > 0;
    if (c.bloque) Object.assign(c, { bloque: 0, gele: false });
    if (c.bientot) Object.assign(c, { bloque: 1, bientot: false });
  }
  soigner(p, 0);
  soigner(p, 1);
  p.tour = 0;
  soufflerVent(p);
}
function passerEnDuel(p: Partie): void {
  if (decide(p)) {
    p.phase = 'fini';
    return;
  }
  const suivant = p.riposte && p.tour === 0 ? undefined : p.file.shift();
  if (suivant !== undefined) {
    p.actif = suivant;
    p.phase = 'vise';
    p.faits.push({ quoi: 'canon', camp: p.tour });
    return;
  }
  p.tours[p.tour]++;
  if (p.tour === 0) {
    // Son canon passe cette manche ? Pas de riposte à annoncer.
    if (p.riposte && canonsDe(p, 1).some((c) => !c.bloque))
      p.faits.push({ quoi: 'riposte', camp: 1 });
    if (donnerLaMain(p, 1)) return;
    p.tours[1]++;
  }
  // La manche est finie : chacun a eu autant de tours.
  if (p.riposte || p.tirs[0] + p.tirs[1] >= TIRS_DUEL_MAX) {
    departager(p);
    return;
  }
  for (;;) {
    nouvelleManche(p);
    for (const camp of [0, 1] as const) {
      if (donnerLaMain(p, camp)) return;
      p.tours[camp]++;
    }
  }
}

function passerLaMain(p: Partie): void {
  if (p.niveau.duel) {
    passerEnDuel(p);
    return;
  }
  if (p.gagnant !== null) {
    p.phase = 'fini';
    return;
  }
  // Un autre canon du même camp n'a pas encore tiré.
  p.file = reveiller(p, p.tour, p.file);
  const suivant = p.file.shift();
  if (suivant !== undefined) {
    p.actif = suivant;
    p.phase = 'vise';
    p.faits.push({ quoi: 'canon', camp: p.tour });
    return;
  }
  p.tours[p.tour]++;
  p.tour = autre(p.tour);
  const prets = reveiller(p, p.tour);
  // Tout est coincé ou gelé : il passe ce tour.
  if (!prets.length) p.tour = autre(p.tour);
  const tous = canonsDe(p, p.tour).map((_, i) => i);
  const libres = tous.filter((i) => !canonsDe(p, p.tour)[i]!.bloque);
  p.file = prets.length ? prets : libres.length ? libres : tous;
  p.actif = p.file.shift() ?? 0;
  soigner(p, p.tour);
  soufflerVent(p);
  p.phase = 'vise';
  p.faits.push({ quoi: 'tour', camp: p.tour });
}

/** Un soixantième de seconde. */
export function avancer(p: Partie, dt = PAS): void {
  if (p.phase === 'vise' || p.phase === 'fini') return;
  if (p.phase === 'vol') {
    for (const o of [...p.obus]) {
      if (o.attend > 0) {
        o.attend -= dt;
        continue;
      }
      const c = voler(p, o, dt);
      if (!c) continue;
      const fait = { x: o.x, y: o.y };
      const oter = (): void => void (p.obus = p.obus.filter((x) => x !== o));
      if (c.quoi === 'perce') {
        p.relief.creuser(o.x, o.y, 6.5);
        p.faits.push({ quoi: 'perce', ...fait });
      } else if (c.quoi === 'porte') {
        const { multiple } = c.porte;
        c.porte.servie[o.camp] = true;
        // Sur la glace, dix obus qui rebondissent reviendraient chez nous.
        if (o.sorte !== 'rebond') o.rebonds = 0;
        p.faits.push({ quoi: 'porte', camp: o.camp, porte: c.porte, ...fait });
        remplir(p, o.camp, PLUIE.porte);
        // Lui d'abord, puis les autres derrière, chacun un peu à côté.
        for (let i = 1; i < multiple; i++) {
          const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
          p.obus.push({
            ...o,
            vx: o.vx * (1 + (k * 0.16) / multiple),
            vy: o.vy + (k * 26) / multiple,
            rang: i,
            attend: i * FILE_PORTE,
          });
        }
      } else if (c.quoi === 'bouclier') {
        p.boucliers[c.camp]--;
        p.faits.push({ quoi: 'bouclier', camp: c.camp, ...fait });
        if (o.sorte === 'carotte') {
          // La pluie use le bouclier, puis passe.
          oter();
          continue;
        }
        // Il arrête tout le tir, même en morceaux.
        p.obus = [];
        break;
      } else if (c.quoi === 'rebond' || c.quoi === 'champignon') {
        p.faits.push({ quoi: 'rebond', ...fait });
        if (c.quoi === 'rebond' && o.sorte === 'rebond' && aSonEffet(p, o.camp, 'rebond'))
          exploser(p, o, true);
      } else if (c.quoi === 'ouvre') {
        oter();
        p.faits.push({ quoi: 'ouvre', ...fait });
        const pois = o.multiple
          ? POIS_PORTE[o.multiple]
          : POIS + (aSonEffet(p, o.camp, 'grappe') ? 2 : 0);
        for (let i = 0; i < pois; i++) {
          const k = i - (pois - 1) / 2;
          p.obus.push({ ...o, sorte: 'pois', vx: o.vx + k * 13, vy: o.vy + Math.abs(k) * 5 });
        }
      } else {
        oter();
        if (c.quoi === 'eau') p.faits.push({ quoi: 'plouf', ...fait });
        else if (c.quoi === 'dehors') p.faits.push({ quoi: 'perdu', ...fait });
        else exploser(p, o);
      }
    }
    // Les murs n'attendent pas la fin du vol pour descendre.
    tomber(p, dt);
    if (p.obus.length === 0) {
      p.eboulis.push(...p.relief.detacher());
      for (const e of p.eboulis) p.faits.push({ quoi: 'eboule', x: e.x + e.l / 2, y: e.y });
      p.phase = 'chute';
      p.calme = 0;
    }
    return;
  }
  p.calme = tomber(p, dt) ? 0 : p.calme + dt;
  if (p.calme > 0.5) passerLaMain(p);
}

/** De une à trois étoiles, selon ce qui tient encore debout. */
export function etoilesDe(p: Partie): number {
  if (p.gagnant !== 0) return 0;
  const reste = debout(p, 0);
  return reste >= 0.75 ? 3 : reste >= 0.45 ? 2 : 1;
}
export const dansLeChamp = (x: number): boolean => x >= 0 && x <= LARGEUR;
