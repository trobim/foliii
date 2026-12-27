import { describe, expect, it } from 'vitest';
import {
  COMPTE,
  PSEUDOS_INTERDITS,
  PSEUDOS_INTERDITS_PARTOUT,
  TEXTES,
  TEXTES_COMPTE,
} from './index';

function chaines(o: object): string[] {
  return Object.values(o).flatMap((v) =>
    typeof v === 'string' ? [v] : typeof v === 'object' && v ? chaines(v) : [],
  );
}

const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}|️/u;

describe('textes du compte (J4)', () => {
  it('sont branchés dans TEXTES sous la clé compte', () => {
    expect(TEXTES.compte).toBe(TEXTES_COMPTE);
  });

  it('tous les boutons, onglets et humeurs tiennent en un seul mot', () => {
    const boutons = [
      ...chaines(TEXTES_COMPTE.boutons),
      ...chaines(TEXTES_COMPTE.onglets),
      ...chaines(TEXTES_COMPTE.avis.humeurs),
    ];
    expect(boutons.length).toBeGreaterThanOrEqual(15);
    for (const b of boutons) expect(b, b).toMatch(/^[\p{L}’]+$/u);
  });

  it('les boutons demandés par le contrat sont là', () => {
    const b = TEXTES_COMPTE.boutons;
    expect([b.compte, b.creer, b.entrer, b.avis, b.admin, b.envoyer]).toEqual([
      'Compte',
      'Créer',
      'Entrer',
      'Avis',
      'Admin',
      'Envoyer',
    ]);
    expect([b.garderCompte, b.garderAppareil, b.copier, b.fermer]).toEqual([
      'Compte',
      'Appareil',
      'Copier',
      'Fermer',
    ]);
  });

  it('aucun texte du compte ne contient d’émoji', () => {
    for (const t of chaines(TEXTES_COMPTE)) expect(t, t).not.toMatch(emoji);
  });

  it('phrases de 70 caractères au plus, libellés de 30 au plus', () => {
    for (const t of chaines(TEXTES_COMPTE)) expect(t.length, t).toBeLessThanOrEqual(70);
    for (const t of [
      ...chaines(TEXTES_COMPTE.boutons),
      ...chaines(TEXTES_COMPTE.champs),
      ...chaines(TEXTES_COMPTE.sauvegarde),
      ...chaines(TEXTES_COMPTE.admin.etats),
    ])
      expect(t.length, t).toBeLessThanOrEqual(30);
  });

  it('un texte pour chaque code d’erreur de l’API', () => {
    expect(Object.keys(TEXTES_COMPTE.erreurs).sort()).toEqual(
      [
        'pseudoPris',
        'pseudoInvalide',
        'pseudoRefuse',
        'tropDePseudos',
        'codeSecretCourt',
        'codeSecretFacile',
        'codesDifferents',
        'invitationInvalide',
        'identifiantsFaux',
        'nonConnecte',
        'fermeInvalide',
        'conflit',
        'tropDAvis',
        'pasAdmin',
        'enPause',
        'placesPrises',
        'reseau',
        'interne',
      ].sort(),
    );
  });

  it('les chiffres écrits dans les textes suivent les réglages', () => {
    const e = TEXTES_COMPTE.erreurs;
    expect(e.codeSecretCourt).toContain(`${COMPTE.codeSecret.min} caractères`);
    expect(e.tropDAvis).toContain(`${COMPTE.avis.parJour} avis`);
    expect(e.pseudoInvalide).toContain(`${COMPTE.pseudo.min} à ${COMPTE.pseudo.max}`);
    expect(TEXTES_COMPTE.aides.reglesPseudo).toContain(
      `${COMPTE.pseudo.min} à ${COMPTE.pseudo.max}`,
    );
    expect(TEXTES_COMPTE.avis.compteur).toBe(`{n}/${COMPTE.avis.maxCaracteres}`);
  });

  it('les textes protègent les données réelles', () => {
    expect(TEXTES_COMPTE.aides.pseudo).toBe('Pas ton vrai nom : invente un pseudo !');
    expect(TEXTES_COMPTE.avis.avertissement).toBe('N’écris pas ton nom, ton adresse ni ton école.');
    expect(TEXTES_COMPTE.choixFerme.rassure).toMatch(/copie/);
  });

  it('les modèles gardent leurs trous', () => {
    expect(TEXTES_COMPTE.bienvenue.creation).toContain('{pseudo}');
    expect(TEXTES_COMPTE.bienvenue.entree).toContain('{pseudo}');
    for (const trou of ['{cochons}', '{pieces}', '{niveau}'])
      expect(TEXTES_COMPTE.choixFerme.resume).toContain(trou);
    expect(TEXTES_COMPTE.choixFerme.quand).toContain('{quand}');
    expect(TEXTES_COMPTE.admin.codeTemporaireAide).toContain('{pseudo}');
  });
});

describe('pseudos', () => {
  it('le motif accepte lettres, chiffres et tiret, de 3 à 16', () => {
    for (const p of ['Léo-42', 'abc', 'Cacahuete2013']) expect(p).toMatch(COMPTE.pseudo.motif);
    for (const p of ['ab', 'a b c', 'zut!', 'x'.repeat(17), 'léo@mail'])
      expect(p).not.toMatch(COMPTE.pseudo.motif);
  });

  it('la liste interdite : minuscules sans accents, sans doublon, noms réservés inclus', () => {
    const tous = [...PSEUDOS_INTERDITS, ...PSEUDOS_INTERDITS_PARTOUT];
    expect(tous.length).toBeGreaterThanOrEqual(50);
    expect(new Set(tous).size).toBe(tous.length);
    for (const m of tous) expect(m).toMatch(/^[a-z]+$/);
    // Les mots cherchés partout ne bloquent pas des mots courants.
    for (const ok of [
      'unique',
      'piquenique',
      'computer',
      'dispute',
      'connexion',
      'dickens',
      'technique',
    ])
      expect(PSEUDOS_INTERDITS_PARTOUT.some((m) => ok.includes(m))).toBe(false);
    for (const r of ['popcorn', 'chocolat', 'mimou', 'poupi', 'piquou', 'admin', 'fabio', 'foliii'])
      expect(PSEUDOS_INTERDITS).toContain(r);
  });
});
