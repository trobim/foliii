import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AGRANDISSEMENTS_GARDE_MANGER,
  GARDE_MANGER,
  SORTES_STOCK,
  TEXTES_CULTURES,
} from '@foliii/content';
import { agir, creerFerme, gardeManger, texteDe, type Ferme } from '@foliii/game-core';
import { CarteGardeManger, raisonSac, sorteDuGardeManger } from './CarteGardeManger';
import { aUneIllustration, ICONES_CULTURES } from './Illustrations';
import { remplir, TI } from './textes';

const TG = TEXTES_CULTURES.gardeManger;
const T0 = 1_800_000_000_000;
const rien = () => {};

const carte = (f: Ferme) =>
  renderToStaticMarkup(
    <CarteGardeManger ferme={f} onAcheterGranules={() => ''} onAgrandir={rien} onFermer={rien} />,
  );

/** Le bouton « Granulés » (balise ouvrante). */
const boutonGranules = (html: string) =>
  html.match(/<button[^>]*data-testid="acheter-granules"[^>]*>/)?.[0] ?? '';

describe('carte du garde-manger (rendu PLANT-3)', () => {
  it('titre, « n / max places », toutes les sortes (0 grisé) et les champignons', () => {
    const f: Ferme = { ...creerFerme(T0), pieces: 20, stock: { granules: 5, carotte: 3 } };
    const html = carte(f);
    expect(html).toContain('role="dialog"');
    expect(html).toContain(`>${TG.titre}<`);
    expect(html).toContain(remplir(TG.places, { n: 8, max: GARDE_MANGER.placesDepart }));
    expect(html.match(/class="gm-case( zero)?"/g)).toHaveLength(SORTES_STOCK.length + 1);
    for (const s of SORTES_STOCK) {
      const { nom, emoji } = sorteDuGardeManger(s);
      expect(html).toContain(`>${nom}<`);
      expect(aUneIllustration(emoji), s).toBe(true);
    }
    expect(html).toContain(`>${TG.champignons}<`);
    // Granulés 5 et carotte 3 : pleins ; les autres légumes et fruits à 0 : grisés.
    expect(html.match(/class="gm-case"/g)?.length).toBe(2 + (f.champignons > 0 ? 1 : 0));
    expect(html).toContain(remplir(TI.enStock, { n: 3 }));
    expect(html).toContain(`aria-label="${TG.fermer}"`);
  });

  it('sac de granulés : prix visible, « 10 granulés » ; acheter passe par game-core', () => {
    const f: Ferme = { ...creerFerme(T0), pieces: 20, stock: {} };
    const html = carte(f);
    expect(boutonGranules(html)).not.toContain('disabled');
    expect(html).toContain(`>${GARDE_MANGER.sacGranules.prix}<`);
    expect(html).toContain(remplir(TG.sac, { n: GARDE_MANGER.sacGranules.quantite }));
    const r = agir(f, { type: 'acheterGranules' }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.stock.granules).toBe(GARDE_MANGER.sacGranules.quantite);
    expect(texteDe(r.message)).toBe(remplir(TG.achete, { n: GARDE_MANGER.sacGranules.quantite }));
  });

  it('pas assez de pièces, ou pas la place : bouton grisé et la raison écrite à côté', () => {
    const pauvre: Ferme = { ...creerFerme(T0), pieces: 2, stock: {} };
    expect(boutonGranules(carte(pauvre))).toContain('disabled');
    expect(carte(pauvre)).toContain(remplir(TG.pasAssez, { n: 3 }));
    const plein: Ferme = { ...creerFerme(T0), pieces: 100, stock: { carotte: 35 } };
    expect(raisonSac(gardeManger(plein).sac)).toBe(remplir(TG.pasDePlace, { n: 5 }));
    expect(boutonGranules(carte(plein))).toContain('disabled');
  });

  it('l’agrandissement suivant (« 80 places ») et son prix, tant qu’il en reste un', () => {
    const f: Ferme = { ...creerFerme(T0), xp: 100000, pieces: 1000, stock: {} };
    const html = carte(f);
    expect(html).toContain('data-testid="construction-gardeManger2"');
    expect(html).toContain('>80 places<');
    expect(aUneIllustration(ICONES_CULTURES.gardeManger)).toBe(true);
    const kiosque = carte({ ...f, achats: [...f.achats, 'gardeManger2', 'gardeManger3'] });
    expect(kiosque).toContain('>200 places<');
    expect(kiosque).toContain('>10 granulés par jour<');
    const fini: Ferme = { ...f, achats: [...f.achats, ...AGRANDISSEMENTS_GARDE_MANGER] };
    expect(gardeManger(fini).agrandissement).toBeNull();
    expect(carte(fini)).not.toContain('data-testid="construction-');
  });

  it('le premier sac du jour est offert dès le kiosque, puis se paie', () => {
    const f: Ferme = {
      ...creerFerme(T0),
      xp: 100000,
      pieces: 100,
      stock: {},
      achats: ['gardeManger2', 'gardeManger3', 'gardeManger4'],
    };
    expect(carte(f)).toContain(TG.gratuit);
    const pris = agir(f, { type: 'acheterGranules' }, T0);
    expect(pris.ferme.stock.granules).toBe(10);
    expect(carte(pris.ferme)).not.toContain(TG.gratuit);
  });

  it('ce qu’on a d’abord, les zéros à la fin', () => {
    const f: Ferme = { ...creerFerme(T0), champignons: 0, stock: { granules: 1, cerise: 2 } };
    const noms = [...carte(f).matchAll(/class="gm-nom">([^<]+)</g)].map((m) => m[1]);
    expect(noms.slice(0, 2)).toEqual(['Granulés', 'Cerise']);
  });
});
