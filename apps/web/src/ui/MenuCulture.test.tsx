import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ARBRES,
  CULTURES,
  EMPLACEMENTS_VERGER,
  FRUITS,
  LEGUMES,
  NIVEAUX,
  PARCELLES_POTAGER,
  TEXTES_CULTURES,
  VERGER,
  type AchatId,
  type CoteFerme,
} from '@foliii/content';
import { agir, creerFerme, texteDe, type Action, type Ferme } from '@foliii/game-core';
import { aUneIllustration } from './Illustrations';
import { CulturesClavier } from './Jetons';
import { centreChoix, choixCulture, gesteCulture, MenuCulture, nomCulture } from './MenuCulture';
import { HAUT_RESERVE } from './MenuCochon';
import { remplir } from './textes';

const MIN = 60_000;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;

/** Une ferme riche avec ces extensions achetées, au temps T0. */
function avec(...extensions: [AchatId, CoteFerme][]): Ferme {
  let f: Ferme = { ...creerFerme(T0), pieces: 10_000, xp: NIVEAUX.at(-1)!.xp };
  for (const [achat, cote] of extensions) {
    const r = agir(f, { type: 'acheter', achat, cote }, T0);
    expect(r.ok, achat).toBe(true);
    f = r.ferme;
  }
  return f;
}

function ok(f: Ferme, a: Action, t: number): Ferme {
  const r = agir(f, a, t);
  expect(r.ok, texteDe(r.message)).toBe(true);
  return r.ferme;
}

const POTAGER_VERGER = avec(['potager', 'arriere'], ['verger', 'droite']);

describe('toucher une parcelle du potager', () => {
  it('vide : la bulle des graines', () => {
    expect(gesteCulture(POTAGER_VERGER, 'parcelle', 0, T0)).toBe('choisir');
  });

  it('en train de pousser : « récolter », que game-core refuse en disant le temps qui reste', () => {
    const f = ok(POTAGER_VERGER, { type: 'planter', parcelle: 2, legume: 'carotte' }, T0);
    const geste = gesteCulture(f, 'parcelle', 2, T0 + 5 * MIN);
    expect(geste).toEqual({ type: 'recolter', parcelle: 2 });
    const r = agir(f, geste as Action, T0 + 5 * MIN);
    expect(r.ok).toBe(false);
    expect(r.ferme.potager).toEqual(f.potager);
    expect(texteDe(r.message)).toBe(remplir(TEXTES_CULTURES.potager.pasPret, { duree: '25 min' }));
  });

  it('prête : un seul toucher récolte (le garde-manger prend 4 carottes)', () => {
    const f = ok(POTAGER_VERGER, { type: 'planter', parcelle: 1, legume: 'carotte' }, T0);
    const t = T0 + LEGUMES[0]!.pousseMinutes * MIN;
    const geste = gesteCulture(f, 'parcelle', 1, t);
    expect(geste).toEqual({ type: 'recolter', parcelle: 1 });
    const g = ok(f, geste as Action, t);
    expect(g.stock.carotte).toBe((f.stock.carotte ?? 0) + CULTURES.recolteParParcelle);
    expect(g.potager[1]).toBeNull();
  });
});

describe('toucher un petit pot', () => {
  const f0 = { ...creerFerme(T0), pieces: 100 };

  it('vide : la bulle des graines ; en train de pousser : game-core dit « ça pousse »', () => {
    expect(gesteCulture(f0, 'pot', 0, T0)).toBe('choisir');
    const f = ok(f0, { type: 'planterPot', pot: 'pot1', legume: 'carotte' }, T0);
    expect(f.pieces).toBe(100 - LEGUMES[0]!.prixGraine);
    const geste = gesteCulture(f, 'pot', 0, T0 + 5 * MIN);
    expect(geste).toEqual({ type: 'recolterPot', pot: 'pot1' });
    const r = agir(f, geste as Action, T0 + 5 * MIN);
    expect(r.ok).toBe(false);
    expect(texteDe(r.message)).toBe(remplir(TEXTES_CULTURES.potager.pasPret, { duree: '25 min' }));
  });

  it('prêt : un toucher récolte 3 légumes au garde-manger', () => {
    const f = ok(f0, { type: 'planterPot', pot: 'pot2', legume: 'salade' }, T0);
    const t = T0 + LEGUMES[1]!.pousseMinutes * MIN;
    const geste = gesteCulture(f, 'pot', 1, t);
    expect(geste).toEqual({ type: 'recolterPot', pot: 'pot2' });
    expect(ok(f, geste as Action, t).stock.salade).toBe(CULTURES.recolteParPot);
  });

  it('nom accessible : « Petit pot 1 »', () => {
    expect(nomCulture('pot', 0)).toBe(remplir(TEXTES_CULTURES.libelles.pot, { n: 1 }));
  });
});

