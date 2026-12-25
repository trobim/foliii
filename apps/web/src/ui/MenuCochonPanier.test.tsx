import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEXTES_CULTURES, type RecolteId } from '@foliii/content';
import { actionsCochon, agir, conseilStockVide, texteDe, type Ferme } from '@foliii/game-core';
import {
  ANGLES_MENU,
  dispositionAvecPanier,
  dispositionMenu,
  MenuCochon,
  recoltesDuMenu,
  type BoutonConseille,
} from './MenuCochon';
import { fermeDuMarche, T0 } from './marcheTest';
import { remplir, TI } from './textes';
import { sonDeLAction } from './sons';

const rien = () => {};

function menu(
  f: Ferme,
  id = 'bebe-1',
  avecDonner = true,
  conseille: BoutonConseille | null = null,
) {
  const onDonner: ((r: RecolteId) => void) | undefined = avecDonner ? rien : undefined;
  const cochon = f.cochons.find((c) => c.id === id)!;
  return renderToStaticMarkup(
    <MenuCochon
      ref={null}
      cochon={cochon}
      ferme={f}
      bebe={false}
      auNid={false}
      conseille={conseille}
      onNourrir={rien}
      onEau={rien}
      onCalin={rien}
      actions={actionsCochon(f, id)}
      onGarder={rien}
      onDonner={onDonner}
    />,
  );
}

