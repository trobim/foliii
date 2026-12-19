import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  CABANE_NIVEAUX,
  CABANE_PAR_NIVEAU,
  CONFORT,
  EMPRISE_SOL_PAR_TAILLE,
  ETAGES_MAISON,
  MODULES_MAISON,
  NIVEAUX,
  PLACES_PAR_DORMIR,
  SORTES_MODULES,
  TAILLES_FERME,
  TEXTES_MAISON,
  TUNNELS_MAX,
  modeleModule,
} from './index';

const hex = /^#[0-9a-f]{6}$/;
const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}|️/u;
const niveauMax = Math.max(...NIVEAUX.map((n) => n.niveau));

/** Toutes les chaînes d'un objet de textes (récursif). */
function chaines(o: unknown): string[] {
  if (typeof o === 'string') return [o];
  if (o && typeof o === 'object') return Object.values(o).flatMap(chaines);
  return [];
}

describe('maison en modules : les modules', () => {
  it('quatre sortes, une fiche chacune, dans l’ordre du tiroir', () => {
    expect(SORTES_MODULES).toEqual(['dormir', 'manger', 'jouer', 'tunnel']);
    expect(MODULES_MAISON.map((m) => m.sorte)).toEqual([...SORTES_MODULES]);
    for (const s of SORTES_MODULES) expect(modeleModule(s).sorte).toBe(s);
    expect(() => modeleModule('grenier' as never)).toThrow();
  });

  it('les pièces font 2 × 2 comme la cabane de base, le tunnel 1 × 1 et reste au sol', () => {
    for (const m of MODULES_MAISON) {
      if (m.sorte === 'tunnel') {
        expect(m.taille).toEqual({ largeur: 1, profondeur: 1 });
        expect(m.solSeulement).toBe(true);
      } else {
        expect(m.taille).toEqual({ largeur: 2, profondeur: 2 });
        expect(m.solSeulement).toBeUndefined();
      }
    }
    for (const c of CABANE_PAR_NIVEAU) expect([c.largeur, c.profondeur]).toEqual([2, 2]);
  });

  it('prix positifs et entiers, niveaux atteignables, la chambre dès le niveau 2', () => {
    for (const m of MODULES_MAISON) {
      expect(Number.isInteger(m.prix) && m.prix > 0, m.sorte).toBe(true);
      expect(m.niveau).toBeGreaterThanOrEqual(1);
      expect(m.niveau).toBeLessThanOrEqual(niveauMax);
    }
    expect(modeleModule('dormir').niveau).toBeLessThanOrEqual(3);
  });

  it('effets : chambre +2 places, cuisine repas, salle de jeu confort, tunnel passage', () => {
    expect(PLACES_PAR_DORMIR).toBe(2);
    expect(modeleModule('dormir').effet).toEqual({ genre: 'places', placesEnPlus: 2 });
    expect(modeleModule('manger').effet).toEqual({ genre: 'repas' });
    expect(modeleModule('tunnel').effet).toEqual({ genre: 'passage' });
    const jouer = modeleModule('jouer').effet;
    if (jouer.genre !== 'confort') throw new Error('jouer');
    // Comme une construction J6 : quelques points, jamais tout le confort d'un coup.
    expect(jouer.points).toBeGreaterThan(0);
    expect(jouer.points).toBeLessThan(CONFORT.max);
    for (const a of ACHATS)
      if (a.effet.genre === 'confort')
        expect(jouer.points).toBeGreaterThanOrEqual(a.effet.points / 2);
  });

  it('textes courts, sans émoji, consigne visuelle feutrine', () => {
    for (const m of MODULES_MAISON) {
      expect(m.nom.length, m.sorte).toBeLessThanOrEqual(30);
      for (const t of [m.pitch, m.pose]) {
        expect(t.length, t).toBeGreaterThan(0);
        expect(t.length, t).toBeLessThanOrEqual(70);
        expect(t, t).not.toMatch(emoji);
      }
      expect(m.visuel.couleurs.length).toBeGreaterThan(0);
      for (const c of m.visuel.couleurs) expect(c).toMatch(hex);
      expect(m.visuel.description.length, m.sorte).toBeLessThanOrEqual(110);
      expect(m.visuel.description, m.sorte).toMatch(/feutr/);
    }
    expect(new Set(MODULES_MAISON.map((m) => m.nom)).size).toBe(MODULES_MAISON.length);
  });
});

