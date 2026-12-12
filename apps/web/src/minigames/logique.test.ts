import { describe, expect, it } from 'vitest';
import { MINI_DEFIS } from '@foliii/content';
import {
  appuyerBiberon,
  avancerBiberon,
  avancerTri,
  biberonReussi,
  choisirMiniDefi,
  coteDe,
  demarrerBiberon,
  demarrerTri,
  DT_MAX,
  jugerBiberon,
  jugerTri,
  legumeCourant,
  plafonnerDt,
  relacherBiberon,
  remplissage,
  sequenceLegumes,
  trierLegume,
  type EtatBiberon,
  type EtatTri,
} from './logique';

const B = MINI_DEFIS.biberon;
const T = MINI_DEFIS.tri;
const IMAGE = 1 / 60;

describe('réglages du contenu', () => {
  it('chaque défi dure moins de 15 secondes et se gagne à temps', () => {
    expect(B.dureeSecondes).toBeLessThan(15);
    expect(T.dureeSecondes).toBeLessThan(15 + 0.001);
    // Atteindre le trait doit prendre moins que la durée du défi.
    expect(B.trait / B.vitesseRemplissage).toBeLessThan(B.dureeSecondes);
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
  it('se remplit proportionnellement au temps appuyé', () => {
    expect(remplissage(0)).toBe(0);
    expect(remplissage(1)).toBeCloseTo(B.vitesseRemplissage);
    expect(remplissage(-3)).toBe(0);
  });

  it('juge pile au trait, à côté, ou débordé', () => {
    expect(jugerBiberon(B.trait)).toBe('pile');
    expect(jugerBiberon(B.trait + B.tolerance * 0.9)).toBe('pile');
    expect(jugerBiberon(B.trait - B.tolerance * 0.9)).toBe('pile');
    expect(jugerBiberon(B.trait - B.tolerance * 1.5)).toBe('pasAssez');
    expect(jugerBiberon(B.trait + B.tolerance * 1.5)).toBe('tropPlein');
    expect(jugerBiberon(1)).toBe('deborde');
  });

  it('ne compte pas un relâché sans remplissage, et finit à la fin du temps', () => {
    let e = relacherBiberon(appuyerBiberon(demarrerBiberon()));
    expect(e.verdict).toBeNull();
    for (let t = 0; t < B.dureeSecondes + 1; t += IMAGE) e = avancerBiberon(e, IMAGE);
    expect(e.verdict).toBe('pasAssez');
    expect(biberonReussi(e)).toBe(false);
  });
});

/** Robot du biberon : il garde le doigt appuyé jusqu'à `viser`, puis lâche (60 images/s). */
function robotBiberon(viser: number): EtatBiberon {
  let e = appuyerBiberon(demarrerBiberon());
  for (let i = 0; i < 60 * 20 && !e.verdict; i++) {
    e = avancerBiberon(e, IMAGE);
    if (e.niveau >= viser) e = relacherBiberon(e);
  }
  return e;
}

describe('biberon : robots', () => {
  it('un robot qui lâche au trait réussit', () => {
    const e = robotBiberon(B.trait);
    expect(e.verdict).toBe('pile');
    expect(biberonReussi(e)).toBe(true);
    expect(e.temps).toBeLessThan(B.dureeSecondes);
  });

  it('un robot qui ne lâche jamais fait déborder : raté gentil', () => {
    const e = robotBiberon(Infinity);
    expect(e.verdict).toBe('deborde');
    expect(biberonReussi(e)).toBe(false);
  });

  it('un robot qui lâche trop tôt rate aussi', () => {
    expect(biberonReussi(robotBiberon(B.trait / 2))).toBe(false);
  });
});

describe('tri : règles', () => {
  it('mélange moitié carottes, moitié salades, toujours pareil pour une graine', () => {
    const s = sequenceLegumes(7, T.legumes);
    expect(s).toHaveLength(T.legumes);
    expect(s.filter((l) => l === 'carotte')).toHaveLength(Math.ceil(T.legumes / 2));
    expect(sequenceLegumes(7, T.legumes)).toEqual(s);
    const variantes = new Set(Array.from({ length: 10 }, (_, g) => sequenceLegumes(g, 8).join()));
    expect(variantes.size).toBeGreaterThan(1);
  });

  it('carottes à gauche, salades à droite', () => {
    expect(coteDe('carotte')).toBe('gauche');
    expect(coteDe('salade')).toBe('droite');
  });

  it('accepte quelques erreurs', () => {
    expect(jugerTri(0)).toBe(true);
    expect(jugerTri(T.erreursPermises)).toBe(true);
    expect(jugerTri(T.erreursPermises + 1)).toBe(false);
    // Retour de Fabio : une seule erreur et le tri n'est plus « parfait ».
    expect(jugerTri(1)).toBe(false);
  });

  it('les légumes pas triés à temps comptent comme des erreurs', () => {
    let e = demarrerTri(3);
    for (let t = 0; t < T.dureeSecondes + 1; t += IMAGE) e = avancerTri(e, IMAGE);
    expect(e.fini).toBe(true);
    expect(e.erreurs).toBe(T.legumes);
    expect(e.reussi).toBe(false);
    expect(trierLegume(e, 'gauche')).toBe(e);
  });
});

/** Robot du tri : il réfléchit `delai` secondes, puis trie (bien, ou toujours à gauche). */
function robotTri(graine: number, choisir: (e: EtatTri) => 'gauche' | 'droite', delai = 0.5) {
  let e = demarrerTri(graine);
  let attente = 0;
  while (!e.fini) {
    e = avancerTri(e, IMAGE);
    attente += IMAGE;
    if (attente >= delai && !e.fini) {
      e = trierLegume(e, choisir(e));
      attente = 0;
    }
  }
  return e;
}

describe('tri : robots', () => {
  it('un robot qui trie bien réussit, avant la fin du temps', () => {
    for (const graine of [1, 2, 99]) {
      const e = robotTri(graine, (x) => coteDe(legumeCourant(x)!));
      expect(e.reussi).toBe(true);
      expect(e.erreurs).toBe(0);
      expect(e.temps).toBeLessThan(T.dureeSecondes);
    }
  });

  it('un robot qui met tout à gauche échoue : raté gentil', () => {
    const e = robotTri(5, () => 'gauche');
    expect(e.fini).toBe(true);
    expect(e.erreurs).toBe(T.legumes - Math.ceil(T.legumes / 2));
    expect(e.reussi).toBe(false);
  });

  it('un robot trop lent échoue à la fin du temps', () => {
    const e = robotTri(5, (x) => coteDe(legumeCourant(x)!), T.dureeSecondes / 3);
    expect(e.fini).toBe(true);
    expect(e.reussi).toBe(false);
  });
});
