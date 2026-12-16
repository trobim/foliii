import { describe, expect, it } from 'vitest';
import {
  AMIS,
  DUO_DEPART,
  EMOJIS_AMIS,
  EMPLACEMENTS_VERGER,
  ENVIES,
  LEGUMES,
  MARCHE,
  PARCELLES_POTAGER,
  QUETES,
  REPRODUCTION,
  TEXTES_AMIS,
  TYPES,
  VERGER,
  XP,
} from './index';

function chaines(o: object): string[] {
  return Object.values(o).flatMap((v) =>
    typeof v === 'string' ? [v] : typeof v === 'object' && v ? chaines(v) : [],
  );
}

const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}|️/u;

describe('réglages des copains (J5)', () => {
  it('suivent le contrat J5', () => {
    expect(AMIS).toMatchObject({
      maxAmis: 30,
      demandesParJour: 10,
      recherchesParJour: 20,
      cadeauxParJour: 1,
      emojisParJour: 30,
      fuseau: 'Europe/Zurich',
      releveSecondes: 60,
    });
    expect(EMOJIS_AMIS).toEqual(['coeur', 'bravo', 'rire', 'waouh', 'cochon', 'champignon']);
  });

  it('assez de recherches de pseudo pour toutes les demandes du jour, mais pas une rafale', () => {
    expect(Number.isInteger(AMIS.recherchesParJour)).toBe(true);
    expect(AMIS.recherchesParJour).toBeGreaterThanOrEqual(AMIS.demandesParJour);
    expect(AMIS.recherchesParJour).toBeLessThanOrEqual(50);
  });

  it('le fuseau est reconnu par Intl', () => {
    expect(() => new Intl.DateTimeFormat('fr-CH', { timeZone: AMIS.fuseau })).not.toThrow();
  });

  it('les plafonds sont des entiers positifs', () => {
    for (const v of Object.values(AMIS.plafonds)) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThan(0);
    }
  });

  it("plafond d'XP : au-dessus de la borne théorique et ×2 le meilleur champion simulé", () => {
    // Tout au plus vite pendant une heure : villageois et envies au plus court, portée maximale
    // à chaque gestation, toutes les quêtes. Aucun joueur honnête ne peut faire mieux.
    const borne =
      (60 / MARCHE.arriveeMinutes.min) * XP.vente +
      (60 / ENVIES.intervalleMinutes.min) * XP.envie +
      (60 / REPRODUCTION.gestationMinutes) * REPRODUCTION.porteeMax * XP.naissance +
      QUETES.length * XP.quete +
      // Potager : toutes les parcelles en légume le plus rapide, replantées dès qu'il est prêt.
      PARCELLES_POTAGER.length *
        (60 / Math.min(...LEGUMES.map((l) => l.pousseMinutes))) *
        (XP.plantation + XP.recolte) +
      // Verger : chaque arbre planté, puis tous ses fruits en attente cueillis dans l'heure.
      EMPLACEMENTS_VERGER.length * (XP.plantation + VERGER.fruitsMaxParArbre * XP.recolte);
    expect(AMIS.plafonds.xpParHeure).toBeGreaterThanOrEqual(borne);
    // Meilleure heure du champion dans tools/simulateur/amis.ts (12/12, 2 000 parties) : 340.
    expect(AMIS.plafonds.xpParHeure).toBeGreaterThanOrEqual(2 * 340);
  });

  it('plafond du carnet : ×2 toutes les pages obtenables reçues en cadeau d’un coup', () => {
    const obtenables = TYPES.filter((t) => t.obtenable).length;
    const nouvelles = obtenables - DUO_DEPART.length;
    expect(AMIS.plafonds.carnetParHeure).toBeGreaterThanOrEqual(2 * nouvelles);
    // Meilleure heure du champion par les naissances (simulateur, 12/12) : 7 pages.
    expect(AMIS.plafonds.carnetParHeure).toBeGreaterThanOrEqual(2 * 7);
  });

  it('avance de départ généreuse : tout le carnet, et des heures de très bon jeu', () => {
    expect(AMIS.plafonds.carnetDepart).toBeGreaterThanOrEqual(TYPES.length);
    expect(AMIS.plafonds.xpDepart).toBeGreaterThanOrEqual(5 * 340);
  });
});

