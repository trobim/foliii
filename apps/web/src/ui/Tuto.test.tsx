import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CACHE_CACHE,
  ETAPES_TUTO,
  GUIDE,
  NIVEAUX,
  NOMBRE_ETAPES_TUTO,
  NOUVEAUTES,
  TEXTES_TUTO,
  type EtapeTutoId,
} from '@foliii/content';
import {
  actionsCochon,
  agir,
  creerFerme,
  etapeTuto,
  niveauDe,
  nouveauVu,
  type Action,
  type Ferme,
} from '@foliii/game-core';
import { MenuCochon } from './MenuCochon';
import { MenuPlus } from './MenuPlus';
import { CartePiquou } from './Piquou';
import { Reglages } from './Reglages';
import { BandeauTuto, CarteAccueilTuto, CarteNouveau, GuidePiquou } from './Tuto';
import {
  actionOuvertureCarnet,
  coinGarde,
  CONTEXTE_VIDE,
  fermerCarteNouveau,
  lancementCacheCache,
  typo,
  vueTuto,
  type ContexteTutoUi,
} from './tuto';
import { fermeDuMarche, T0 } from './marcheTest';

const rien = () => {};
const etape = (id: EtapeTutoId) => ETAPES_TUTO.find((e) => e.id === id)!;
const ctx = (c: Partial<ContexteTutoUi> = {}): ContexteTutoUi => ({ ...CONTEXTE_VIDE, ...c });
/** Le texte tel qu'il s'écrit dans la page (typographie française). */
const html = typo;

describe('premiers pas : ce que montrent le bandeau et le doigt', () => {
  it('nourrir : d’abord Popcorn dans la scène, puis le foin de sa fiche', () => {
    const e = etape('nourrir');
    const avant = vueTuto(e, false, ctx());
    expect(avant.consigne).toBe(e.consigne);
    expect(avant.cible).toEqual({ genre: 'scene', nom: 'popcorn' });
    expect(avant.compteur).toBe(`${e.numero}/${NOMBRE_ETAPES_TUTO}`);
    const apres = vueTuto(e, false, ctx({ fiche: 'popcorn' }));
    expect(apres.consigne).toBe(e.suite!.consigne);
    expect(apres.cible).toEqual({ genre: 'ui', id: 'nourriture' });
  });

  it('boire : la fiche d’un autre cochon d’Inde ne compte pas, le doigt montre Chocolat', () => {
    const e = etape('boire');
    expect(vueTuto(e, false, ctx({ fiche: 'popcorn' })).cible).toEqual({
      genre: 'scene',
      nom: 'chocolat',
    });
    expect(vueTuto(e, false, ctx({ fiche: 'chocolat' })).cible).toEqual({ genre: 'ui', id: 'eau' });
  });

  it('en attente : le texte d’attente, sans doigt ni voile', () => {
    const e = etape('villageois');
    const v = vueTuto(e, true, ctx());
    expect(v.consigne).toBe(e.attente);
    expect(v.cible).toBeNull();
    expect(v.attente).toBe(true);
  });

  it('villageois : le doigt montre un cochon d’Inde à confier, puis « Oui » sur la carte', () => {
    const e = etape('villageois');
    expect(vueTuto(e, false, ctx()).cible).toEqual({ genre: 'scene', nom: 'villageois' });
    expect(vueTuto(e, false, ctx({ confier: true, cochonAConfier: 'bebe-1' })).cible).toEqual({
      genre: 'scene',
      nom: 'cochon:bebe-1',
    });
    expect(vueTuto(e, false, ctx({ confier: true, confirmation: true })).cible).toEqual({
      genre: 'ui',
      id: 'confier',
    });
  });

  it('carnet et achat : le « + » d’abord, puis le carnet ou la mangeoire', () => {
    expect(vueTuto(etape('carnet'), false, ctx()).cible).toEqual({ genre: 'ui', id: 'plus' });
    expect(vueTuto(etape('carnet'), false, ctx({ plus: true })).cible).toEqual({
      genre: 'ui',
      id: 'carnet',
    });
    expect(vueTuto(etape('achat'), false, ctx({ plusDejaOuvert: true })).cible).toEqual({
      genre: 'scene',
      nom: 'mangeoire',
    });
  });

  it('caméra : un geste au milieu de l’écran, pas de cible', () => {
    expect(vueTuto(etape('camera'), false, ctx()).cible).toEqual({ genre: 'geste' });
  });

  it('coins effacés : seul le « + » reste, et seulement quand l’étape le montre', () => {
    expect(coinGarde(etape('carnet'))).toBe('plus');
    expect(coinGarde(etape('achat'))).toBe('plus');
    for (const id of ['camera', 'nourrir', 'boire', 'nettoyer', 'nid', 'villageois'] as const) {
      expect(coinGarde(etape(id))).toBeNull();
    }
  });
});