describe('toucher un arbre du verger', () => {
  it('emplacement vide : la bulle des arbres', () => {
    expect(gesteCulture(POTAGER_VERGER, 'arbre', 2, T0)).toBe('choisir');
  });

  it('jeune arbre, puis arbre sans fruit : le temps qui reste ; avec des fruits : cueillir', () => {
    const f = ok(POTAGER_VERGER, { type: 'planterArbre', emplacement: 0, arbre: 'cerisier' }, T0);
    const jeune = agir(f, gesteCulture(f, 'arbre', 0, T0 + HEURE) as Action, T0 + HEURE);
    expect(jeune.ok).toBe(false);
    expect(texteDe(jeune.message)).toContain('23 h');
    const adulte = T0 + VERGER.croissanceHeures * HEURE;
    expect(agir(f, gesteCulture(f, 'arbre', 0, adulte) as Action, adulte).ok).toBe(false);
    const fruit = adulte + VERGER.fruitToutesLesHeures * HEURE;
    const geste = gesteCulture(f, 'arbre', 0, fruit);
    expect(geste).toEqual({ type: 'cueillir', emplacement: 0 });
    expect(ok(f, geste as Action, fruit).stock.cerise).toBe(1);
  });
});

describe('bulle de choix', () => {
  const FERME = creerFerme(T0);

  it('graines : carotte, salade, pissenlit, avec leur temps de pousse et leur dessin', () => {
    const choix = choixCulture('parcelle', FERME);
    expect(choix.map((c) => c.nom)).toEqual(LEGUMES.map((l) => l.nom));
    expect(choix.map((c) => c.duree)).toEqual(['30 min', '1 h', '2 h']);
    for (const c of choix) expect(aUneIllustration(c.emoji), c.nom).toBe(true);
    expect(choix[1]!.action(4)).toEqual({ type: 'planter', parcelle: 4, legume: 'salade' });
  });

  it('arbres : pommier, poirier, cerisier, chacun dessiné par son fruit', () => {
    const choix = choixCulture('arbre', FERME);
    expect(choix.map((c) => c.nom)).toEqual(ARBRES.map((a) => a.nom));
    expect(choix.map((c) => c.emoji)).toEqual(
      ARBRES.map((a) => FRUITS.find((f) => f.id === a.fruit)!.emoji),
    );
    // Trois dessins différents : on ne confond pas le pommier et le poirier.
    expect(new Set(choix.map((c) => c.emoji)).size).toBe(3);
    expect(choix[2]!.action(1)).toEqual({
      type: 'planterArbre',
      emplacement: 1,
      arbre: 'cerisier',
    });
  });

  it('graines d’un pot : prix de la graine et « donne 3 » ; d’une parcelle : « donne 4 »', () => {
    const pot = choixCulture('pot', FERME);
    expect(pot.map((c) => c.prix)).toEqual(LEGUMES.map((l) => l.prixGraine));
    expect(pot.every((c) => c.donne === CULTURES.recolteParPot)).toBe(true);
    expect(pot[2]!.action(3)).toEqual({ type: 'planterPot', pot: 'pot4', legume: 'pissenlit' });
    expect(
      choixCulture('parcelle', FERME).every((c) => c.donne === CULTURES.recolteParParcelle),
    ).toBe(true);
    const arbres = choixCulture('arbre', FERME);
    expect(arbres.map((c) => c.prix)).toEqual(ARBRES.map((a) => a.prix));
    expect(arbres.every((c) => c.donne === null)).toBe(true);
  });

  it('rend le prix et « donne 3 » ; trop chère : grisée, mais le toucher laisse game-core répondre', () => {
    const html = renderToStaticMarkup(
      <MenuCulture
        ref={null}
        genre="pot"
        n={0}
        ferme={{ ...FERME, pieces: 3 }}
        onChoisir={() => {}}
      />,
    );
    expect(html).toContain(`aria-label="${nomCulture('pot', 0)}"`);
    expect(html).toContain(`>${remplir(TEXTES_CULTURES.libelles.donne, { n: 3 })}<`);
    expect(html).toContain('choix-piece');
    // 3 pièces : carotte (2) et salade (3) oui, pissenlit (5) grisé.
    const grises = [...html.matchAll(/data-choix="(\w+)" aria-disabled="true"/g)].map((m) => m[1]);
    expect(grises).toEqual(['pissenlit']);
    const f = { ...creerFerme(T0), pieces: 3 };
    const r = agir(f, choixCulture('pot', FERME)[2]!.action(0), T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.pieces).toBe(3);
    expect(texteDe(r.message)).toBe(remplir(TEXTES_CULTURES.potager.pasAssez, { n: 2 }));
  });

  it('chaque choix plante pour de vrai (game-core accepte)', () => {
    for (const c of choixCulture('parcelle', FERME)) ok(POTAGER_VERGER, c.action(0), T0);
    for (const c of choixCulture('arbre', FERME)) ok(POTAGER_VERGER, c.action(0), T0);
  });

  it('rend un groupe nommé, son titre et trois boutons (nom et durée)', () => {
    const html = renderToStaticMarkup(
      <MenuCulture
        ref={null}
        genre="parcelle"
        n={3}
        ferme={{ ...FERME, pieces: 100 }}
        onChoisir={() => {}}
      />,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain(`aria-label="${remplir(TEXTES_CULTURES.libelles.parcelle, { n: 4 })}"`);
    expect(html).toContain(TEXTES_CULTURES.libelles.choisirGraine);
    expect(html.match(/<button/g)).toHaveLength(3);
    for (const l of LEGUMES) expect(html).toContain(`>${l.nom}<`);
    const arbres = renderToStaticMarkup(
      <MenuCulture
        ref={null}
        genre="arbre"
        n={0}
        ferme={{ ...FERME, pieces: 100 }}
        onChoisir={() => {}}
      />,
    );
    expect(arbres).toContain(TEXTES_CULTURES.libelles.choisirArbre);
    expect(arbres).toContain(`aria-label="${nomCulture('arbre', 0)}"`);
  });

  const ECRAN = { largeur: 390, hauteur: 844 };
  const TAILLE = { l: 320, h: 150 };

  it('posée au-dessus du point touché, la pointe vers lui', () => {
    const c = centreChoix({ x: 195, y: 500 }, TAILLE, ECRAN, []);
    expect(c.x).toBe(195);
    expect(c.y + TAILLE.h / 2).toBeLessThan(500);
    expect(c.pointe).toBe(0);
  });

  it('près d’un bord : reste dans l’écran et sous la ligne du haut ; la pointe suit le doigt', () => {
    const c = centreChoix({ x: 20, y: 120 }, TAILLE, ECRAN, []);
    expect(c.x - TAILLE.l / 2).toBeGreaterThanOrEqual(8);
    expect(c.y - TAILLE.h / 2).toBeGreaterThanOrEqual(HAUT_RESERVE + 8);
    expect(c.pointe).toBeLessThan(0);
    expect(Math.abs(c.pointe)).toBeLessThanOrEqual(TAILLE.l / 2 - 28);
  });

  it('ne couvre pas un contrôle fixe (bouton de coin)', () => {
    const coin = { gauche: 310, droite: 382, haut: 700, bas: 772 };
    const c = centreChoix({ x: 330, y: 860 }, TAILLE, ECRAN, [coin]);
    const bulle = {
      gauche: c.x - TAILLE.l / 2,
      droite: c.x + TAILLE.l / 2,
      haut: c.y - TAILLE.h / 2,
      bas: c.y + TAILLE.h / 2,
    };
    const chevauche =
      bulle.gauche < coin.droite &&
      coin.gauche < bulle.droite &&
      bulle.haut < coin.bas &&
      coin.haut < bulle.bas;
    expect(chevauche).toBe(false);
  });
});

describe('potager et verger au clavier', () => {
  it('un bouton caché par parcelle et par arbre, rien sans extension', () => {
    const html = renderToStaticMarkup(
      <CulturesClavier
        parcelles={PARCELLES_POTAGER.length}
        arbres={EMPLACEMENTS_VERGER.length}
        ouvert={{ genre: 'arbre', n: 1 }}
        onParcelle={() => {}}
        onArbre={() => {}}
      />,
    );
    expect(html).toContain('cache-focus');
    expect(html.match(/<button/g)).toHaveLength(9);
    expect(html).toContain(nomCulture('parcelle', 5));
    expect(html).toContain('data-culture="arbre-1" aria-expanded="true"');
    expect(
      renderToStaticMarkup(
        <CulturesClavier
          parcelles={0}
          arbres={0}
          ouvert={null}
          onParcelle={() => {}}
          onArbre={() => {}}
        />,
      ),
    ).toBe('');
  });
});
