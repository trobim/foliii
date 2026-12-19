import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CACHE_CACHE, NIVEAUX, TEXTES_CACHE_CACHE } from '@foliii/content';
import { actionsCochon, agir, type Action, type Ferme } from '@foliii/game-core';
import { envoyerFin, finDeLaReponse, peutJouerCacheCache } from './CacheCache';
import { dispositionMenu, MenuCochon } from './MenuCochon';
import { fermeDuMarche, T0 } from './marcheTest';
import { sonDeLAction } from './sons';

const rien = () => {};
const XP_DEBLOCAGE = NIVEAUX.find((n) => n.niveau === CACHE_CACHE.niveauDeblocage)!.xp;

/** Le menu en cercle tel qu'Ecran le monte (« Jouer » selon `peutJouerCacheCache`). */
function menu(f: Ferme, id: string) {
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
      onJouer={peutJouerCacheCache(f, id) ? rien : undefined}
    />,
  );
}

const JOUER = `>${TEXTES_CACHE_CACHE.boutons.jouer}</button>`;
const libelles = (html: string) => [...html.matchAll(/rond-texte">([^<]+)</g)].map((m) => m[1]);

describe('bouton « Jouer » du cache-cache (fiche de Chocolat)', () => {
  it('niveau 1 : pas de bouton, même chez Chocolat', () => {
    const f = fermeDuMarche();
    expect(peutJouerCacheCache(f, 'chocolat')).toBe(false);
    expect(menu(f, 'chocolat')).not.toContain(JOUER);
  });

  it('niveau de déblocage : « Jouer » chez Chocolat, les boutons du cercle à leur place', () => {
    const f = fermeDuMarche({ xp: XP_DEBLOCAGE });
    const html = menu(f, 'chocolat');
    expect(html).toContain(JOUER);
    expect(html.match(/carte-jouer"/g)).toHaveLength(1);
    expect(libelles(html)).toEqual(['Foin', 'Granulés', 'Champignons', 'Câlin', 'Eau']);
    // Les angles ne dépendent pas de « Jouer » (la place de Légumes, retiré, reste aux récoltes).
    expect(dispositionMenu(actionsCochon(f, 'chocolat'))).toEqual(
      dispositionMenu().filter((d) => d.bouton !== 'legumes'),
    );
  });

  it('les autres cochons d’Inde n’ont jamais « Jouer »', () => {
    const f = fermeDuMarche({ xp: 10_000 });
    for (const id of ['popcorn', 'bebe-1']) {
      expect(peutJouerCacheCache(f, id)).toBe(false);
      expect(menu(f, id)).not.toContain(JOUER);
    }
  });
});

describe('fin de partie : action game-core envoyée une seule fois', () => {
  const debloquee = () => fermeDuMarche({ xp: XP_DEBLOCAGE });

  it('trouvée : une seule action par partie, même si la fin est signalée deux fois', () => {
    let f = debloquee();
    const faire = vi.fn((a: Action) => {
      const r = agir(f, a, T0);
      f = r.ferme;
      return r;
    });
    const envoyee = { current: null };
    expect(envoyerFin(envoyee, 42, true, faire)).toEqual({
      graine: 42,
      pieces: CACHE_CACHE.pieces,
    });
    expect(envoyerFin(envoyee, 42, true, faire)).toBeNull();
    expect(faire).toHaveBeenCalledTimes(1);
    expect(faire).toHaveBeenCalledWith({ type: 'cacheCache', trouvee: true });
    expect(f.pieces).toBe(debloquee().pieces + CACHE_CACHE.pieces);
    // Rejouer : nouvelle graine, nouvelle partie, nouvel envoi.
    expect(envoyerFin(envoyee, 43, true, faire)).not.toBeNull();
    expect(faire).toHaveBeenCalledTimes(2);
  });

  it('ratée : rien n’est envoyé, rien n’est perdu', () => {
    const faire = vi.fn((a: Action) => agir(debloquee(), a, T0));
    expect(envoyerFin({ current: null }, 7, false, faire)).toBeNull();
    expect(faire).not.toHaveBeenCalled();
  });

  it('limite du jour atteinte : 0 pièce (texte « sans pièces » du bandeau)', () => {
    let f = debloquee();
    for (let i = 0; i < CACHE_CACHE.partiesRecompenseesParJour; i++) {
      f = agir(f, { type: 'cacheCache', trouvee: true }, T0).ferme;
    }
    const r = agir(f, { type: 'cacheCache', trouvee: true }, T0);
    expect(finDeLaReponse(1, r)).toEqual({ graine: 1, pieces: 0 });
  });

  it('trouvée crie « couic », ratée reste muette', () => {
    expect(sonDeLAction({ type: 'cacheCache', trouvee: true }, { ok: true })).toBe('couic');
    expect(sonDeLAction({ type: 'cacheCache', trouvee: false }, { ok: false })).toBeNull();
  });
});