describe('bandeau du tuto (en haut, rendu TUTO-2)', () => {
  const vue = vueTuto(etape('nourrir'), false, ctx());

  it('tête de Piquou, consigne, compteur et « Passer » ; pas de bouton OK', () => {
    const h = renderToStaticMarkup(<BandeauTuto vue={vue} onPasser={rien} />);
    expect(h).toContain('bandeau-tuto-piquou');
    expect(h).toContain(html(vue.consigne));
    expect(h).toContain(vue.compteur);
    expect(h).toContain(`>${TEXTES_TUTO.bandeau.passer}</button>`);
    expect(h).toContain(`aria-label="${TEXTES_TUTO.bandeau.nom}"`);
    expect(h).not.toContain('bandeau-tuto-ok');
  });

  it('étape caméra : le bouton d’un mot apparaît quand l’écran le donne', () => {
    const e = etape('camera');
    const h = renderToStaticMarkup(
      <BandeauTuto
        vue={vueTuto(e, false, ctx())}
        onPasser={rien}
        bouton={{ texte: e.bouton!, onClick: rien }}
      />,
    );
    expect(h).toContain(`>${e.bouton}</button>`);
  });
});

describe('cartes de bienvenue et de proposition (rendu TUTO-1)', () => {
  it('bienvenue : texte de Piquou, Go, Passer', () => {
    const h = renderToStaticMarkup(<CarteAccueilTuto genre="bienvenue" onGo={rien} onNon={rien} />);
    expect(h).toContain('role="dialog"');
    expect(h).toContain(html(TEXTES_TUTO.bienvenue.texte));
    expect(h).toContain(`>${TEXTES_TUTO.bienvenue.go}</button>`);
    expect(h).toContain(`>${TEXTES_TUTO.bienvenue.passer}</button>`);
  });

  it('proposition (ancienne ferme) : Go et Non, pas de Passer', () => {
    const h = renderToStaticMarkup(
      <CarteAccueilTuto genre="proposition" onGo={rien} onNon={rien} />,
    );
    expect(h).toContain(html(TEXTES_TUTO.proposition.texte));
    expect(h).toContain(`>${TEXTES_TUTO.proposition.go}</button>`);
    expect(h).toContain(`>${TEXTES_TUTO.proposition.non}</button>`);
    expect(h).not.toContain(`>${TEXTES_TUTO.bienvenue.passer}</button>`);
  });
});

describe('cartes « Nouveau ! » (rendu TUTO-4)', () => {
  it('chaque carte : titre, 3 lignes numérotées, bouton d’un mot, croix', () => {
    for (const c of NOUVEAUTES) {
      const h = renderToStaticMarkup(<CarteNouveau id={c.id} onBouton={rien} onFermer={rien} />);
      expect(h).toContain(html(c.titre));
      c.lignes.forEach((l, i) => {
        expect(h).toContain(`${i + 1}.</span>`);
        expect(h).toContain(html(l));
      });
      expect(c.bouton.split(' ')).toHaveLength(1);
      expect(h).toContain(`>${c.bouton}</button>`);
      expect(h).toContain(`aria-label="${TEXTES_TUTO.nouveau.fermer}"`);
    }
  });
});

