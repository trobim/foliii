import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CACHE_CACHE, TEXTES_CACHE_CACHE as TC } from '@foliii/content';
import {
  avancerCacheCache,
  CacheCacheHud,
  demarrerCacheCache,
  toucherCachette,
  utiliserCarotte,
  type EtatCacheCache,
} from './index';

const rien = () => {};
const partie = { cachettes: Array.from({ length: 6 }), bonne: 2 };
const demo = demarrerCacheCache(partie, 1);
const recherche = avancerCacheCache(demo, CACHE_CACHE.dureeDemoMs + 8000);
const rendre = (etat: EtatCacheCache, extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    <CacheCacheHud etat={etat} onCarotte={rien} onRejouer={rien} onFermer={rien} {...extra} />,
  ).replaceAll('\u00a0', ' ');

describe('CacheCacheHud', () => {
  it('démo : seulement le bandeau « Chocolat se cache… »', () => {
    const html = rendre(demo);
    expect(html).toContain(TC.bandeaux.demo);
    expect(html).toContain('data-phase="demo"');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('role="timer"');
  });

  it('recherche : bandeau, minuteur rond (secondes) et un bouton de 3 carottes', () => {
    const html = rendre(recherche);
    expect(html).toContain(TC.bandeaux.recherche);
    // Espace insécable avant « ? » : jamais de « ? » seul à la ligne.
    expect(
      renderToStaticMarkup(
        <CacheCacheHud etat={recherche} onCarotte={rien} onRejouer={rien} onFermer={rien} />,
      ),
    ).toContain('Chocolat\u00a0?');
    expect(html).toContain('role="timer"');
    expect(html).toContain(`${TC.libelles.minuteur} : 32 s`);
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(`aria-label="Indice : ${CACHE_CACHE.indices} carottes"`);
    expect(html.match(/class="cc-carotte"/g)).toHaveLength(CACHE_CACHE.indices);
    expect(html).not.toContain(TC.boutons.rejouer);
  });

  it('carottes mangées grisées, bouton désactivé à 0', () => {
    let e = recherche;
    for (let k = 0; k < CACHE_CACHE.indices; k++) {
      e = utiliserCarotte(e);
      e = avancerCacheCache(e, CACHE_CACHE.dureeIndiceCarotteMs);
    }
    const html = rendre(e);
    expect(html.match(/cc-carotte mangee/g)).toHaveLength(CACHE_CACHE.indices);
    expect(html).toMatch(/<button[^>]*class="cc-carottes"[^>]*disabled=""/);
  });

  it('trouvée avec pièces : « Trouvée ! », +N pièces, Rejouer et Fermer', () => {
    const html = rendre(toucherCachette(recherche, 2), { pieces: 15 });
    expect(html).toContain(TC.bandeaux.trouvee);
    expect(html).toContain('+15 pièces');
    expect(html).toContain('cc-resultat pieces');
    expect(html).toContain(TC.boutons.rejouer);
    expect(html).toContain(TC.boutons.fermer);
  });

  it('trouvée sans pièces (limite du jour) : texte gagneSansPieces', () => {
    const html = rendre(toucherCachette(recherche, 2), { pieces: 0 });
    expect(html).toContain(TC.fin.gagneSansPieces);
    expect(html).not.toContain('cc-resultat pieces');
  });

  it('trouvée en attente de game-core : seulement « Trouvée ! » et les boutons', () => {
    const html = rendre(toucherCachette(recherche, 2));
    expect(html).not.toContain('cc-resultat');
  });

  it('un message déjà prêt est prioritaire', () => {
    const html = rendre(toucherCachette(recherche, 2), { pieces: 15, message: 'Bravo toi' });
    expect(html).toContain('Bravo toi');
    expect(html).not.toContain('+15');
  });

  it('ratée : texte gentil, Rejouer (principal) puis Fermer', () => {
    const ratee = avancerCacheCache(recherche, 1e6);
    const html = rendre(ratee);
    expect(html).toContain('data-phase="ratee"');
    expect(html).toContain('Chocolat sort en rigolant');
    expect(html).toMatch(/cc-rejouer[^]*cc-fermer/);
    expect(html).not.toContain('role="timer"');
  });

  it('mouvement réduit : animations coupées (md-calme)', () => {
    expect(rendre(recherche, { mouvementReduit: true })).toContain('cc-hud md-calme');
    expect(rendre(recherche)).not.toContain('md-calme');
  });
});
