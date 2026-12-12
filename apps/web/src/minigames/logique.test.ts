import { describe, expect, it } from 'vitest';
import { MINI_DEFIS } from '@foliii/content';
import {
  appuyerBiberon,
  avancerBiberon,
  avancerTri,
  biberonReussi,
  choisirMiniDefi,
  cibleDe,
  DEBUT_MINI_DEFI,
  derouler,
  graineDeLEssai,
  type DerouleMiniDefi,
  demarrerBiberon,
  demarrerTri,
  DT_MAX,
  gesteTapis,
  jugerBiberon,
  jugerTri,
  legumeCourant,
  niveauApres,
  plafonnerDt,
  relacherBiberon,
  sequenceLegumes,
  tempsDescente,
  tirerTrait,
  trierAvecVerrou,
  trierLegume,
  VERROU_APPUI_MS,
  SEUIL_GLISSE,
  vitesseLait,
  type Cible,
  type EtatBiberon,
  type EtatTri,
} from './logique';

const B = MINI_DEFIS.biberon;
const T = MINI_DEFIS.tri;
const IMAGE = 1 / 60;
const GRAINES = Array.from({ length: 50 }, (_, i) => i * 7919 + 3);

/** Secondes d'appui pour aller de 0 au niveau `n` (inverse exact de niveauApres). */
function tempsPour(n: number) {
  const a = B.vitesseDebut;
  const b = B.vitesseFin - B.vitesseDebut;
  return Math.log((n + a / b) / (a / b)) / b;
}

describe('réglages du contenu', () => {
  it('chaque défi dure moins de 15 secondes et se gagne à temps', () => {
    expect(B.dureeSecondes).toBeLessThan(15);
    expect(T.dureeSecondes).toBeLessThan(15 + 0.001);
    // Le trait le plus haut s'atteint bien avant la fin du temps.
    expect(tempsPour(B.traitMax)).toBeLessThan(B.dureeSecondes / 2);
    // Un enfant qui ne touche à rien voit passer tous les légumes avant la fin du temps.
    const total = Array.from({ length: T.legumes }, (_, i) => tempsDescente(i));
    expect(total.reduce((s, x) => s + x, 0)).toBeLessThanOrEqual(T.dureeSecondes + 1e-9);
  });
});

describe('temps et hasard', () => {
  it('plafonne le pas de temps (onglet en pause) et ignore les pas absurdes', () => {
    expect(plafonnerDt(5)).toBe(DT_MAX);
    expect(plafonnerDt(-1)).toBe(0);
    expect(plafonnerDt(Number.NaN)).toBe(0);
    expect(plafonnerDt(0.016)).toBeCloseTo(0.016);
  });

  it('choisit le défi selon la graine, de façon reproductible, et propose les deux', () => {
    expect(choisirMiniDefi(42)).toBe(choisirMiniDefi(42));
    const vus = new Set(Array.from({ length: 40 }, (_, i) => choisirMiniDefi(i)));
    expect(vus).toEqual(new Set(['biberon', 'tri']));
  });
});

