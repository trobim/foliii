import { describe, expect, it } from 'vitest';
import {
  aUnBoss,
  avancer,
  creerMonde,
  estOuvert,
  finir,
  forceArme,
  fusionner,
  herosOuvert,
  mondeDe,
  MONDES,
  JARDIN,
  medaillesGagnees,
  niveauActuel,
  noter,
  nouvellePartie,
  ouvrir,
  RIEN,
  scoreTotal,
  type Monde,
} from './index';

const partie = nouvellePartie('11111111-1111-4111-8111-111111111111', 'chocolat');
const gagne = (options: Partial<Monde> = {}): Monde => ({
  ...creerMonde('chocolat'),
  phase: 'gagne',
  chutes: 2,
  ...options,
});

describe('la progression', () => {
  it('Mimou se gagne au volcan, Poupi dans l’espace, et pour toutes les parties', () => {
    const finies = finir(partie, 'volcan', gagne());
    const neuve = { ...partie, id: '22222222-2222-4222-8222-222222222222' };
    expect(herosOuvert('popcorn', [])).toBe(true);
    expect(herosOuvert('mimou', [neuve, null])).toBe(false);
    expect(herosOuvert('mimou', [neuve, finies])).toBe(true);
    expect(herosOuvert('poupi', [neuve, finies])).toBe(false);
    expect(herosOuvert('poupi', [finir(finies, 'espace', gagne())])).toBe(true);
    // Partie effacée : l'appareil s'en souvient ; et celle qui le joue déjà le garde.
    expect(herosOuvert('mimou', [null], ['mimou'])).toBe(true);
    expect(herosOuvert('mimou', [{ ...neuve, heros: 'mimou' }])).toBe(true);
  });

  it('rejouer le potager garde la partie commencée dans la serre', () => {
    const serre = noter(finir(partie, 'potager', gagne()), 'serre', gagne({ reprise: 4 }));
    expect(noter(serre, 'potager', gagne({ reprise: 1 })).enCours).toEqual(serre.enCours);
    expect(finir(serre, 'potager', gagne()).enCours).toEqual(serre.enCours);
    expect(finir(serre, 'serre', gagne()).enCours).toBeNull();
  });

  it('le volcan fini, même dans une vieille partie, ouvre le monde 2 par le train', () => {
    let p = partie;
    for (const n of MONDES[0]!) {
      expect(estOuvert(p, 'train')).toBe(false);
      p = finir(p, n, gagne());
    }
    expect(niveauActuel(p)).toBe('train');
    expect([mondeDe('volcan'), mondeDe('train')]).toEqual([0, 1]);
    p = finir(p, 'train', gagne());
    expect(niveauActuel(p)).toBe('pirates');
    p = finir(p, 'pirates', gagne());
    expect(niveauActuel(p)).toBe('marais');
    p = finir(p, 'marais', gagne());
    expect(niveauActuel(p)).toBe('usine');
    p = finir(p, 'usine', gagne());
    expect(niveauActuel(p)).toBe('ciel');
    p = finir(p, 'ciel', gagne());
    expect(niveauActuel(p)).toBe('espace');
    // Le monde 3 suit, dans l'ordre ; tout est fini : on reste sur le dernier niveau.
    p = finir(p, 'espace', gagne());
    for (const n of MONDES[2]!) {
      expect(niveauActuel(p)).toBe(n);
      p = finir(p, n, gagne());
    }
    expect(niveauActuel(p)).toBe('palais');
  });

  it('donne une citrouille pour finir, une sans chute, une pour les légumes', () => {
    expect(medaillesGagnees(gagne())).toEqual(['fini']);
    expect(medaillesGagnees(gagne({ chutes: 0, legumes: JARDIN.medaille }))).toHaveLength(3);
    expect(medaillesGagnees(gagne({ phase: 'perdu', chutes: 0 }))).toEqual([]);
  });

  it('garde le meilleur score et les citrouilles d’avant', () => {
    let p = finir(partie, 'potager', gagne({ chutes: 0, score: 900 }));
    p = finir(p, 'potager', gagne({ legumes: JARDIN.medaille, score: 300 }));
    expect(p.niveaux.potager).toEqual({ medailles: ['fini', 'sansChute', 'legumes'], score: 900 });
    expect(scoreTotal(p)).toBe(900);
  });

  it('reprend au dernier point de passage, avec le score et le héros', () => {
    const m = gagne({ phase: 'jeu', reprise: 2, score: 750, legumes: 9, t: 3600 });
    const p = noter(partie, 'potager', m);
    const repris = ouvrir(p, 'potager', 1);
    expect(repris).toMatchObject({ reprise: 2, score: 750, legumes: 9, chutes: 2, t: 3600 });
    expect(repris.joueur.heros).toBe('chocolat');
    avancer(repris, RIEN);
    expect(repris.joueur.x).toBeGreaterThan(m.niveau.reprises[1]!);
    expect(finir(p, 'potager', gagne()).enCours).toBeNull();
  });

  it('n’ouvre que les niveaux qui existent', () => {
    const p = finir(partie, 'potager', gagne());
    expect(estOuvert(partie, 'potager')).toBe(true);
    expect(estOuvert(partie, 'serre')).toBe(false);
    expect(estOuvert(p, 'serre')).toBe(true);
    // Un boss battu : l'arme est meilleure partout, même en rejouant le potager.
    expect(forceArme(p)).toBe(1);
    expect(ouvrir(p, 'potager', 1).joueur.arme).toBe(1);
    expect(niveauActuel(p)).toBe('serre');
  });

  it('un niveau sans boss ne change pas l’arme, et un niveau fini ouvre ceux d’avant', () => {
    const p = finir(partie, 'recif', gagne());
    expect(aUnBoss('recif')).toBe(false);
    expect(forceArme(p)).toBe(0);
    expect(forceArme(finir(p, 'crique', gagne()))).toBe(1);
    expect(estOuvert(p, 'pirates')).toBe(true);
    expect(estOuvert(p, 'algues')).toBe(true);
    expect(estOuvert(p, 'crique')).toBe(false);
  });

  it('fusionner ne perd rien, même quand un côté n’a pas fini le niveau', () => {
    const p = finir(partie, 'potager', gagne({ score: 50 }));
    expect(fusionner(partie, p).niveaux).toEqual(p.niveaux);
    expect(fusionner(p, partie).niveaux).toEqual(p.niveaux);
    const autre = { ...noter(partie, 'potager', gagne()), heros: 'popcorn' as const, joue: 9 };
    expect(fusionner({ ...autre, joue: 2 }, { ...p, joue: 9 })).toEqual({
      ...autre,
      niveaux: p.niveaux,
    });
  });
});
