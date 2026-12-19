import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  CACHE_CACHE,
  ETAPES_TUTO,
  ETAPES_TUTO_IDS,
  GUIDE,
  GUIDE_TUILES_IDS,
  NEIGE,
  NIVEAUX,
  NOMBRE_ETAPES_TUTO,
  NOUVEAUTES,
  NOUVEAUTES_IDS,
  TEXTES_CACHE_CACHE,
  TEXTES_TUTO,
  TUTO,
} from './index';

function chaines(o: unknown): string[] {
  if (typeof o === 'string') return [o];
  if (Array.isArray(o)) return o.flatMap(chaines);
  if (o && typeof o === 'object') return Object.values(o).flatMap(chaines);
  return [];
}

/** Tous les textes affichés du tuto (sans les ids ni les cibles). */
const tousLesTextes = [
  ...ETAPES_TUTO.flatMap((e) => [
    e.consigne,
    ...(e.suite ? [e.suite.consigne] : []),
    ...(e.attente ? [e.attente] : []),
    ...(e.bouton ? [e.bouton] : []),
  ]),
  ...NOUVEAUTES.flatMap((c) => [c.titre, ...c.lignes, c.bouton]),
  ...GUIDE.flatMap((t) => [t.nom, ...t.cartes.flatMap((c) => [c.titre, ...c.lignes])]),
  ...chaines(TEXTES_TUTO),
];

const unMot = /^[\p{L}-]+$/u;
const niveauDe = (id: string) => ACHATS.find((a) => a.id === id)!.niveau;

describe('tutoriel : premiers pas', () => {
  it('8 étapes dans l’ordre du contrat, achat dans l’étape 8', () => {
    expect(ETAPES_TUTO.map((e) => e.id)).toEqual([...ETAPES_TUTO_IDS]);
    expect(ETAPES_TUTO.map((e) => e.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 8]);
    expect(NOMBRE_ETAPES_TUTO).toBe(8);
    expect(new Set(ETAPES_TUTO.map((e) => e.id)).size).toBe(ETAPES_TUTO.length);
  });

  it('chaque étape sait ce qui la termine, et la caméra ne bloque jamais', () => {
    const camera = ETAPES_TUTO.find((e) => e.id === 'camera')!;
    expect(camera.bouton).toBe('OK');
    expect(camera.boutonApresMs).toBe(TUTO.cameraOkApresMs);
    expect(ETAPES_TUTO.find((e) => e.id === 'villageois')!.fin).toBe('confier');
    expect(ETAPES_TUTO.find((e) => e.id === 'achat')!.fin).toBe('acheter');
  });

  it('attend gentiment quand ce n’est pas encore possible', () => {
    for (const id of ['villageois', 'achat', 'carnet', 'nid'] as const)
      expect(ETAPES_TUTO.find((e) => e.id === id)!.attente).toBeTruthy();
    expect(ETAPES_TUTO.find((e) => e.id === 'villageois')!.attente).toBe(
      'Un visiteur arrive bientôt…',
    );
  });

  it('reprend les textes du contrat', () => {
    expect(TEXTES_TUTO.bienvenue.texte).toBe(
      'Salut, moi c’est Piquou ! Popcorn et Chocolat comptent sur toi.',
    );
    expect(TEXTES_TUTO.fin).toBe('Tu sais tout pour commencer. Touche-moi si tu as une question !');
    expect(TEXTES_TUTO.proposition.texte).toContain('Un petit tour du jeu ?');
    expect(TEXTES_TUTO.bandeau.compteur).toContain('{n}');
    expect(TEXTES_TUTO.bandeau.compteur).toContain('{total}');
  });
});

describe('tutoriel : cartes « Nouveau ! »', () => {
  it('les 11 ids du contrat, uniques', () => {
    expect(NOUVEAUTES.map((c) => c.id)).toEqual([...NOUVEAUTES_IDS]);
    expect(new Set(NOUVEAUTES_IDS).size).toBe(NOUVEAUTES_IDS.length);
  });

  it('les niveaux sont lus dans les tables existantes', () => {
    const d = (id: string) => NOUVEAUTES.find((c) => c.id === id)!.declencheur;
    expect(d('cacheCache')).toEqual({ genre: 'niveau', niveau: CACHE_CACHE.niveauDeblocage });
    expect(d('cabane')).toEqual({ genre: 'niveau', niveau: niveauDe('cabane') });
    expect(d('construire')).toEqual({ genre: 'niveau', niveau: niveauDe('cachetteMaison') });
    expect(d('jardin')).toEqual({ genre: 'niveau', niveau: niveauDe('enclos') });
    expect(d('potager')).toEqual({ genre: 'niveau', niveau: niveauDe('potager') });
    expect(d('verger')).toEqual({ genre: 'niveau', niveau: niveauDe('verger') });
    expect(d('neige')).toEqual({ genre: 'niveau', niveau: NEIGE.niveauDeblocage });
    expect(d('envie').genre).toBe('envie');
    expect(d('copains').genre).toBe('ami');
    expect(d('perou').genre).toBe('fatigue');
    expect(d('course')).toMatchObject({ genre: 'objet', objet: 'course' });
    const max = NIVEAUX[NIVEAUX.length - 1]!.niveau;
    for (const c of NOUVEAUTES) {
      const n = 'niveau' in c.declencheur ? c.declencheur.niveau : undefined;
      if (n !== undefined) expect(n).toBeGreaterThanOrEqual(1);
      if (n !== undefined) expect(n).toBeLessThanOrEqual(max);
    }
  });

  it('3 lignes courtes et un bouton d’un mot (Jouer, Voir ou OK)', () => {
    for (const c of NOUVEAUTES) {
      expect(c.lignes).toHaveLength(3);
      for (const l of c.lignes) expect(l.length).toBeLessThanOrEqual(45);
      expect(c.titre.length).toBeLessThanOrEqual(40);
      expect(['Jouer', 'Voir', 'OK']).toContain(c.bouton);
    }
  });

  it('la carte du cache-cache est la carte de règles du contrat, avant la 1re partie', () => {
    const cc = NOUVEAUTES.find((c) => c.id === 'cacheCache')!;
    expect(cc.lignes).toEqual([
      'Chocolat se cache.',
      'Touche les cachettes.',
      'Bloqué ? Une carotte !',
    ]);
    expect(cc.bouton).toBe('Jouer');
    expect(cc.avantJeu).toBe(true);
    expect(NOUVEAUTES.filter((c) => c.avantJeu)).toHaveLength(1);
  });

  it('le Pérou reste un choix', () => {
    const p = NOUVEAUTES.find((c) => c.id === 'perou')!;
    expect(p.lignes.join(' ')).toMatch(/choisis/);
  });
});