describe('biberon : règles', () => {
  it('le trait est toujours entre traitMin et traitMax, le même pour une graine, et varie', () => {
    for (const g of GRAINES) {
      const t = tirerTrait(g);
      expect(t).toBeGreaterThanOrEqual(B.traitMin);
      expect(t).toBeLessThanOrEqual(B.traitMax);
      expect(demarrerBiberon(g).trait).toBe(t);
    }
    expect(new Set(GRAINES.map((g) => tirerTrait(g).toFixed(3))).size).toBeGreaterThan(10);
  });

  it('le lait accélère en montant', () => {
    expect(vitesseLait(0)).toBeCloseTo(B.vitesseDebut);
    expect(vitesseLait(1)).toBeCloseTo(B.vitesseFin);
    expect(vitesseLait(0.5)).toBeCloseTo((B.vitesseDebut + B.vitesseFin) / 2);
    expect(niveauApres(0, 0)).toBe(0);
    expect(niveauApres(0, -3)).toBe(0);
    // La deuxième seconde remplit plus que la première.
    const une = niveauApres(0, 1);
    expect(niveauApres(une, 1) - une).toBeGreaterThan(une);
  });

  it('le remplissage ne dépend pas du découpage en images', () => {
    let petit = 0;
    for (let i = 0; i < 120; i++) petit = niveauApres(petit, 1 / 60);
    expect(petit).toBeCloseTo(niveauApres(0, 2), 10);
  });

  it('juge pile au trait, à côté, ou débordé', () => {
    const t = 0.6;
    expect(jugerBiberon(t, t)).toBe('pile');
    expect(jugerBiberon(t + B.tolerance * 0.9, t)).toBe('pile');
    expect(jugerBiberon(t - B.tolerance * 0.9, t)).toBe('pile');
    expect(jugerBiberon(t - B.tolerance * 1.5, t)).toBe('pasAssez');
    expect(jugerBiberon(t + B.tolerance * 1.5, t)).toBe('tropPlein');
    expect(jugerBiberon(1, t)).toBe('deborde');
  });

  it('ne compte pas un relâché sans remplissage, et finit à la fin du temps', () => {
    let e = relacherBiberon(appuyerBiberon(demarrerBiberon(1)));
    expect(e.verdict).toBeNull();
    for (let t = 0; t < B.dureeSecondes + 1; t += IMAGE) e = avancerBiberon(e, IMAGE);
    expect(e.verdict).toBe('pasAssez');
    expect(biberonReussi(e)).toBe(false);
  });
});

/** Robot du biberon : il garde le doigt appuyé jusqu'au niveau choisi, puis lâche (60 images/s). */
function robotBiberon(graine: number, viser: (trait: number) => number): EtatBiberon {
  let e = appuyerBiberon(demarrerBiberon(graine));
  const cible = viser(e.trait);
  for (let i = 0; i < 60 * 20 && !e.verdict; i++) {
    e = avancerBiberon(e, IMAGE);
    if (e.niveau >= cible) e = relacherBiberon(e);
  }
  return e;
}

describe('biberon : robots', () => {
  it('un robot qui lâche au trait réussit, quel que soit le trait tiré', () => {
    for (const g of GRAINES) {
      const e = robotBiberon(g, (t) => t);
      expect(e.verdict).toBe('pile');
      expect(biberonReussi(e)).toBe(true);
      expect(e.temps).toBeLessThan(B.dureeSecondes);
    }
  });

  it('un robot qui ne lâche jamais fait déborder : raté gentil', () => {
    const e = robotBiberon(4, () => Infinity);
    expect(e.verdict).toBe('deborde');
    expect(biberonReussi(e)).toBe(false);
  });

  it('un robot qui vise toujours le trait de la démo rate souvent : il faut regarder le trait', () => {
    const rates = GRAINES.filter((g) => !biberonReussi(robotBiberon(g, () => B.trait)));
    expect(rates.length).toBeGreaterThan(GRAINES.length / 3);
  });

  it('un robot qui lâche trop tard rate aussi', () => {
    const e = robotBiberon(9, (t) => t + B.tolerance * 2);
    expect(e.verdict).toBe('tropPlein');
  });
});

