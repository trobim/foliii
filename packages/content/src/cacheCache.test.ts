import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  CACHE_CACHE,
  HEROS,
  MARCHE,
  NIDS,
  NIVEAUX,
  OBJETS_CACHETTES,
  OBJETS_DEPLACABLES,
  TEXTES_CACHE_CACHE,
  VISUEL_BOTTE_CACHE_CACHE,
} from './index';

function chaines(o: object): string[] {
  return Object.values(o).flatMap((v) =>
    typeof v === 'string' ? [v] : typeof v === 'object' && v ? chaines(v) : [],
  );
}

const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}|️/u;

describe('cache-cache avec Chocolat : chiffres', () => {
  it('suit le contrat (40 s, 3 carottes, 6 à 8 cachettes, 3 parties récompensées par jour)', () => {
    expect(CACHE_CACHE).toMatchObject({
      dureeRechercheMs: 40_000,
      indices: 3,
      cachettes: { min: 6, max: 8 },
      partiesRecompenseesParJour: 3,
    });
    expect(HEROS.some((h) => h.id === 'chocolat')).toBe(true);
  });

  it('a une démo courte et des durées entières et positives', () => {
    for (const ms of [
      CACHE_CACHE.dureeDemoMs,
      CACHE_CACHE.dureeRechercheMs,
      CACHE_CACHE.dureeIndiceCarotteMs,
      CACHE_CACHE.dureeIndiceAutoMs,
    ]) {
      expect(Number.isInteger(ms)).toBe(true);
      expect(ms).toBeGreaterThan(0);
    }
    expect(CACHE_CACHE.dureeDemoMs).toBeLessThanOrEqual(5000);
    expect(CACHE_CACHE.dureeIndiceCarotteMs).toBeLessThan(CACHE_CACHE.dureeRechercheMs);
  });

  it('suit le contrat du tutoriel : démo de 5 s avec 3-2-1, carotte guidée à 15 s', () => {
    expect(CACHE_CACHE.dureeDemoMs).toBe(5000);
    expect(CACHE_CACHE.compteAReboursMs).toBe(3000);
    expect(CACHE_CACHE.compteAReboursMs).toBeLessThanOrEqual(CACHE_CACHE.dureeDemoMs);
    expect(CACHE_CACHE.delaiCarotteGuideeMs).toBe(15_000);
    expect(CACHE_CACHE.delaiCarotteGuideeMs).toBeLessThan(CACHE_CACHE.dureeRechercheMs);
    expect(CACHE_CACHE.doigtPremierePartieMs).toBeGreaterThan(0);
    expect(CACHE_CACHE.doigtPremierePartieMs).toBeLessThan(CACHE_CACHE.delaiCarotteGuideeMs);
  });

  it('donne des indices automatiques de plus en plus rapprochés, tous pendant la recherche', () => {
    const t = CACHE_CACHE.indicesAutoMs;
    expect(t.length).toBeGreaterThanOrEqual(3);
    expect(t[0]).toBeGreaterThan(0);
    expect(t[t.length - 1]).toBeLessThan(CACHE_CACHE.dureeRechercheMs);
    const ecarts = t.slice(1).map((x, i) => x - t[i]!);
    for (const e of ecarts) expect(e).toBeGreaterThan(CACHE_CACHE.dureeIndiceAutoMs);
    for (let i = 1; i < ecarts.length; i++) expect(ecarts[i]).toBeLessThan(ecarts[i - 1]!);
  });

  it('se débloque à un niveau qui existe', () => {
    expect(NIVEAUX.some((n) => n.niveau === CACHE_CACHE.niveauDeblocage)).toBe(true);
    expect(CACHE_CACHE.niveauDeblocage).toBeGreaterThan(1);
  });

  it('rapporte un petit bonus : au plus un cochon commun bien confié par partie', () => {
    const { pieces, partiesRecompenseesParJour: n } = CACHE_CACHE;
    expect(Number.isInteger(pieces)).toBe(true);
    expect(pieces).toBeGreaterThan(0);
    const commun = MARCHE.prix.commun * (1 + MARCHE.bonusCommandePourcent / 100);
    expect(pieces).toBeLessThanOrEqual(commun);
    // 45 pièces par jour au plus : moins que l'abreuvoir (60), débloqué au même niveau.
    const abreuvoir = ACHATS.find((a) => a.id === 'abreuvoir')!;
    expect(abreuvoir.niveau).toBe(CACHE_CACHE.niveauDeblocage);
    expect(pieces * n).toBeLessThan(abreuvoir.prix);
    expect(CACHE_CACHE.xp).toBe(0);
  });

  it('ne cache Chocolat que dans de vrais objets de la ferme (jamais le nid ni Piquou)', () => {
    const ids = new Set(OBJETS_DEPLACABLES.map((o) => o.id));
    for (const id of OBJETS_CACHETTES) expect(ids.has(id)).toBe(true);
    expect(new Set(OBJETS_CACHETTES).size).toBe(OBJETS_CACHETTES.length);
    expect(OBJETS_CACHETTES).toContain('cabane');
    for (const exclu of [...NIDS, 'piquou', 'boite'] as const)
      expect(OBJETS_CACHETTES as readonly string[]).not.toContain(exclu);
    expect(CACHE_CACHE.cachettes.min).toBeLessThanOrEqual(CACHE_CACHE.cachettes.max);
    expect(CACHE_CACHE.cachettes.min).toBeGreaterThanOrEqual(2);
  });

  it('décrit la botte de paille temporaire', () => {
    expect(VISUEL_BOTTE_CACHE_CACHE.length).toBeGreaterThan(20);
  });
});