describe('guide de Piquou (rendu TUTO-5)', () => {
  const xp = (n: number) => NIVEAUX.find((x) => x.niveau === n)!.xp;

  it('8 tuiles d’un mot ; celles d’un niveau pas atteint sont grisées, cadenas et « Niv. N »', () => {
    const niveau = CACHE_CACHE.niveauDeblocage;
    const h = renderToStaticMarkup(
      <GuidePiquou niveau={niveau} onFermer={rien} onMontre={rien} onRevoir={rien} />,
    );
    expect(h.match(/class="bouton tuile-guide/g)).toHaveLength(GUIDE.length);
    for (const t of GUIDE) {
      expect(h).toContain(`data-tuile="${t.id}"`);
      const verrou = niveau < t.niveau;
      // Le nom lu = le texte vu (« Copains Niv. 5 ») : règle axe label-content-name-mismatch.
      const tuile =
        new RegExp(`<button[^>]*data-tuile="${t.id}"[^>]*>.*?</button>`).exec(h)?.[0] ?? '';
      expect(tuile).not.toContain('aria-label');
      if (verrou) {
        expect(tuile).toContain('verrouillee');
        expect(tuile).toContain(`Niv. ${t.niveau}`);
      } else expect(tuile).not.toContain('Niv.');
    }
    expect(h).toContain(`>${TEXTES_TUTO.guide.revoir}</button>`);
    expect(h).toContain(`aria-label="${TEXTES_TUTO.guide.fermer}"`);
    expect(niveauDe(xp(niveau)).niveau).toBe(niveau);
  });

  it('carte de Piquou : bouton « Guide » ; Réglages : bouton « Tuto »', () => {
    const f = fermeDuMarche();
    const piquou = renderToStaticMarkup(
      <CartePiquou
        onFermer={rien}
        niveau={niveauDe(f.xp)}
        quete={null}
        journal={[]}
        onRecompense={rien}
        conseil=""
        onGuide={rien}
      />,
    );
    expect(piquou).toContain(`${TEXTES_TUTO.guide.bouton}</span></button>`);
    const reglages = renderToStaticMarkup(
      <Reglages
        onFermer={rien}
        mouvementReduit={false}
        imposeParSysteme={false}
        onMouvementReduit={rien}
        effets={1}
        onEffets={rien}
        volumeMusique={1}
        onVolumeMusique={rien}
        onBasculerEffets={() => {}}
        onBasculerMusique={() => {}}
        onMusique={() => {}}
        musique={null}
        onTuto={rien}
      />,
    );
    expect(reglages).toContain(`${TEXTES_TUTO.reglages}</button>`);
  });
});

describe('repères du doigt dans l’interface (data-tuto)', () => {
  it('le « + », le carnet, le foin et l’eau de la fiche', () => {
    const plus = renderToStaticMarkup(<MenuPlus ouvert onBasculer={rien} onEntree={rien} />);
    expect(plus).toContain('data-tuto="plus"');
    expect(plus).toContain('data-tuto="carnet"');
    const f = creerFerme(T0);
    const menu = renderToStaticMarkup(
      <MenuCochon
        ref={null}
        cochon={f.cochons[0]!}
        ferme={f}
        bebe={false}
        auNid={false}
        conseille={null}
        onNourrir={rien}
        onEau={rien}
        onCalin={rien}
        actions={actionsCochon(f, f.cochons[0]!.id)}
        onGarder={rien}
      />,
    );
    expect(menu).toContain('data-tuto="nourriture"');
    expect(menu).toContain('data-tuto="eau"');
  });
});

describe('branchement des actions du tuto', () => {
  /** Une ferme aux premiers pas finis, niveau du cache-cache, aucune carte vue. */
  const finie = (): Ferme => ({
    ...fermeDuMarche({
      xp: NIVEAUX.find((n) => n.niveau === CACHE_CACHE.niveauDeblocage)!.xp,
    }),
    tuto: { etape: 'fini', vus: [] },
  });

  it('« Jouer » de Chocolat : la carte de règles d’abord, tant qu’elle n’est pas vue', () => {
    const f = finie();
    expect(lancementCacheCache(f, false)).toEqual({ genre: 'carte' });
    expect(lancementCacheCache(f, true)).toEqual({ genre: 'partie', premiere: false });
    const vue = { ...f, tuto: { etape: 'fini' as const, vus: ['cacheCache' as const] } };
    expect(lancementCacheCache(vue, false)).toEqual({ genre: 'partie', premiere: false });
  });

  it('carte de règles, « Jouer » : `premiere` est lu AVANT tutoVu, la partie est guidée', () => {
    let f = finie();
    const faire = vi.fn((a: Action) => {
      f = agir(f, a, T0).ferme;
    });
    const suite = fermerCarteNouveau(f, { id: 'cacheCache', avantJeu: true }, true, faire, true);
    expect(faire).toHaveBeenCalledWith({ type: 'tutoVu', id: 'cacheCache' });
    expect(nouveauVu(f, 'cacheCache')).toBe(true);
    expect(suite).toEqual({ genre: 'cacheCache', premiere: true });
  });

  it('carte de règles, croix : rien ne part, la carte reviendra', () => {
    const faire = vi.fn();
    expect(
      fermerCarteNouveau(finie(), { id: 'cacheCache', avantJeu: true }, false, faire, true),
    ).toEqual({ genre: 'rien' });
    expect(faire).not.toHaveBeenCalled();
  });

  it('autres cartes : tutoVu, puis la course se lance ou le doigt montre l’objet', () => {
    const faire = vi.fn();
    expect(
      fermerCarteNouveau(finie(), { id: 'course', avantJeu: false }, true, faire, true),
    ).toEqual({ genre: 'course' });
    expect(faire).toHaveBeenLastCalledWith({ type: 'tutoVu', id: 'course' });
    expect(
      fermerCarteNouveau(finie(), { id: 'cabane', avantJeu: false }, false, faire, true),
    ).toEqual({ genre: 'doigt', cible: { genre: 'scene', nom: 'cabane' } });
    expect(
      fermerCarteNouveau(finie(), { id: 'perou', avantJeu: false }, true, faire, true),
    ).toEqual({ genre: 'rien' });
  });

  it('carnet ouvert pendant l’étape « carnet » : tutoSuivant ; sinon rien', () => {
    const f = creerFerme(T0);
    expect(actionOuvertureCarnet(f)).toBeNull();
    expect(actionOuvertureCarnet({ ...f, tuto: { etape: 'carnet', vus: [] } })).toEqual({
      type: 'tutoSuivant',
    });
  });

  it('nouvelle ferme : la bienvenue, puis Go mène à la caméra (game-core)', () => {
    const f = creerFerme(T0);
    expect(etapeTuto(f)?.id).toBe('bienvenue');
    const r = agir(f, { type: 'tutoSuivant' }, T0);
    expect(etapeTuto(r.ferme)?.id).toBe('camera');
  });
});

describe('typographie', () => {
  it('pas de « ? » ni de « ! » seul en début de ligne, « cache-cache » insécable', () => {
    expect(typo('Un petit tour du jeu ? Go !')).toBe('Un petit tour du jeu\u00a0? Go\u00a0!');
    expect(typo('cache-cache')).toBe('cache\u2011cache');
  });
});