const donner = (type: string) => remplir(TEXTES_CULTURES.libelles.donner, { type });
const libelles = (html: string) => [...html.matchAll(/rond-texte">([^<]+)</g)].map((m) => m[1]);
/** Le bouton du cercle qui porte ce nom accessible (balise ouvrante et contenu). */
const boutonDe = (html: string, nom: string) =>
  html.match(new RegExp(`<button[^>]*aria-label="${nom}"[\\s\\S]*?</button>`))?.[0] ?? '';

/** Une ferme avec la mangeoire et l'abreuvoir (Granulés, Champignons et Câlin), et ce stock. */
const servie = (stock: Ferme['stock']) =>
  fermeDuMarche({ achats: ['mangeoire', 'abreuvoir'], stock });

describe('donner une récolte depuis le menu du cochon d’Inde (garde-manger)', () => {
  it('stock vide : rien qu’on ne puisse donner au menu, pas de bouton « Garde-manger »', () => {
    const f = { ...servie({}), champignons: 0 };
    const html = menu(f);
    expect(libelles(html)).toEqual(['Câlin']);
    expect(html).not.toContain(TEXTES_CULTURES.libelles.panier);
  });

  it('l’envie du moment se montre même à 0, grisée, avec sa pastille', () => {
    const html = menu({ ...servie({}), champignons: 0 }, 'bebe-1', true, 'carotte');
    expect(libelles(html)).toEqual(['Câlin', 'Carotte']);
    const carotte = boutonDe(html, donner('carotte'));
    expect(carotte).toContain('vide');
    expect(carotte).toContain('aria-disabled="true"');
    expect(carotte).toMatch(/pastille-compteur zero" aria-hidden="true" data-n="0"/);
    expect(libelles(menu(servie({}), 'bebe-1', true, 'granules'))).toContain('Granulés');
  });

  it('chaque récolte a son bouton « donner » direct, avec son compteur', () => {
    const f = servie({ carotte: 3, salade: 1 });
    const html = menu(f);
    expect(html).toContain(`aria-label="${donner('carotte')}"`);
    const carotte = boutonDe(html, donner('carotte'));
    expect(carotte).toMatch(/pastille-compteur" aria-hidden="true" data-n="3"/);
    expect(carotte).not.toContain('aria-disabled');
    // Le nombre est dit en description, hors du bouton : son nom reste « Donner : carotte ».
    expect(carotte).toContain('aria-describedby="stock-carotte"');
    expect(html).toContain(`id="stock-carotte" class="masque">${remplir(TI.enStock, { n: 3 })}<`);
    expect(boutonDe(html, donner('pissenlit'))).toBe('');
  });

  it('granulés et champignons ont aussi leur pastille', () => {
    const html = menu({ ...servie({ granules: 4 }), champignons: 2 });
    expect(html).toMatch(/pastille-compteur" aria-hidden="true" data-n="4"/);
    expect(html).toMatch(
      /nourriture rare[^>]*>[\s\S]*?pastille-compteur" aria-hidden="true" data-n="2"/,
    );
  });

  it('les récoltes prennent des places libres du cercle, jamais celle d’un soin', () => {
    const f = servie({ carotte: 1, salade: 1, pissenlit: 1 });
    const actions = actionsCochon(f, 'bebe-1');
    const d = dispositionAvecPanier(actions, recoltesDuMenu(f, actions), false);
    const pris = new Set(d.soins.map((s) => s.angle));
    expect(d.recoltes).toHaveLength(3);
    for (const r of d.recoltes) {
      expect(ANGLES_MENU).toContain(r.angle);
      expect(pris.has(r.angle)).toBe(false);
    }
    expect(new Set(d.recoltes.map((r) => r.angle)).size).toBe(3);
    expect(d.bascule).toBe(false);
    // Les soins gardent leurs places habituelles.
    expect(d.soins).toEqual(dispositionMenu(actions));
  });

  it('verger (six récoltes) : celles qu’on a d’abord, « Garde-manger » dans la fiche ouvre le reste', () => {
    const f = {
      ...servie({ poire: 2, cerise: 1 }),
      achats: ['mangeoire', 'abreuvoir', 'verger'],
    } as Ferme;
    const actions = actionsCochon(f, 'bebe-1');
    const d = dispositionAvecPanier(actions, recoltesDuMenu(f, actions), false);
    expect(d.bascule).toBe(true);
    expect(d.recoltes.map((r) => r.recolte).slice(0, 2)).toEqual(['poire', 'cerise']);
    const plein = servie({ granules: 1, carotte: 1, salade: 1, pissenlit: 1, pomme: 1, poire: 1 });
    const html = menu({ ...plein, achats: f.achats });
    expect(html).toContain(TEXTES_CULTURES.libelles.panier);
    expect(html).toMatch(/carte-panier" aria-pressed="false"/);
    // Mode garde-manger : les six sortes prennent les six places, à la place des soins.
    const tout = dispositionAvecPanier(actions, recoltesDuMenu(f, actions), true);
    expect(tout.soins).toEqual([]);
    expect(tout.recoltes.map((r) => r.angle).sort()).toEqual([...ANGLES_MENU].sort());
  });

  it('sans mangeoire (cinq soins, une place libre) : l’envie passe d’abord, même à 0', () => {
    const f = fermeDuMarche({ stock: { salade: 2 } });
    const actions = actionsCochon(f, 'bebe-1');
    const avecEnvie = dispositionAvecPanier(
      actions,
      recoltesDuMenu(f, actions),
      false,
      'pissenlit',
    );
    expect(avecEnvie.recoltes.map((r) => [r.recolte, r.n])).toEqual([['pissenlit', 0]]);
    expect(avecEnvie.bascule).toBe(true);
    const sans = dispositionAvecPanier(actions, recoltesDuMenu(f, actions), false);
    expect(sans.recoltes.map((r) => r.recolte)).toEqual(['salade']);
    // Une seule récolte en stock : elle a sa place, pas besoin d’ouvrir le reste.
    expect(menu(f)).not.toContain(TEXTES_CULTURES.libelles.panier);
    const g = fermeDuMarche({ stock: { granules: 1, salade: 2, carotte: 1 } });
    expect(menu(g)).toContain(TEXTES_CULTURES.libelles.panier);
  });

  it('donner la dernière carotte ne déplace pas les autres sous le doigt', () => {
    const avant = servie({ carotte: 1, salade: 2 });
    const actions = actionsCochon(avant, 'bebe-1');
    const auDepart = new Set(['carotte', 'salade']);
    const places = (f: Ferme) =>
      dispositionAvecPanier(
        actions,
        recoltesDuMenu(f, actions, auDepart),
        false,
        null,
        auDepart,
      ).recoltes.map((r) => [r.recolte, r.angle]);
    expect(places(servie({ salade: 2 }))).toEqual(places(avant));
  });

  it('sans gestionnaire (en visite) : aucune récolte au menu', () => {
    const html = menu(servie({ carotte: 2 }), 'bebe-1', false);
    expect(html).not.toContain(donner('carotte'));
  });

  it('toucher une récolte à 0 ne donne rien : onVide reçoit la sorte (le conseil de game-core)', () => {
    const f = servie({});
    const actions = actionsCochon(f, 'bebe-1');
    expect(recoltesDuMenu(f, actions).find((r) => r.recolte === 'carotte')?.n).toBe(0);
    expect(texteDe(conseilStockVide('carotte'))).toBe(
      remplir(TEXTES_CULTURES.panier.vide, { type: 'carotte' }),
    );
    const r = agir(f, { type: 'donnerRecolte', cochonId: 'bebe-1', recolte: 'carotte' }, T0);
    expect(r.ok).toBe(false);
  });

  it('donner passe par game-core : le stock baisse, le cochon d’Inde est content, son croc', () => {
    const f = servie({ carotte: 2 });
    const faim = { ...f, cochons: f.cochons.map((c) => ({ ...c, satiete: 30 })) };
    const action = { type: 'donnerRecolte', cochonId: 'bebe-1', recolte: 'carotte' } as const;
    const r = agir(faim, action, T0);
    expect(r.ok, texteDe(r.message)).toBe(true);
    expect(r.ferme.stock.carotte).toBe(1);
    expect(sonDeLAction(action, r)).toBe('crunch');
    expect(sonDeLAction({ ...action, recolte: 'cerise' }, { ok: true })).toBe('couic');
  });
});

describe('sons du potager et du verger', () => {
  it('poser une graine ou un arbre, « hop » pour récolter et cueillir, rien après un refus', () => {
    expect(sonDeLAction({ type: 'planter', parcelle: 0, legume: 'carotte' }, { ok: true })).toBe(
      'pose',
    );
    expect(
      sonDeLAction({ type: 'planterArbre', emplacement: 0, arbre: 'pommier' }, { ok: true }),
    ).toBe('pose');
    expect(sonDeLAction({ type: 'recolter', parcelle: 0 }, { ok: true })).toBe('hop');
    expect(sonDeLAction({ type: 'cueillir', emplacement: 0 }, { ok: true })).toBe('hop');
    expect(sonDeLAction({ type: 'recolter', parcelle: 0 }, { ok: false })).toBeNull();
  });
});
