import { describe, expect, it } from 'vitest';
import {
  avancer,
  bilanMonde,
  bossNouveau,
  bossRestants,
  commence,
  creerMonde,
  estOuvert,
  finir,
  forceArme,
  fusionner,
  garderBoss,
  herosOuvert,
  mondeDe,
  MONDES,
  JARDIN,
  medaillesGagnees,
  niveauActuel,
  niveauApres,
  noteGagnee,
  noteNiveau,
  noter,
  nouvellePartie,
  oublier,
  ORDRE,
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
    // Tout vient dans l'ordre de la carte ; tout est fini : on reste sur le dernier niveau.
    for (const n of MONDES.slice(1).flat()) {
      expect(niveauActuel(p)).toBe(n);
      p = finir(p, n, gagne());
    }
    expect(niveauActuel(p)).toBe('chapiteau');
  });

  it('propose le niveau d’après la victoire, même en rejouant un ancien niveau', () => {
    let p = partie;
    for (const n of ['potager', 'grange', 'serre', 'cave', 'grotte'] as const)
      p = finir(p, n, gagne());
    expect(niveauApres(p, 'potager')).toBe('grange');
    expect(niveauApres(p, 'grotte')).toBe('cuisine');
    // Rien d'ouvert après : on reste où l'on est.
    expect(niveauApres(p, 'frigo')).toBe('frigo');
    expect(niveauApres(p, 'espace')).toBe('espace');
  });

  it('donne une citrouille pour finir, une sans chute, une pour les légumes', () => {
    expect(medaillesGagnees(gagne())).toEqual(['fini']);
    expect(medaillesGagnees(gagne({ chutes: 0, legumes: JARDIN.medaille }))).toHaveLength(3);
    expect(medaillesGagnees(gagne({ phase: 'perdu', chutes: 0 }))).toEqual([]);
  });

  it('garde le meilleur score et les citrouilles d’avant', () => {
    let p = finir(partie, 'potager', gagne({ chutes: 0, score: 900 }));
    p = finir(p, 'potager', gagne({ legumes: JARDIN.medaille, score: 300 }));
    expect(p.niveaux.potager).toEqual({
      medailles: ['fini', 'sansChute', 'legumes'],
      score: 900,
      difficulte: 'moyen',
    });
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
    expect(estOuvert(partie, 'grange')).toBe(false);
    expect(estOuvert(p, 'grange')).toBe(true);
    // Un boss battu : l'arme est meilleure partout, même en rejouant le potager.
    expect(forceArme(p)).toBe(1);
    expect(ouvrir(p, 'potager', 1).joueur.arme).toBe(1);
    expect(niveauActuel(p)).toBe('grange');
  });

  it('tous les boss d’un monde battus ouvrent le suivant, un seul oublié le garde fermé', () => {
    let p = partie;
    for (const n of MONDES[0]!.filter((n) => n !== 'grotte')) p = finir(p, n, gagne());
    expect(estOuvert(p, 'train')).toBe(false);
    expect(bossRestants(p)).toEqual({ monde: 0, reste: 1 });
    // Le dernier niveau rejoué : la carte montre le boss oublié.
    expect(niveauApres(p, 'volcan')).toBe('grotte');
    p = finir(p, 'grotte', gagne());
    expect(estOuvert(p, 'train')).toBe(true);
    expect(estOuvert(p, 'pirates')).toBe(false);
  });

  it('un niveau glissé dans un monde déjà fini s’ouvre tout de suite, et rien n’est perdu', () => {
    let p = partie;
    const nouveaux = ['grange', 'cave', 'cuisine', 'western', 'ski'] as const;
    const anciens = MONDES.slice(0, 2).flat();
    for (const n of anciens.filter((n) => !(nouveaux as readonly string[]).includes(n)))
      p = finir(p, n, gagne());
    p = finir(p, 'recif', gagne());
    for (const n of nouveaux) expect(estOuvert(p, n)).toBe(mondeDe(n) === 0);
    expect(niveauActuel(p)).toBe('grange');
    expect(estOuvert(p, 'recif')).toBe(true);
    expect(estOuvert(p, 'algues')).toBe(false);
    // Deux nouveaux niveaux commencés : celui d'avant, plus loin sur la carte, attend toujours.
    p = noter(p, 'algues', gagne({ reprise: 4 }));
    for (const n of ['grange', 'cave'] as const) p = noter(p, n, gagne({ reprise: 1 }));
    expect(commence(p, 'algues')?.reprise).toBe(4);
    for (const n of nouveaux) p = finir(p, n, gagne());
    expect(estOuvert(p, 'algues')).toBe(true);
    expect(p.enCours).toMatchObject({ niveau: 'algues', reprise: 4 });
  });

  it('un niveau commencé reste ouvert quand un nouveau se glisse devant lui', () => {
    const p = noter(finir(partie, 'potager', gagne()), 'serre', gagne({ reprise: 3 }));
    expect('grange' in p.niveaux).toBe(false);
    expect(estOuvert(p, 'serre')).toBe(true);
    expect(niveauActuel(p)).toBe('serre');
  });

  it('un boss arrivé après coup : rien n’est perdu, mais le monde d’après l’attend', () => {
    let p = partie;
    for (const n of ORDRE.slice(0, ORDRE.indexOf('nids'))) p = finir(p, n, gagne({ score: 700 }));
    // Une partie d'avant l'arrivée du boss du récif : le niveau est fini, sans boss battu.
    const avant = { ...p.niveaux.recif! };
    delete avant.boss;
    const vieille = { ...p, niveaux: { ...p.niveaux, recif: avant } };
    expect(bossNouveau(vieille, 'recif')).toBe(true);
    expect(noteNiveau(vieille, 'recif')).toBe(noteNiveau(p, 'recif'));
    expect(scoreTotal(vieille)).toBe(scoreTotal(p));
    expect(forceArme(vieille)).toBe(forceArme(p) - 1);
    // Les niveaux finis se rejouent, les autres du monde 4 attendent.
    expect(estOuvert(vieille, 'fougeres')).toBe(true);
    expect(estOuvert(vieille, 'nids')).toBe(false);
    expect(niveauActuel(vieille)).toBe('recif');
    // Le boss battu, tout s'ouvre, et aucun autre appareil ne le fait revenir.
    const battu = finir(vieille, 'recif', gagne());
    expect(estOuvert(battu, 'nids')).toBe(true);
    expect(bossNouveau(fusionner(vieille, battu), 'recif')).toBe(false);
    expect(bossNouveau(fusionner(battu, vieille), 'recif')).toBe(false);
  });

  it('retourner battre un nouveau boss met de côté le niveau commencé, sans perdre sa reprise', () => {
    let p = partie;
    for (const n of ORDRE.slice(0, ORDRE.indexOf('fougeres'))) p = finir(p, n, gagne());
    for (const n of ['recif', 'epave'] as const) {
      p.niveaux[n] = { ...p.niveaux[n]! };
      delete p.niveaux[n].boss;
    }
    p = noter(p, 'fougeres', gagne({ reprise: 4 }));
    expect(niveauActuel(p)).toBe('recif');
    p = noter(p, 'recif', gagne({ reprise: 5 }));
    expect(commence(p, 'recif')?.reprise).toBe(5);
    expect(commence(p, 'fougeres')?.reprise).toBe(4);
    // Rejouer pour le plaisir ne touche à aucun des deux.
    expect(noter(p, 'potager', gagne({ reprise: 1 }))).toBe(p);
    expect(commence(oublier(p, 'fougeres'), 'recif')?.reprise).toBe(5);
    p = finir(p, 'recif', gagne());
    expect(niveauApres(p, 'recif')).toBe('epave');
    p = finir(noter(p, 'epave', gagne({ reprise: 5 })), 'epave', gagne());
    expect(p.enCours).toMatchObject({ niveau: 'fougeres', reprise: 4 });
    expect(p.enPause).toBeUndefined();
    expect(niveauActuel(p)).toBe('fougeres');
  });

  it('un appareil pas à jour ne fait pas revenir un boss battu', () => {
    const p = finir(partie, 'recif', gagne());
    const recue = { ...p, joue: 99, niveaux: { recif: { medailles: [], score: 1 } } };
    expect(garderBoss(recue, p)).toMatchObject({ joue: 99, niveaux: { recif: { boss: true } } });
    expect(garderBoss(p, p)).toBe(p);
    expect(garderBoss({ ...recue, id: 'autre' }, p).niveaux.recif).not.toHaveProperty('boss');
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

describe('la difficulté et les notes', () => {
  const toutes = { chutes: 0, legumes: JARDIN.medaille };
  const finie = (options: Partial<Monde>) => finir(partie, 'potager', gagne(options));

  it('note de C à S, et le S demande le difficile', () => {
    expect(noteNiveau(partie, 'potager')).toBeNull();
    expect(noteNiveau(finie({}), 'potager')).toBe('C');
    expect(noteNiveau(finie({ chutes: 0 }), 'potager')).toBe('B');
    expect(noteNiveau(finie(toutes), 'potager')).toBe('A');
    expect(noteNiveau(finie({ ...toutes, difficulte: 'facile' }), 'potager')).toBe('A');
    expect(noteNiveau(finie({ ...toutes, difficulte: 'difficile' }), 'potager')).toBe('S');
    expect(noteGagnee(gagne({ difficulte: 'difficile' }))).toBe('C');
  });

  it('garde la plus dure, même en rejouant en facile ou sur un autre appareil', () => {
    const dure = finie({ difficulte: 'difficile' });
    const rejouee = finir(dure, 'potager', gagne({ difficulte: 'facile' }));
    expect(rejouee.niveaux.potager?.difficulte).toBe('difficile');
    const facile = finie({ difficulte: 'facile' });
    expect(fusionner(facile, dure).niveaux.potager?.difficulte).toBe('difficile');
    expect(fusionner(partie, facile).niveaux.potager?.difficulte).toBe('facile');
    // Fini avant que la difficulté existe : c'était en moyen.
    const ancienne = { ...partie, niveaux: { potager: { medailles: [], score: 5 } } };
    expect(fusionner(ancienne, facile).niveaux.potager?.difficulte).toBe('moyen');
  });

  it('le monde a sa note une fois tous ses niveaux finis', () => {
    let p = partie;
    MONDES[0]!.forEach((n, i) => {
      expect(bilanMonde(p, 0)).toMatchObject({ finis: i, note: null });
      p = finir(p, n, gagne(i === 0 ? {} : { chutes: 0, legumes: 999, difficulte: 'difficile' }));
    });
    // Un C et sept S : A.
    expect(bilanMonde(p, 0)).toEqual({ finis: 8, total: 8, note: 'A' });
  });

  it('un niveau commencé attend dans sa difficulté ; dans une autre, on repart du début', () => {
    const p = noter(partie, 'potager', gagne({ phase: 'jeu', reprise: 2, score: 750 }));
    expect(ouvrir(p, 'potager', 1).reprise).toBe(2);
    const dure = { ...p, difficulte: 'difficile' as const };
    expect(commence(dure, 'potager')).toBeNull();
    expect(ouvrir(dure, 'potager', 1)).toMatchObject({
      reprise: 0,
      score: 0,
      difficulte: 'difficile',
    });
    expect(ouvrir({ ...dure, difficulte: 'moyen' }, 'potager', 1).score).toBe(750);
  });
});
