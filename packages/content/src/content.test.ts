import { describe, expect, it } from 'vitest';
import {
  CARTES_POSTALES,
  DUO_DEPART,
  HEROS,
  MINI_DEFIS,
  NOMS_BEBES,
  NOURRITURES,
  ORIGINES,
  PEROU,
  RARETES,
  RECETTES,
  REGLES_NOM,
  REPRODUCTION,
  SEXES,
  SOINS,
  TEXTES,
  TYPES,
} from './index';

it('les quatre héros sont là, chacun dans son monde', () => {
  expect(HEROS.map((h) => h.nom)).toEqual(['Mimou', 'Poupi', 'Popcorn', 'Chocolat']);
  expect(new Set(HEROS.map((h) => h.monde)).size).toBe(4);
});

it('les quatre nourritures du fils de Fabio, aux identifiants uniques', () => {
  expect(NOURRITURES.map((n) => n.id)).toEqual([
    'foin',
    'legumes',
    'granules',
    'champignons-exotiques',
  ]);
  expect(new Set(NOURRITURES.map((n) => n.id)).size).toBe(NOURRITURES.length);
});

it('les champignons exotiques rendent plus heureux que tout le reste', () => {
  const champi = NOURRITURES.find((n) => n.id === 'champignons-exotiques')!;
  expect(champi.rare).toBe(true);
  for (const n of NOURRITURES) if (n !== champi) expect(champi.bonheur).toBeGreaterThan(n.bonheur);
});

it('les poids de la satisfaction font 1', () => {
  const total = Object.values(SOINS.poids).reduce((a, b) => a + b, 0);
  expect(total).toBeCloseTo(1, 10);
});

it('le temps seul ne rend jamais triste : le plancher garde au moins « bof »', () => {
  expect(SOINS.plancher).toBeGreaterThanOrEqual(SOINS.humeur.bof);
});

it('les textes sont courts (70 caractères au plus)', () => {
  const tous = [
    ...Object.values(TEXTES.cactus),
    ...Object.values(TEXTES.reactions),
    ...chaines(TEXTES.reproduction),
    ...chaines(TEXTES.carnet),
    ...chaines(TEXTES.miniDefis),
    ...chaines(TEXTES.absence),
    ...CARTES_POSTALES.map((c) => c.texte),
  ];
  for (const t of tous) expect(t.length).toBeLessThanOrEqual(70);
});