describe('tri : règles', () => {
  it('même graine = même partie ; graines différentes = parties différentes', () => {
    expect(sequenceLegumes(7)).toEqual(sequenceLegumes(7));
    expect(demarrerTri(7)).toEqual(demarrerTri(7));
    const variantes = new Set(GRAINES.map((g) => sequenceLegumes(g).join()));
    expect(variantes.size).toBeGreaterThan(GRAINES.length / 2);
  });

  it('entre 2 et 3 pourris, jamais au début, le reste moitié carottes, moitié salades', () => {
    const nombres = new Set<number>();
    for (const g of GRAINES) {
      const s = sequenceLegumes(g);
      expect(s).toHaveLength(T.legumes);
      const pourris = s.filter((l) => l === 'pourri').length;
      nombres.add(pourris);
      expect(pourris).toBeGreaterThanOrEqual(T.pourris.min);
      expect(pourris).toBeLessThanOrEqual(T.pourris.max);
      expect(s.slice(0, T.pourrisPasAvant)).not.toContain('pourri');
      const bons = T.legumes - pourris;
      expect(s.filter((l) => l === 'carotte')).toHaveLength(Math.ceil(bons / 2));
      expect(s.filter((l) => l === 'salade')).toHaveLength(Math.floor(bons / 2));
    }
    expect(nombres).toEqual(new Set([T.pourris.min, T.pourris.max]));
  });

  it('carottes à gauche, salades à droite, pourris à la poubelle', () => {
    expect(cibleDe('carotte')).toBe('gauche');
    expect(cibleDe('salade')).toBe('droite');
    expect(cibleDe('pourri')).toBe('centre');
  });

  it('le tapis accélère', () => {
    expect(tempsDescente(0)).toBeCloseTo(T.tempsDescenteDebut);
    expect(tempsDescente(T.legumes - 1)).toBeCloseTo(T.tempsDescenteFin);
    expect(tempsDescente(5)).toBeLessThan(tempsDescente(4));
  });

  it('aucune erreur permise : une seule et le tri n’est plus parfait', () => {
    expect(jugerTri(0)).toBe(true);
    expect(jugerTri(1)).toBe(false);
  });

  it('un légume arrivé en bas sans être trié compte comme une erreur', () => {
    let e = demarrerTri(3);
    for (let t = 0; t < T.tempsDescenteDebut - 0.05; t += IMAGE) e = avancerTri(e, IMAGE);
    expect(e.index).toBe(0);
    expect(e.position).toBeGreaterThan(0.9);
    for (let t = 0; t < 0.1; t += IMAGE) e = avancerTri(e, IMAGE);
    expect(e.index).toBe(1);
    expect(e.erreurs).toBe(1);
    expect(e.dernier).toEqual({ cible: null, bon: false, position: 1 });
    expect(e.position).toBeLessThan(0.2);
  });

  it('un légume pourri mis dans un bac est une erreur', () => {
    const g = GRAINES.find((x) => sequenceLegumes(x)[T.pourrisPasAvant] === 'pourri')!;
    let e = demarrerTri(g);
    for (let i = 0; i < T.pourrisPasAvant; i++) e = trierLegume(e, cibleDe(legumeCourant(e)!));
    expect(e.erreurs).toBe(0);
    expect(legumeCourant(e)).toBe('pourri');
    const dansLeBac = trierLegume(e, 'gauche');
    expect(dansLeBac.erreurs).toBe(1);
    expect(dansLeBac.dernier).toMatchObject({ cible: 'gauche', bon: false });
    expect(trierLegume(e, 'droite').erreurs).toBe(1);
    expect(trierLegume(e, 'centre').erreurs).toBe(0);
    // Et une carotte à la poubelle aussi.
    expect(trierLegume(demarrerTri(g), 'centre').erreurs).toBe(1);
  });

  it('sans rien toucher, tous les légumes tombent : la partie finit, ratée', () => {
    let e = demarrerTri(3);
    for (let t = 0; t < T.dureeSecondes + 1 && !e.fini; t += IMAGE) e = avancerTri(e, IMAGE);
    expect(e.fini).toBe(true);
    expect(e.erreurs).toBe(T.legumes);
    expect(e.reussi).toBe(false);
    expect(e.temps).toBeLessThanOrEqual(T.dureeSecondes + IMAGE);
    expect(trierLegume(e, 'gauche')).toBe(e);
  });

  it('un gros pas de temps (onglet en pause) ne fait tomber qu’un légume au plus', () => {
    const e = avancerTri(demarrerTri(3), 60);
    expect(e.index).toBe(0);
    expect(e.position).toBeCloseTo(DT_MAX / T.tempsDescenteDebut);
  });
});

