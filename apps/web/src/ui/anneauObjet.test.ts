import { describe, expect, it } from 'vitest';
import { GESTES_OBJETS, OBJETS_DEPLACABLES, TEXTES_RESERVE, type ObjetId } from '@foliii/content';
import { agir, gestesObjet, objetsPresents, prixRevente, type Ferme } from '@foliii/game-core';
import { aUnAnneau, boutonsAnneau, fretilleAuToucher, placeAnneau } from './anneauObjet';
import { centreBouton, PAS_ANNEAU } from './AnneauObjet';
import { fermeDuMarche, T0 } from './marcheTest';
import { sonDeLAction } from './sons';

/** Une ferme de niveau 5, cabane agrandie, avec le tunnel acheté et posé. */
function avecTunnel(): Ferme {
  let f = fermeDuMarche({ xp: 420, pieces: 2000 });
  for (const achat of ['cabane', 'tunnel'] as const) {
    const r = agir(f, { type: 'acheter', achat }, T0);
    expect(r.ok).toBe(true);
    f = r.ferme;
  }
  return f;
}

describe('toucher court : quels objets frétillent sans menu', () => {
  it('jouets, cachettes, tunnel, sol doux, aire de jeu, mangeoire, abreuvoir, petites plantes', () => {
    const fretillent = OBJETS_DEPLACABLES.map((o) => o.id).filter(fretilleAuToucher);
    for (const id of [
      'jouets',
      'cachetteMaison',
      'cachetteFoin',
      'tunnel',
      'solDoux',
      'aireJeu',
      'fontaine',
      'grandeRoue',
      'serre',
      'mangeoire',
      'abreuvoir',
      'fleur1',
      'buisson2',
      'champignons3',
    ] as const) {
      expect(fretillent).toContain(id);
    }
  });

  it('ceux qui ont une vraie action gardent leur toucher', () => {
    for (const id of [
      'cabane',
      'nid',
      'nid2',
      'piquou',
      'boite',
      'course',
      'gardeManger',
      'pot1',
      'parcelle1',
      'arbre1',
      'foin',
      'gamelle',
      'biberon',
    ] as const) {
      expect(fretilleAuToucher(id), id).toBe(false);
    }
  });
});

describe('appui long : les boutons de l’anneau suivent gestesObjet', () => {
  it('tunnel posé : Bouger, Vendre +N, Ranger, dans cet ordre (un mot chacun)', () => {
    const f = avecTunnel();
    const b = boutonsAnneau(f, 'tunnel');
    expect(b.map((x) => x.id)).toEqual(['bouger', 'vendre', 'ranger']);
    expect(b.map((x) => x.texte)).toEqual([
      TEXTES_RESERVE.boutons.bouger,
      TEXTES_RESERVE.boutons.vendre,
      TEXTES_RESERVE.boutons.ranger,
    ]);
    expect(b[1]!.prix).toBe(`+${prixRevente(f, 'tunnel')}`);
    for (const x of b) expect(x.texte.split(' ')).toHaveLength(1);
  });

  it('petite plante : Bouger et Ranger, pas de Vendre', () => {
    const f = fermeDuMarche();
    const plante = objetsPresents(f).find((o) => GESTES_OBJETS[o] === 'rangeable');
    expect(plante).toBeDefined();
    expect(boutonsAnneau(f, plante!).map((x) => x.id)).toEqual(['bouger', 'ranger']);
  });

  it('objet qui ne fait que bouger : pas d’anneau (l’appui long le déplace directement)', () => {
    const f = fermeDuMarche();
    for (const o of ['cabane', 'nid', 'piquou', 'foin', 'boite'] as ObjetId[]) {
      expect(aUnAnneau(f, o), o).toBe(false);
      expect(boutonsAnneau(f, o)).toEqual([]);
    }
  });

  it('chaque bouton montré correspond à un geste permis par game-core', () => {
    const f = avecTunnel();
    for (const o of objetsPresents(f)) {
      const g = gestesObjet(f, o);
      const ids = boutonsAnneau(f, o).map((x) => x.id);
      if (ids.length === 0) continue;
      expect(ids.includes('vendre')).toBe(g.vendre !== null);
      expect(ids.includes('ranger')).toBe(g.ranger);
    }
  });

  it('objet rangé : plus d’anneau', () => {
    const r = agir(avecTunnel(), { type: 'rangerObjet', objet: 'tunnel' }, T0);
    expect(r.ok).toBe(true);
    expect(aUnAnneau(r.ferme, 'tunnel')).toBe(false);
  });
});

describe('place de l’anneau', () => {
  const ecran = { width: 360, height: 740 };
  it('centré au-dessus de l’objet, entier dans l’écran', () => {
    const p = placeAnneau(180, 400, 460, 280, 120, ecran);
    expect(p.x).toBe(40);
    expect(p.y + 120).toBeLessThanOrEqual(400);
    const bord = placeAnneau(10, 400, 460, 280, 120, ecran);
    expect(bord.x).toBeGreaterThanOrEqual(12);
    const droite = placeAnneau(355, 400, 460, 280, 120, ecran);
    expect(droite.x + 280).toBeLessThanOrEqual(360 - 12);
  });

  it('objet tout en haut : l’anneau passe dessous', () => {
    const p = placeAnneau(180, 60, 120, 280, 120, ecran);
    expect(p.y).toBeGreaterThanOrEqual(120);
  });

  it('3 boutons en arc : le milieu plus haut, des voisins séparés (cibles ≥ 64 px sans chevauchement)', () => {
    const [a, b, c] = [0, 1, 2].map((i) => centreBouton(i, 3));
    expect(b!.y).toBeLessThan(a!.y);
    expect(a!.y).toBe(c!.y);
    expect(PAS_ANNEAU).toBeGreaterThanOrEqual(64 + 8);
  });
});

describe('sons des gestes de la réserve', () => {
  it('vendre fait tinter les pièces ; ranger et sortir posent', () => {
    expect(sonDeLAction({ type: 'vendreObjet', objet: 'tunnel' }, { ok: true })).toBe('piece');
    expect(sonDeLAction({ type: 'rangerObjet', objet: 'tunnel' }, { ok: true })).toBe('pose');
    expect(
      sonDeLAction(
        { type: 'sortirDeReserve', objet: 'tunnel', vers: { i: 0, j: 0 }, rotation: 0 },
        { ok: true },
      ),
    ).toBe('pose');
    expect(sonDeLAction({ type: 'vendreObjet', objet: 'tunnel' }, { ok: false })).toBeNull();
  });
});