describe('maison en modules : place au sol et étages', () => {
  it('une place au sol pour chaque taille de terrain, environ 12 % de la ferme', () => {
    expect(Object.keys(EMPRISE_SOL_PAR_TAILLE).map(Number)).toEqual([...TAILLES_FERME]);
    expect(EMPRISE_SOL_PAR_TAILLE).toEqual({ 8: 8, 10: 12, 12: 16, 14: 24 });
    for (const t of TAILLES_FERME) {
      const e = EMPRISE_SOL_PAR_TAILLE[t]!;
      expect(e / (t * t)).toBeLessThanOrEqual(0.125);
      // La cabane de base et au moins une pièce tiennent toujours.
      expect(e).toBeGreaterThanOrEqual(8);
    }
    // Chaque agrandissement du terrain donne de la place au sol en plus.
    for (let i = 1; i < TAILLES_FERME.length; i++)
      expect(EMPRISE_SOL_PAR_TAILLE[TAILLES_FERME[i]!]!).toBeGreaterThan(
        EMPRISE_SOL_PAR_TAILLE[TAILLES_FERME[i - 1]!]!,
      );
    expect(TAILLES_FERME).toHaveLength(CABANE_NIVEAUX.length + 1);
  });

  it('4 tunnels au plus, et ils tiennent dans la plus grande place au sol avec la cabane', () => {
    expect(TUNNELS_MAX).toBe(4);
    expect(4 + TUNNELS_MAX).toBeLessThanOrEqual(EMPRISE_SOL_PAR_TAILLE[14]!);
  });

  it('3 étages au plus : le 1 dès le début, le 2 au niveau 6, le 3 au niveau 8', () => {
    expect(ETAGES_MAISON.max).toBe(3);
    expect(ETAGES_MAISON.niveau).toEqual({ 1: 1, 2: 6, 3: 8 });
    expect(ETAGES_MAISON.niveau[2]).toBeLessThan(ETAGES_MAISON.niveau[3]);
    expect(ETAGES_MAISON.niveau[3]).toBeLessThanOrEqual(niveauMax);
  });
});

describe('maison en modules : textes', () => {
  it('phrases de 70 caractères au plus, boutons de 30 au plus, sans émoji', () => {
    for (const t of chaines(TEXTES_MAISON)) {
      expect(t.length, t).toBeGreaterThan(0);
      expect(t.length, t).toBeLessThanOrEqual(70);
      expect(t, t).not.toMatch(emoji);
    }
    const { construire, poser, annuler, ranger, toutVoir, offert, cadenas, etage } =
      TEXTES_MAISON.menu;
    for (const b of [construire, poser, annuler, ranger, toutVoir, offert, cadenas, etage])
      expect(b.length, b).toBeLessThanOrEqual(30);
    // Boutons d'action d'un seul mot (règle de Fabio).
    for (const b of [poser, annuler, ranger]) expect(b).not.toMatch(/\s/);
  });

  it('le refus de Fabio quand le sol est plein, et toujours une façon de s’en sortir', () => {
    expect(TEXTES_MAISON.refus.solPlein).toBe('Plus de place par terre : construis un étage !');
    expect(TEXTES_MAISON.refus.solPleinTerrain).toMatch(/terrain/);
    expect(TEXTES_MAISON.refus.solPleinNiveau).toContain('{n}');
    expect(TEXTES_MAISON.refus.pasAssez).toContain('{n}');
    expect(TEXTES_MAISON.refus.niveauRequis).toContain('{n}');
    expect(TEXTES_MAISON.refus.etageVerrouille).toContain('{etage}');
    expect(TEXTES_MAISON.messages.range).toContain('{n}');
  });

  it('les achats du terrain ne parlent plus de manoir ni d’étage de cabane', () => {
    for (const id of CABANE_NIVEAUX) {
      const a = ACHATS.find((x) => x.id === id)!;
      for (const t of [a.nom, a.pitch, a.achete, a.visuel.description])
        expect(t, t).not.toMatch(/manoir|étage|balcon|tourelle/i);
      expect(a.nom).toMatch(/[Tt]errain/);
    }
  });
});
