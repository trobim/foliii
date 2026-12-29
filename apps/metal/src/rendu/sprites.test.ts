import { describe, expect, it } from 'vitest';
import { NIVEAUX_METAL } from '@foliii/protocol';
import { ajouterEnnemi } from '../regles/avancer';
import { avancer, creerMonde, ENNEMIS, NIVEAUX, RIEN, type TypeEnnemi } from '../regles';
import commune from './atlas.json';
import dinos from './dinos.json';
import espace from './espace.json';
import forteresse from './forteresse.json';
import frigo from './frigo.json';
import grotte from './grotte.json';
import marais from './marais.json';
import mer from './mer.json';
import neon from './neon.json';
import pirates from './pirates.json';
import chateau from './chateau.json';
import fete from './fete.json';
import ferme from './ferme.json';
import ouest from './ouest.json';
import pyramides from './pyramides.json';
import serre from './serre.json';
import train from './train.json';
import usine from './usine.json';
import volcan from './volcan.json';
import { feuilleDe, feuillesDe, type NomSprite } from './sprites';
import { theme } from './themes';

const SORTIS = NIVEAUX_METAL.filter((n) => n in NIVEAUX);

describe('les dessins d’un niveau', () => {
  it('viennent avec ceux des légumes et des armes des autres niveaux', () => {
    // Piment et oignon de la serre, ail de la grotte ; au volcan, le poireau du supermarché.
    expect([...feuillesDe('frigo')].sort()).toEqual(['commune', 'frigo', 'grotte', 'serre']);
    expect([...feuillesDe('volcan')].sort()).toEqual([
      'commune',
      'frigo',
      'grotte',
      'serre',
      'volcan',
    ]);
  });

  it('ne chargent rien de trop au début', () => {
    expect([...feuillesDe('potager')]).toEqual(['commune']);
  });

  it('un nom ne désigne qu’un seul dessin', () => {
    const noms = [
      commune,
      serre,
      grotte,
      frigo,
      volcan,
      train,
      pirates,
      marais,
      usine,
      forteresse,
      espace,
      mer,
      dinos,
      neon,
      pyramides,
      chateau,
      fete,
      ferme,
      ouest,
    ].flatMap((f) => Object.keys(f));
    expect(noms.filter((n, i) => noms.indexOf(n) !== i)).toEqual([]);
  });

  it.each(SORTIS)('%s : tout son décor est chargé avec lui', (niveau) => {
    const t = theme(niveau);
    const noms: NomSprite[] = [
      ...[...t.lointains, ...t.milieu, ...t.proche, ...t.avant].map((o) => o.nom),
      ...[t.sol.nom, t.passerelle.nom, t.barricade],
      ...(NIVEAUX[niveau]!.wagons ? [t.wagon] : []),
      ...(NIVEAUX[niveau]!.stalactites ? [t.pendu] : []),
      ...(t.prehistoire
        ? (['geyser-bleu', 'geyser-roche', 'champi-bond', 'etoile-feu'] as const)
        : []),
    ];
    const chargees = feuillesDe(niveau);
    expect(noms.filter((n) => !chargees.has(feuilleDe(n)))).toEqual([]);
  });

  it.each(SORTIS)('%s : les renforts du boss furieux sont chargés aussi', (niveau) => {
    const m = creerMonde('popcorn', { niveau: NIVEAUX[niveau]! });
    const boss = NIVEAUX[niveau]!.arenes.at(-1)!.vagues.flat()[0]!.type;
    m.apparitionsFaites = 999;
    m.arenesFaites = 999;
    const e = ajouterEnnemi(m, boss, m.largeurVue - 80);
    e.etat = 'attente';
    e.vie = e.vieMax * 0.4;
    const vus = new Set<TypeEnnemi>();
    for (let i = 0; i < 3000; i++) {
      m.joueur.invincible = 99;
      avancer(m, RIEN);
      for (const x of m.ennemis) vus.add(x.type);
      m.ennemis = m.ennemis.filter((x) => ENNEMIS[x.type].boss);
    }
    expect(vus.size).toBeGreaterThan(1);
    const chargees = feuillesDe(niveau);
    for (const type of vus) {
      const nom = Object.keys({
        ...commune,
        ...serre,
        ...grotte,
        ...frigo,
        ...volcan,
        ...train,
        ...pirates,
        ...marais,
        ...usine,
        ...forteresse,
        ...espace,
        ...mer,
        ...dinos,
        ...neon,
        ...pyramides,
        ...chateau,
        ...fete,
        ...ferme,
        ...ouest,
      }).find((n) => n.startsWith(`${type}-`));
      expect(chargees).toContain(feuilleDe(nom as NomSprite));
    }
  });
});