/**
 * Robot du tri : il attend que le légume ait descendu `attente` du tapis (0 à 1), puis le met
 * dans la cible que `choisir` donne.
 */
function robotTri(graine: number, choisir: (e: EtatTri) => Cible, attente = 0.5) {
  let e = demarrerTri(graine);
  while (!e.fini) {
    e = avancerTri(e, IMAGE);
    if (!e.fini && e.position >= attente) e = trierLegume(e, choisir(e));
  }
  return e;
}

const parfait = (e: EtatTri) => cibleDe(legumeCourant(e)!);

describe('tri : robots', () => {
  it('un robot qui trie bien réussit, avant la fin du temps', () => {
    for (const graine of GRAINES) {
      const e = robotTri(graine, parfait);
      expect(e.reussi).toBe(true);
      expect(e.erreurs).toBe(0);
      expect(e.temps).toBeLessThan(T.dureeSecondes);
    }
  });

  it('un robot qui se trompe une seule fois rate : raté gentil', () => {
    for (const graine of GRAINES.slice(0, 10)) {
      let fautes = 0;
      const e = robotTri(graine, (x) => {
        const bon = parfait(x);
        if (x.index === 5 && fautes++ === 0) return bon === 'gauche' ? 'droite' : 'gauche';
        return bon;
      });
      expect(e.fini).toBe(true);
      expect(e.erreurs).toBe(1);
      expect(e.reussi).toBe(false);
    }
  });

  it('un robot qui ne connaît pas la poubelle rate (pourris dans un bac)', () => {
    const e = robotTri(5, (x) => (legumeCourant(x) === 'carotte' ? 'gauche' : 'droite'));
    expect(e.erreurs).toBe(sequenceLegumes(5).filter((l) => l === 'pourri').length);
    expect(e.reussi).toBe(false);
  });

  it('un robot trop lent laisse tomber des légumes et rate', () => {
    const e = robotTri(5, parfait, 1.01);
    expect(e.fini).toBe(true);
    expect(e.erreurs).toBe(T.legumes);
    expect(e.reussi).toBe(false);
  });
});

describe('tri : entrées (pièges du toucher)', () => {
  it('un toucher court sur le tapis (même au centre, sur le légume) ne trie rien', () => {
    for (const [dx, dy] of [
      [0, 0],
      [5, 3],
      [-10, 12],
      [SEUIL_GLISSE - 1, 0],
      [0, SEUIL_GLISSE - 1],
      [0, -80], // vers le haut : pas un geste de tri
    ] as const)
      expect(gesteTapis(dx, dy)).toBeNull();
  });

  it('un vrai glissé trie : gauche, droite, ou vers le bas pour la poubelle', () => {
    expect(gesteTapis(-60, 5)).toBe('gauche');
    expect(gesteTapis(60, -5)).toBe('droite');
    expect(gesteTapis(10, 70)).toBe('centre');
  });

  it('un double appui plus rapide que le verrou ne trie qu’un seul légume', () => {
    const depart = { etat: demarrerTri(1), dernierAppui: null };
    const cible = cibleDe(legumeCourant(depart.etat)!);
    const un = trierAvecVerrou(depart, cible, 1000);
    const deux = trierAvecVerrou(un, cible, 1000 + VERROU_APPUI_MS - 1);
    expect(un.etat.index).toBe(1);
    expect(deux).toBe(un);
    expect(deux.etat.erreurs).toBe(0);
  });

  it('un enfant rapide (appuis espacés du verrou) n’est jamais freiné', () => {
    let v: { etat: EtatTri; dernierAppui: number | null } = {
      etat: demarrerTri(1),
      dernierAppui: null,
    };
    let t = 0;
    while (!v.etat.fini) {
      v = trierAvecVerrou(v, cibleDe(legumeCourant(v.etat)!), t);
      t += VERROU_APPUI_MS;
    }
    expect(v.etat.index).toBe(T.legumes);
    expect(v.etat.reussi).toBe(true);
  });

  it('le verrou reste court (sous 150 ms)', () => {
    expect(VERROU_APPUI_MS).toBeGreaterThanOrEqual(100);
    expect(VERROU_APPUI_MS).toBeLessThanOrEqual(150);
  });
});