describe('tutoriel : guide de Piquou', () => {
  it('8 tuiles d’un mot, ids uniques, dans l’ordre du rendu', () => {
    expect(GUIDE.map((t) => t.id)).toEqual([...GUIDE_TUILES_IDS]);
    expect(GUIDE.map((t) => t.nom)).toEqual([
      'Soigner',
      'Bébés',
      'Villageois',
      'Construire',
      'Cache-cache',
      'Course',
      'Copains',
      'Mondes',
    ]);
    for (const t of GUIDE) expect(t.nom).toMatch(unMot);
  });

  it('chaque tuile a 2 ou 3 cartes de 1 à 3 lignes courtes', () => {
    for (const t of GUIDE) {
      expect(t.cartes.length).toBeGreaterThanOrEqual(2);
      expect(t.cartes.length).toBeLessThanOrEqual(3);
      for (const c of t.cartes) {
        expect(c.titre.length).toBeLessThanOrEqual(30);
        expect(c.lignes.length).toBeGreaterThanOrEqual(1);
        expect(c.lignes.length).toBeLessThanOrEqual(3);
        for (const l of c.lignes) expect(l.length).toBeLessThanOrEqual(45);
      }
    }
  });

  it('les niveaux des tuiles suivent les cartes « Nouveau ! »', () => {
    const n = (id: string) => GUIDE.find((t) => t.id === id)!.niveau;
    expect(n('soigner')).toBe(1);
    expect(n('cacheCache')).toBe(CACHE_CACHE.niveauDeblocage);
    expect(n('construire')).toBe(niveauDe('cachetteMaison'));
    expect(n('copains')).toBe(niveauDe('enclos'));
    expect(n('mondes')).toBe(NEIGE.niveauDeblocage);
  });

  it('la tuile cache-cache reprend la carte de règles', () => {
    const t = GUIDE.find((x) => x.id === 'cacheCache')!;
    expect(t.cartes[0]!.lignes).toEqual(NOUVEAUTES.find((c) => c.id === 'cacheCache')!.lignes);
  });
});

describe('tutoriel : textes', () => {
  it('aucun texte vide, messages de 70 caractères au plus', () => {
    for (const s of tousLesTextes) {
      expect(s.trim().length).toBeGreaterThan(0);
      expect(s.length).toBeLessThanOrEqual(70);
    }
  });

  it('boutons d’un seul mot', () => {
    const boutons = [
      TEXTES_TUTO.bienvenue.go,
      TEXTES_TUTO.bienvenue.passer,
      TEXTES_TUTO.proposition.go,
      TEXTES_TUTO.proposition.non,
      TEXTES_TUTO.bandeau.passer,
      TEXTES_TUTO.guide.bouton,
      TEXTES_TUTO.guide.montre,
      TEXTES_TUTO.guide.fermer,
      TEXTES_TUTO.guide.retour,
      TEXTES_TUTO.reglages,
      ...NOUVEAUTES.map((c) => c.bouton),
      ...ETAPES_TUTO.flatMap((e) => (e.bouton ? [e.bouton] : [])),
    ];
    for (const b of boutons) expect(b).toMatch(unMot);
  });

  it('jamais « vendre » (on confie), jamais de punition', () => {
    for (const s of [...tousLesTextes, ...chaines(TEXTES_CACHE_CACHE)]) {
      expect(s).not.toMatch(/vend/i);
      expect(s).not.toMatch(/perdu |échec|game over|mourir|mort/i);
    }
  });

  it('les nouveaux textes du cache-cache restent sans émoji système', () => {
    expect(TEXTES_CACHE_CACHE.bandeaux.carotteGuidee).toBe('Touche une carotte : indice !');
    expect(TEXTES_CACHE_CACHE.bandeaux.demo).toBe('Regarde bien où elle va…');
  });

  it('réglages du tuto : durées entières et positives', () => {
    for (const v of Object.values(TUTO)) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThan(0);
    }
  });
});