describe('J2+ : Pérou et cartes postales', () => {
  it('la carte arrive 1 h après le départ, avec un champignon', () => {
    expect(PEROU.carteApresMinutes).toBe(60);
    expect(PEROU.champignonsParCarte).toBe(1);
  });
  it('les cartes ont des ids uniques, un lieu court et un texte avec le nom du voyageur', () => {
    expect(CARTES_POSTALES.length).toBeGreaterThanOrEqual(6);
    expect(new Set(CARTES_POSTALES.map((c) => c.id)).size).toBe(CARTES_POSTALES.length);
    for (const c of CARTES_POSTALES) {
      expect(c.lieu.length).toBeLessThanOrEqual(30);
      expect(c.texte).toContain('{nom}');
      expect(c.couleur).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it('le texte du départ ne promet plus une carte qui n’existe pas : il dit quand', () => {
    expect(TEXTES.reproduction.perou).toMatch(/1 h/);
  });
});

/** Toutes les chaînes d'un objet, même imbriquées. */
function chaines(o: object): string[] {
  return Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : chaines(v as object)));
}

it('les libellés d’interface sont non vides et courts (30 caractères au plus)', () => {
  const tous = chaines(TEXTES.interface);
  expect(tous.length).toBeGreaterThan(20);
  for (const t of tous) {
    expect(t.trim().length).toBeGreaterThan(0);
    expect(t.length).toBeLessThanOrEqual(30);
  }
});

it('les noms accessibles utilisés par les parcours e2e ne changent pas', () => {
  const i = TEXTES.interface;
  expect(i.cactus).toBe('Le cactus');
  expect(i.reaction).toBe('Réaction');
  expect(i.scene).toBe('Prairie de Popcorn et Chocolat');
  expect(i.choixCochon).toBe('Choisis un cochon d’Inde');
  expect(i.jauges.satiete.replace('{nom}', 'Mimou')).toBe('Satiété de Mimou');
  expect(i.jauges.cabane).toBe('Propreté de la cabane');
  expect(i.titresJauges.satiete).toBe('Ventre');
});

it('Popcorn et Chocolat sont le duo de départ, un mâle et une femelle', () => {
  expect(DUO_DEPART).toEqual(['popcorn', 'chocolat']);
  const sexe = (id: string) => HEROS.find((h) => h.id === id)!.sexe;
  expect(sexe('popcorn')).toBe('male');
  expect(sexe('chocolat')).toBe('femelle');
  expect(TEXTES.cactus.bienvenue).toContain('Bonjour ! Je suis Piquou le cactus');
  expect(TEXTES.cactus.bienvenue).toContain('Popcorn et Chocolat');
  expect(TEXTES.cactus.retour).toMatch(/^Re-bonjour ! Popcorn et Chocolat t.attendaient/);
});

it('deux sexes, avec leur symbole', () => {
  expect(SEXES.map((s) => `${s.libelle} ${s.symbole}`)).toEqual(['Mâle ♂', 'Femelle ♀']);
});

describe('raretés', () => {
  it('cinq raretés dont les chances font 100 %', () => {
    expect(RARETES.map((r) => r.id)).toEqual([
      'commun',
      'peu-commun',
      'rare',
      'epique',
      'legendaire',
    ]);
    const total = RARETES.reduce((a, r) => a + r.chance, 0);
    expect(total).toBeCloseTo(100, 10);
  });

  it('de plus en plus rares, couleurs douces (jamais de blanc pur)', () => {
    for (let i = 1; i < RARETES.length; i++)
      expect(RARETES[i]!.chance).toBeLessThan(RARETES[i - 1]!.chance);
    for (const r of RARETES) {
      expect(r.couleur).toMatch(/^#[0-9a-f]{6}$/);
      expect(r.couleur).not.toBe('#ffffff');
    }
  });

  it('le peu commun au hasard de l’héritage dépasse la surprise rare (peu commun > rare)', () => {
    const rare = RARETES.find((r) => r.id === 'rare')!;
    expect(REPRODUCTION.heritage.chancePeuCommun).toBeGreaterThan(rare.chance);
  });

  it('les surprises (rare et plus) restent sous le plafond, même avec tous les bonus', () => {
    const surprise = RARETES.filter((r) => r.surprise).reduce((a, r) => a + r.chance, 0);
    const max =
      surprise *
      REPRODUCTION.tresContent.multiplicateurSurprise *
      REPRODUCTION.miniDefiReussi.multiplicateurSurprise;
    expect(max).toBeLessThanOrEqual(REPRODUCTION.plafondSurprise);
  });
});

describe('types du carnet', () => {
  const ids = TYPES.map((t) => t.id);
  const type = (id: string) => TYPES.find((t) => t.id === id)!;

  it('identifiants uniques, raretés, origines et nourritures connues', () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TYPES) {
      expect(RARETES.some((r) => r.id === t.rarete)).toBe(true);
      expect(ORIGINES[t.origine]).toBeDefined();
      expect(NOURRITURES.some((n) => n.id === t.nourriturePreferee)).toBe(true);
      expect(t.particularite.length).toBeLessThanOrEqual(70);
      expect(t.visuel.robes.length).toBeGreaterThan(0);
      expect(t.visuel.duvet).toBeGreaterThanOrEqual(0);
      expect(t.visuel.duvet).toBeLessThanOrEqual(1);
      expect(t.visuel.description.length).toBeGreaterThan(20);
      for (const c of t.visuel.teintes) {
        expect(c).toMatch(/^#[0-9a-f]{6}$/);
        expect(c).not.toBe('#ffffff');
      }
    }
  });

  it('6 à 8 vraies races communes ou peu communes, de la prairie', () => {
    const vraies = TYPES.filter(
      (t) => t.source === 'naissance' && (t.rarete === 'commun' || t.rarete === 'peu-commun'),
    );
    expect(vraies.length).toBeGreaterThanOrEqual(6);
    expect(vraies.length).toBeLessThanOrEqual(8);
    for (const t of vraies) expect(t.origine).toBe('prairie');
  });

  it('Skinny est rare et presque nu, Doré est légendaire', () => {
    expect(type('skinny').rarete).toBe('rare');
    expect(type('skinny').visuel.duvet).toBeLessThan(0.1);
    expect(type('dore').rarete).toBe('legendaire');
    expect(type('dore').obtenable).toBe(true);
  });

  it('les héros : Popcorn et Chocolat au départ, Mimou et Poupi à trouver plus tard', () => {
    for (const id of DUO_DEPART) {
      expect(type(id).source).toBe('depart');
      expect(type(id).rarete).toBe('legendaire');
      expect(type(id).pageDoree).toBe(true);
    }
    expect(type('popcorn').heritage).toBe('americain');
    expect(type('chocolat').heritage).toBe('abyssin');
    expect(type('mimou').origine).toBe('volcan');
    expect(type('poupi').origine).toBe('neige');
    for (const id of ['mimou', 'poupi', 'givre', 'braise', 'comete', 'liane'])
      expect(type(id).obtenable).toBe(false);
    for (const id of ['givre', 'braise', 'comete', 'liane']) expect(type(id).rarete).toBe('epique');
  });

  it('chaque héros de HEROS a sa page, dans son monde', () => {
    for (const h of HEROS) expect(type(h.id).origine).toBe(h.monde);
  });

  it('une race d’héritage est une vraie race qui peut naître (Poupi et Mimou : le sauvage de leur monde)', () => {
    const duMonde = ['poupi', 'mimou'];
    for (const t of TYPES.filter((x) => x.heritage && !duMonde.includes(x.id)))
      expect(type(t.heritage!).source, t.id).toBe('naissance');
    expect(type('poupi').heritage).toBe('givre');
    expect(type('mimou').heritage).toBe('braise');
  });

  it('chaque type obtenable par naissance a un chemin : héritage, recette, autre commun ou surprise', () => {
    const departs = TYPES.filter((t) => t.source === 'depart').map((t) => t.heritage);
    for (const t of TYPES.filter((x) => x.source === 'naissance' && x.obtenable)) {
      const chemin =
        departs.includes(t.id) ||
        RECETTES.some((r) => r.resultat === t.id) ||
        t.rarete === 'commun' ||
        RARETES.find((r) => r.id === t.rarete)!.surprise;
      expect(chemin, t.id).toBe(true);
    }
  });
});

describe('recettes', () => {
  const type = (id: string) => TYPES.find((t) => t.id === id);

  /** Les secrets de la Prairie (ceux des hybrides : hybrides.test.ts). */
  const PRAIRIE = RECETTES.filter((r) => type(r.resultat)?.source !== 'hybride');

  it('3 ou 4 recettes de la Prairie, entre types existants qui peuvent naître, chances entre 0 et 100', () => {
    expect(PRAIRIE.length).toBeGreaterThanOrEqual(3);
    expect(PRAIRIE.length).toBeLessThanOrEqual(4);
    for (const r of PRAIRIE) {
      for (const p of r.parents) expect(type(p)?.source).toBe('naissance');
      expect(type(r.resultat)?.obtenable).toBe(true);
      expect(r.parents[0]).not.toBe(r.parents[1]);
      expect(r.chance).toBeGreaterThan(0);
      expect(r.chance).toBeLessThan(100);
    }
  });

  it('pas deux recettes pour le même couple', () => {
    const couples = RECETTES.map((r) => [...r.parents].sort().join('×'));
    expect(new Set(couples).size).toBe(couples.length);
  });

  it('Popcorn × Chocolat (Américain × Abyssin) ouvre une recette dès la première portée', () => {
    const couple = ['americain', 'abyssin'].sort().join('×');
    expect(RECETTES.some((r) => [...r.parents].sort().join('×') === couple)).toBe(true);
  });
});

describe('reproduction', () => {
  it('on voit une naissance pendant la séance, et les bébés grandissent plus lentement', () => {
    expect(REPRODUCTION.gestationMinutes).toBeLessThanOrEqual(5);
    expect(REPRODUCTION.gestationMinutes).toBeLessThan(REPRODUCTION.adulteMinutes);
    expect(REPRODUCTION.adulteMinutes).toBeLessThanOrEqual(30);
    expect(REPRODUCTION.pauseMinutes).toBeLessThan(REPRODUCTION.adulteMinutes);
  });

  it('le nid invite d’abord les cochons d’Inde câlinés il y a moins de 10 min', () => {
    expect(REPRODUCTION.invitationCalinMinutes).toBe(10);
  });

  it('il faut être content (même seuil que le visage 😊)', () => {
    expect(REPRODUCTION.seuilSatisfaction).toBe(SOINS.humeur.content);
    expect(REPRODUCTION.tresContent.seuil).toBeGreaterThan(SOINS.humeur.content);
    expect(REPRODUCTION.tresContent.seuil).toBeLessThanOrEqual(100);
  });

  it('portée de 1 à 3, chances qui font 100 %', () => {
    const total = REPRODUCTION.portee.reduce((a, p) => a + p.chance, 0);
    expect(total).toBe(100);
    expect(REPRODUCTION.portee.map((p) => p.bebes)).toEqual([1, 2, 3]);
    expect(REPRODUCTION.porteeMax).toBe(3);
  });

  it('la cabane accueille le duo et au moins une portée complète', () => {
    expect(REPRODUCTION.capaciteCabane).toBe(8);
    expect(REPRODUCTION.capaciteCabane).toBeGreaterThanOrEqual(
      DUO_DEPART.length + REPRODUCTION.porteeMax,
    );
  });

  it('les pourcentages sont entre 0 et 100', () => {
    const pourcents = [
      REPRODUCTION.miniDefiReussi.chanceBebeEnPlus,
      REPRODUCTION.heritage.chanceAutreCommun,
      REPRODUCTION.heritage.chancePeuCommun,
      REPRODUCTION.plafondSurprise,
    ];
    for (const p of pourcents) {
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThanOrEqual(100);
    }
    expect(REPRODUCTION.tailleBebe).toBeGreaterThan(0);
    expect(REPRODUCTION.tailleBebe).toBeLessThan(1);
  });
});

describe('mini-défis', () => {
  it('quelques secondes seulement, et faisables', () => {
    for (const d of Object.values(MINI_DEFIS)) {
      expect(d.dureeSecondes).toBeGreaterThanOrEqual(5);
      expect(d.dureeSecondes).toBeLessThanOrEqual(20);
    }
    expect(MINI_DEFIS.tri.erreursPermises).toBeLessThan(MINI_DEFIS.tri.legumes / 2);
  });

  it('biberon : trait au hasard dans le biberon, lait qui accélère, fenêtre jouable', () => {
    const b = MINI_DEFIS.biberon;
    expect(b.traitMin).toBeGreaterThan(b.tolerance);
    expect(b.traitMin).toBeLessThan(b.traitMax);
    expect(b.traitMax + b.tolerance).toBeLessThan(1);
    expect(b.trait).toBeGreaterThanOrEqual(b.traitMin);
    expect(b.trait).toBeLessThanOrEqual(b.traitMax);
    expect(b.tolerance).toBeGreaterThanOrEqual(0.03);
    expect(b.tolerance).toBeLessThanOrEqual(0.08);
    expect(b.vitesseDebut).toBeGreaterThan(0);
    expect(b.vitesseFin).toBeGreaterThan(b.vitesseDebut);
    // Vitesse linéaire selon le niveau n : v = a + k n, d'où t(n) = ln((a + k n) / a) / k.
    const a = b.vitesseDebut;
    const k = b.vitesseFin - b.vitesseDebut;
    const tempsJusqua = (n: number) => Math.log((a + k * n) / a) / k;
    // Le trait le plus haut s'atteint bien avant la fin du temps.
    expect(tempsJusqua(b.traitMax)).toBeLessThan(b.dureeSecondes / 2);
    // Fenêtre « pile » au trait le plus haut : au moins 0,12 s (faisable au doigt).
    expect(
      tempsJusqua(b.traitMax + b.tolerance) - tempsJusqua(b.traitMax - b.tolerance),
    ).toBeGreaterThanOrEqual(0.12);
  });

  it('tri : tapis qui accélère, quelques pourris, tout tient dans le temps', () => {
    const t = MINI_DEFIS.tri;
    expect(t.erreursPermises).toBe(0);
    expect(t.pourris.min).toBeGreaterThanOrEqual(1);
    expect(t.pourris.min).toBeLessThanOrEqual(t.pourris.max);
    expect(t.pourris.max).toBeLessThan(t.legumes / 2);
    // Assez de place pour placer les pourris après les premiers légumes.
    expect(t.pourrisPasAvant + t.pourris.max).toBeLessThanOrEqual(t.legumes);
    // Toujours au moins une carotte et une salade.
    expect(t.legumes - t.pourris.max).toBeGreaterThanOrEqual(2);
    expect(t.tempsDescenteFin).toBeGreaterThan(0);
    expect(t.tempsDescenteFin).toBeLessThan(t.tempsDescenteDebut);
    // Descentes successives (en ligne droite) : leur somme ne dépasse pas la durée.
    const somme = ((t.tempsDescenteDebut + t.tempsDescenteFin) / 2) * t.legumes;
    expect(somme).toBeLessThanOrEqual(t.dureeSecondes + 1e-9);
  });

  it('les textes du tri parlent de la poubelle', () => {
    expect(TEXTES.miniDefis.tri.consigne).toContain('poubelle');
    expect(TEXTES.miniDefis.ecran.centre).toBe('Poubelle');
    expect(TEXTES.miniDefis.biberon.consigne.length).toBeLessThanOrEqual(70);
    expect(TEXTES.miniDefis.tri.consigne.length).toBeLessThanOrEqual(70);
  });

  it('chaque mini-défi a son titre, sa consigne et ses deux fins', () => {
    for (const id of Object.keys(MINI_DEFIS) as (keyof typeof MINI_DEFIS)[]) {
      const t = TEXTES.miniDefis[id];
      expect(t.titre.length).toBeLessThanOrEqual(30);
      for (const s of [t.consigne, t.reussi, t.rate]) expect(s.length).toBeGreaterThan(0);
      // Depuis le 12/12 : raté = on rejoue, le nid n'est jamais « prêt quand même ».
      expect(t.rate).toContain('Rejoue');
      expect(t.rate).not.toMatch(/quand même/);
      expect(t.rate.length).toBeLessThanOrEqual(70);
    }
  });

  it('un raté propose « Rejouer » ou « Passer » (un seul mot), et Piquou encourage', () => {
    expect(TEXTES.miniDefis.rejouer).toBe('Rejouer');
    expect(TEXTES.miniDefis.ecran.passer).toBe('Passer');
    expect(TEXTES.reproduction.nidPasReussi).toMatch(/défi/);
    expect(TEXTES.reproduction.nidPasReussi.length).toBeLessThanOrEqual(70);
  });
});

describe('noms des bébés', () => {
  it('une quarantaine de noms uniques, courts, en lettres seulement', () => {
    expect(NOMS_BEBES.length).toBeGreaterThanOrEqual(35);
    expect(new Set(NOMS_BEBES.map((n) => n.toLowerCase())).size).toBe(NOMS_BEBES.length);
    for (const n of NOMS_BEBES) {
      expect(n.length).toBeGreaterThanOrEqual(REGLES_NOM.longueurMin);
      expect(n.length).toBeLessThanOrEqual(REGLES_NOM.longueurMax);
      expect(n).toMatch(REGLES_NOM.motif);
    }
  });

  it('jamais le nom d’un héros ni de Piquou', () => {
    const reserves = REGLES_NOM.reserves.map((n) => n.toLowerCase());
    for (const h of HEROS) expect(reserves).toContain(h.nom.toLowerCase());
    expect(reserves).toContain(TEXTES.nomCactus.toLowerCase());
    for (const n of NOMS_BEBES) expect(reserves).not.toContain(n.toLowerCase());
  });

  it('le motif refuse chiffres, espaces et signes', () => {
    for (const n of ['Bob2', 'Mi mi', 'Zut!', '']) expect(n).not.toMatch(REGLES_NOM.motif);
    expect('Cacahuète').toMatch(REGLES_NOM.motif);
  });
});

it('les textes de naissance et du nid gardent leurs modèles', () => {
  const r = TEXTES.reproduction;
  expect(r.nidSieste).toContain('{n}');
  expect(r.naissancePlusieurs).toContain('{n}');
  expect(r.naissanceUn).toContain('{nom}');
  expect(r.installation).toBe('{a} et {b} font la sieste au nid 💤');
  for (const t of [r.naissanceUn, r.naissancePlusieurs]) expect(t).toMatch(/^Surprise dans le nid/);
  expect(TEXTES.interface.completion).toContain('{n}');
  expect(TEXTES.carnet.nouvellePage).toContain('{type}');
  expect(TEXTES.interface.recettes).toBe('Secrets');
  expect(TEXTES.reproduction.perouQuestion).toContain('Bon voyage !');
});

it('la raison « pas de copains possibles » reste neutre', () => {
  const t = TEXTES.reproduction.attentePasDeCopains.toLowerCase();
  expect(t).toContain('copains');
  for (const mot of ['famille', 'frère', 'sœur', 'parent', 'mâle', 'femelle', 'sexe'])
    expect(t).not.toContain(mot);
});

it('aucun texte du jeu ne parle de couple, de sexe, de partenaire, de recette, ni de 💞', () => {
  // On vérifie les phrases et libellés (les émojis sont à part).
  const libelles = Object.entries(TEXTES.interface)
    .filter(([cle]) => cle !== 'emojis' && cle !== 'animations')
    .map(([, v]) => v);
  const tous = [
    ...chaines(TEXTES.cactus),
    ...chaines(TEXTES.reactions),
    ...chaines(TEXTES.reproduction),
    ...chaines(TEXTES.carnet),
    ...chaines(TEXTES.miniDefis),
    ...chaines(libelles),
  ];
  expect(tous).toContain(TEXTES.interface.recettes);
  for (const t of tous) expect(t).not.toMatch(/couple|sexe|partenaire|recette|💞/i);
});

it('l’aide de Piquou explique le nid douillet, sans mot de couple', () => {
  const nid = TEXTES.aide.gestes.find((g) => g.texte.includes('nid'));
  expect(nid?.texte).toMatch(/préparer/);
  expect(nid?.texte).toMatch(/câlinés/);
  expect(TEXTES.reproduction.nidPlat).toMatch(/câlinés/);
  expect(TEXTES.cactus.triste).not.toMatch(/💕|💞/);
});