describe('textes des copains (J5)', () => {
  const tous = chaines(TEXTES_AMIS);

  it('sont tous non vides, courts et sans émoji système', () => {
    expect(tous.length).toBeGreaterThan(60);
    for (const t of tous) {
      expect(t.trim(), t).not.toBe('');
      expect(t.length, t).toBeLessThanOrEqual(70);
      expect(t, t).not.toMatch(emoji);
    }
  });

  it('boutons, onglets et tris tiennent en un seul mot', () => {
    const mots = [
      ...chaines(TEXTES_AMIS.boutons),
      ...chaines(TEXTES_AMIS.onglets),
      ...chaines(TEXTES_AMIS.tris),
    ];
    for (const b of mots) expect(b, b).toMatch(/^[\p{L}’]+$/u);
  });

  it('les mots demandés par le contrat sont là', () => {
    const b = TEXTES_AMIS.boutons;
    expect([
      b.visiter,
      b.offrir,
      b.ouvrir,
      b.ajouter,
      b.oui,
      b.non,
      b.retirer,
      b.retour,
      b.compte,
    ]).toEqual([
      'Visiter',
      'Offrir',
      'Ouvrir',
      'Ajouter',
      'Oui',
      'Non',
      'Retirer',
      'Retour',
      'Compte',
    ]);
    expect(TEXTES_AMIS.onglets).toEqual({ amis: 'Amis', boite: 'Boîte', top: 'Top' });
    expect(TEXTES_AMIS.tris).toEqual({ niveau: 'Niveau', carnet: 'Carnet' });
  });

  it('reprennent les phrases exactes du contrat', () => {
    const fill = (t: string, v: Record<string, string>) =>
      t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? `{${k}}`);
    const lulu = { pseudo: 'Lulu', nom: 'Noisette' };
    expect(TEXTES_AMIS.boiteAuxLettres.sansCompte).toBe(
      'Crée un compte pour jouer avec tes copains !',
    );
    expect(TEXTES_AMIS.amis.champ).toBe('Pseudo de ton copain');
    expect(fill(TEXTES_AMIS.boite.cadeau, lulu)).toBe('Lulu t’offre Noisette !');
    expect(fill(TEXTES_AMIS.boite.demande, lulu)).toBe('Lulu veut être ton ami');
    expect(fill(TEXTES_AMIS.offrir.question, lulu)).toBe('Offrir Noisette à Lulu ?');
    expect(fill(TEXTES_AMIS.offrir.parti, lulu)).toBe('Noisette part chez Lulu !');
    expect(TEXTES_AMIS.offrir.dejaFait).toBe('Un cadeau par jour : reviens demain !');
    expect(TEXTES_AMIS.erreurs.cabanePleine).toBe('Fais de la place dans la cabane d’abord !');
    expect(fill(TEXTES_AMIS.fiche.cadeauDe, lulu)).toBe('Cadeau de Lulu');
    expect(fill(TEXTES_AMIS.visite.bandeau, lulu)).toBe('Chez Lulu');
  });

  it('chaque code d’erreur du contrat a son texte', () => {
    for (const code of [
      'pasAmis',
      'dejaAmis',
      'joueurInconnu',
      'tropDAmis',
      'tropDeDemandes',
      'cadeauDejaFait',
      'cadeauImpossible',
      'cabanePleine',
      'tropDEmojis',
    ])
      expect(TEXTES_AMIS.erreurs, code).toHaveProperty(code);
  });

  it('chaque refus de peutOffrir a son texte', () => {
    expect(Object.keys(TEXTES_AMIS.offrir.refus).sort()).toEqual(
      ['absent', 'adulte', 'garde', 'heros', 'nid'].sort(),
    );
  });

  it('chaque émoji dessiné a son nom accessible', () => {
    expect(Object.keys(TEXTES_AMIS.emojis)).toEqual([...EMOJIS_AMIS]);
  });

  it('les limites écrites dans les textes suivent AMIS', () => {
    expect(TEXTES_AMIS.erreurs.tropDAmis).toContain(`${AMIS.maxAmis} amis`);
    expect(TEXTES_AMIS.amis.compteur).toContain(`/${AMIS.maxAmis}`);
    expect(TEXTES_AMIS.erreurs.tropDeDemandes).toContain('demain');
    expect(TEXTES_AMIS.erreurs.tropDEmojis).toContain(`${AMIS.emojisParJour} dessins`);
    expect(AMIS.cadeauxParJour).toBe(1);
    expect(TEXTES_AMIS.erreurs.cadeauDejaFait).toContain('Un cadeau par jour');
  });

  it('seuls {pseudo}, {nom} et {n} servent de modèles', () => {
    for (const t of tous)
      for (const [, k] of t.matchAll(/\{(\w+)\}/g)) expect(['pseudo', 'nom', 'n'], t).toContain(k);
  });
});