describe('déroulé : raté = on rejoue jusqu’à réussir (règle de Fabio, 12/12)', () => {
  const jeu = derouler(DEBUT_MINI_DEFI, { type: 'commencer' });

  it('la démo ne passe qu’une fois, au lancement', () => {
    expect(DEBUT_MINI_DEFI).toEqual({ phase: 'demo', essai: 0 });
    expect(jeu).toEqual({ phase: 'jeu', essai: 0 });
  });

  it('raté : on reste sur place, rien ne sort ; « Rejouer » relance le jeu sans démo', () => {
    const rate = derouler(jeu, { type: 'resultat', reussi: false });
    expect(rate).toEqual({ phase: 'rate', essai: 0 });
    const encore = derouler(rate, { type: 'rejouer' });
    expect(encore).toEqual({ phase: 'jeu', essai: 1 });
    const rateEncore = derouler(encore, { type: 'resultat', reussi: false });
    expect(derouler(rateEncore, { type: 'rejouer' })).toEqual({ phase: 'jeu', essai: 2 });
  });

  it('réussi : phase finale, ni « Rejouer » ni second résultat ne la changent', () => {
    const ok = derouler(jeu, { type: 'resultat', reussi: true });
    expect(ok.phase).toBe('reussi');
    expect(derouler(ok, { type: 'rejouer' })).toBe(ok);
    expect(derouler(ok, { type: 'resultat', reussi: false })).toBe(ok);
  });

  it('les actions hors de leur phase sont ignorées', () => {
    expect(derouler(DEBUT_MINI_DEFI, { type: 'rejouer' })).toBe(DEBUT_MINI_DEFI);
    expect(derouler(DEBUT_MINI_DEFI, { type: 'resultat', reussi: true })).toBe(DEBUT_MINI_DEFI);
    expect(derouler(jeu, { type: 'rejouer' })).toBe(jeu);
  });

  it('chaque essai a sa graine : la première est celle reçue, les suivantes sont reproductibles et neuves', () => {
    expect(graineDeLEssai(42, 0)).toBe(42);
    expect(graineDeLEssai(42, 1)).toBe(graineDeLEssai(42, 1));
    const graines = [0, 1, 2, 3, 4].map((n) => graineDeLEssai(42, n));
    expect(new Set(graines).size).toBe(5);
    for (const g of graines) expect(Number.isInteger(g)).toBe(true);
    // Une nouvelle partie se voit : un autre trait au biberon, une autre file au tri.
    expect(tirerTrait(graineDeLEssai(42, 1))).not.toBeCloseTo(tirerTrait(42), 3);
    expect(sequenceLegumes(graineDeLEssai(42, 1))).not.toEqual(sequenceLegumes(42));
  });

  it('un robot rate le tri, rejoue, puis réussit : seule la réussite termine le défi', () => {
    const graine = 77;
    let d: DerouleMiniDefi = jeu;
    const sorties: boolean[] = [];
    const robots = [() => 'centre' as Cible, parfait];
    for (const robot of robots) {
      const e = robotTri(graineDeLEssai(graine, d.essai), robot);
      d = derouler(d, { type: 'resultat', reussi: e.reussi });
      if (d.phase === 'reussi') sorties.push(true);
      if (d.phase === 'rate') d = derouler(d, { type: 'rejouer' });
    }
    expect(d).toEqual({ phase: 'reussi', essai: 1 });
    expect(sorties).toEqual([true]);
  });
});
