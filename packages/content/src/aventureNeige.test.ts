import { describe, expect, it } from 'vitest';
import {
  AVENTURE_NEIGE,
  auNiveau,
  COURSE,
  GLISSADE,
  HUMEURS_GIVRE,
  TEXTES_AVENTURE,
} from './index';

function chaines(o: object): string[] {
  return Object.values(o).flatMap((v) =>
    typeof v === 'string' ? [v] : typeof v === 'object' && v ? chaines(v) : [],
  );
}

describe('l’aventure du Mont Givre : réglages', () => {
  it('chaque Givre adopté rend le suivant plus difficile, jamais plus facile', () => {
    const { pistes, approche, moment, niveauMax } = AVENTURE_NEIGE;
    for (let n = 1; n <= niveauMax; n++) {
      expect(auNiveau(approche.portee, n)).toBeGreaterThan(auNiveau(approche.portee, n - 1));
      expect(auNiveau(approche.pause, n)).toBeLessThan(auNiveau(approche.pause, n - 1));
      expect(auNiveau(moment.vitesse, n)).toBeGreaterThan(auNiveau(moment.vitesse, n - 1));
      expect(auNiveau(moment.arc, n)).toBeLessThan(auNiveau(moment.arc, n - 1));
      expect(pistes.embranchements[n]!).toBeGreaterThanOrEqual(pistes.embranchements[n - 1]!);
    }
    expect(auNiveau(moment.arc, 99)).toBe(moment.arc[1]);
  });

  it('assez de fausses pistes à tous les niveaux, et un réglage par caractère', () => {
    const dès0 = AVENTURE_NEIGE.pistes.fausses.filter((f) => f.des === 0);
    expect(dès0.length).toBeGreaterThanOrEqual(AVENTURE_NEIGE.pistes.nombre - 1);
    expect(Object.keys(AVENTURE_NEIGE.humeurs).sort()).toEqual([...HUMEURS_GIVRE].sort());
  });

  it('la glissade : un seul rival, des glaçons ; la course de la ferme n’en a pas', () => {
    expect(GLISSADE.vitessesRivaux).toHaveLength(1);
    expect(GLISSADE.chanceGlacon).toBeGreaterThan(0);
    expect(COURSE.chanceGlacon).toBe(0);
  });
});

describe('l’aventure du Mont Givre : textes', () => {
  const textes = chaines(TEXTES_AVENTURE);

  it('courts (70 caractères au plus, l’aide des gestes à part), sans émoji', () => {
    for (const t of textes) {
      if (t !== TEXTES_AVENTURE.glissade.aideGestes) expect(t.length, t).toBeLessThanOrEqual(70);
      expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it('on n’attrape personne', () => {
    for (const t of textes) expect(t).not.toMatch(/attrap|captur|piège|combat|ennemi/i);
  });

  it('boutons d’un seul mot', () => {
    const { quitter, moment, glissade } = TEXTES_AVENTURE;
    for (const b of [
      quitter,
      moment.offrir,
      moment.champignon,
      glissade.courir,
      glissade.rejouer,
      glissade.sortir,
      glissade.continuer,
    ]) {
      expect(b).not.toMatch(/\s/);
    }
  });
});
