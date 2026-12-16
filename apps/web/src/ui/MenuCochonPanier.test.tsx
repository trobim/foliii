import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEXTES_CULTURES, type RecolteId } from '@foliii/content';
import { actionsCochon, agir, panier, texteDe, type Ferme } from '@foliii/game-core';
import { ANGLES_MENU, dispositionAvecPanier, dispositionMenu, MenuCochon } from './MenuCochon';
import { fermeDuMarche, T0 } from './marcheTest';
import { remplir } from './textes';
import { sonDeLAction } from './sons';

const rien = () => {};

function menu(f: Ferme, id = 'bebe-1', avecDonner = true) {
  const onDonner: ((r: RecolteId) => void) | undefined = avecDonner ? rien : undefined;
  const cochon = f.cochons.find((c) => c.id === id)!;
  return renderToStaticMarkup(
    <MenuCochon
      ref={null}
      cochon={cochon}
      ferme={f}
      bebe={false}
      auNid={false}
      conseille={null}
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

/** Une ferme avec la mangeoire et l'abreuvoir (Champignons et Câlin seuls), et ce panier. */
const servie = (recoltes: Ferme['recoltes']) =>
  fermeDuMarche({ achats: ['mangeoire', 'abreuvoir'], recoltes });

describe('donner une récolte depuis le menu du cochon d’Inde', () => {
  it('panier vide : le menu ne change pas, pas de bouton « Mon panier »', () => {
    const f = servie({});
    const html = menu(f);
    expect(libelles(html)).toEqual(['Champignons', 'Câlin']);
    expect(html).not.toContain(TEXTES_CULTURES.libelles.panier);
    expect(html).not.toContain('recolte');
  });

  it('quelques sortes : chacune a son bouton « donner » direct, avec son nombre', () => {
    const f = servie({ carotte: 3, pomme: 1 });
    const html = menu(f);
    expect(libelles(html)).toEqual(['Champignons', 'Câlin', 'Carotte', 'Pomme']);
    expect(html).toContain(`aria-label="${donner('carotte')}"`);
    expect(html).toContain(`aria-label="${donner('pomme')}"`);
    expect(html).toMatch(/pastille-panier" aria-hidden="true">3</);
    expect(html).not.toContain(TEXTES_CULTURES.libelles.panier);
  });

  it('les récoltes prennent des places libres du cercle, jamais celle d’un soin', () => {
    const f = servie({ carotte: 1, salade: 1, pissenlit: 1, poire: 2 });
    const actions = actionsCochon(f, 'bebe-1');
    const d = dispositionAvecPanier(actions, panier(f), false);
    const pris = new Set(d.soins.map((s) => s.angle));
    expect(d.recoltes).toHaveLength(4);
    for (const r of d.recoltes) {
      expect(ANGLES_MENU).toContain(r.angle);
      expect(pris.has(r.angle)).toBe(false);
    }
    expect(new Set(d.recoltes.map((r) => r.angle)).size).toBe(4);
    // Les soins gardent leurs places habituelles.
    expect(d.soins).toEqual(dispositionMenu(actions));
  });

  it('trop de sortes pour les places libres : « Mon panier » dans la fiche ouvre le mode panier', () => {
    const plein = { carotte: 1, salade: 1, pissenlit: 1, pomme: 1, poire: 1, cerise: 1 };
    const f = servie(plein);
    const html = menu(f);
    expect(html).toContain(TEXTES_CULTURES.libelles.panier);
    expect(html).toMatch(/carte-panier" aria-pressed="false"/);
    expect(libelles(html)).toEqual(['Champignons', 'Câlin']);
    // Mode panier : les six sortes prennent les six places, à la place des soins.
    const d = dispositionAvecPanier(actionsCochon(f, 'bebe-1'), panier(f), true);
    expect(d.soins).toEqual([]);
    expect(d.bascule).toBe(true);
    expect(d.recoltes.map((r) => r.angle).sort()).toEqual([...ANGLES_MENU].sort());
  });

  it('sans mangeoire (six soins) : une seule récolte passe aussi par « Mon panier »', () => {
    const f = fermeDuMarche({ recoltes: { cerise: 2 } });
    const d = dispositionAvecPanier(actionsCochon(f, 'bebe-1'), panier(f), false);
    expect(d).toMatchObject({ recoltes: [], bascule: true });
    expect(menu(f)).toContain(TEXTES_CULTURES.libelles.panier);
  });

  it('sans gestionnaire (en visite) : aucun bouton du panier', () => {
    const html = menu(servie({ carotte: 2 }), 'bebe-1', false);
    expect(html).not.toContain(donner('carotte'));
  });

  it('donner passe par game-core : le panier baisse, le cochon d’Inde est content, son croc', () => {
    const f = servie({ carotte: 2 });
    const faim = { ...f, cochons: f.cochons.map((c) => ({ ...c, satiete: 30 })) };
    const action = { type: 'donnerRecolte', cochonId: 'bebe-1', recolte: 'carotte' } as const;
    const r = agir(faim, action, T0);
    expect(r.ok, texteDe(r.message)).toBe(true);
    expect(r.ferme.recoltes.carotte).toBe(1);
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