describe('cache-cache avec Chocolat : textes', () => {
  it('n’a aucun texte vide ni d’émoji système', () => {
    for (const s of chaines(TEXTES_CACHE_CACHE)) {
      expect(s.trim().length).toBeGreaterThan(0);
      expect(s).not.toMatch(emoji);
    }
  });

  it('a des boutons d’un seul mot, dont « Jouer » et « Rejouer »', () => {
    expect(TEXTES_CACHE_CACHE.boutons.jouer).toBe('Jouer');
    expect(TEXTES_CACHE_CACHE.boutons.rejouer).toBe('Rejouer');
    for (const b of Object.values(TEXTES_CACHE_CACHE.boutons)) expect(b).toMatch(/^\p{L}+$/u);
  });

  it('a des bandeaux courts et des messages de 60 caractères au plus', () => {
    expect(TEXTES_CACHE_CACHE.bandeaux).toEqual({
      demo: 'Regarde bien où elle va…',
      recherche: 'Où est Chocolat ? Touche un ?',
      carotteGuidee: 'Touche une carotte : indice !',
      trouvee: 'Trouvée !',
    });
    for (const s of Object.values(TEXTES_CACHE_CACHE.bandeaux))
      expect(s.length).toBeLessThanOrEqual(30);
    for (const s of chaines(TEXTES_CACHE_CACHE.fin)) expect(s.length).toBeLessThanOrEqual(60);
    for (const s of chaines(TEXTES_CACHE_CACHE.libelles)) expect(s.length).toBeLessThanOrEqual(30);
    expect(TEXTES_CACHE_CACHE.debloque.length).toBeLessThanOrEqual(70);
    expect(TEXTES_CACHE_CACHE.pasEncore.length).toBeLessThanOrEqual(70);
  });

  it('garde les modèles attendus ({n} des pièces et du niveau)', () => {
    expect(TEXTES_CACHE_CACHE.fin.gagne).toContain('{n}');
    expect(TEXTES_CACHE_CACHE.pasEncore).toContain('{n}');
    expect(TEXTES_CACHE_CACHE.libelles.carotte).toContain('{n}');
    expect(TEXTES_CACHE_CACHE.libelles.cachette).toContain('{nom}');
  });

  it('ne punit jamais : la fin ratée ne parle ni de perte ni d’échec', () => {
    expect(TEXTES_CACHE_CACHE.fin.rate).not.toMatch(/perdu|échec|nul|game over/i);
  });
});
