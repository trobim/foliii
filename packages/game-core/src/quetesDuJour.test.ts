/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  NIVEAUX,
  QUETES,
  QUETES_DU_JOUR,
  REGLES_QUETES_DU_JOUR,
  TEXTES_MARCHE,
  type QueteDuJourId,
  TEXTES_MAISON,
} from '@foliii/content';
import { ActionSchema, FermeSchema, QueteDuJourIdSchema } from '../../protocol/src/index';
import {
  agir,
  avancerFerme,
  cadeauxDonnes,
  creerFerme,
  donnerCadeauxNiveau,
  evenementsEntre,
  jourDe,
  migrerFerme,
  niveauDe,
  queteDuJourATerminer,
  quetesDuJourEnCours,
  renouvelerQuetesDuJour,
  texteDe,
  tirerQuetesDuJour,
  type Ferme,
} from './index';

const MIN = 60_000;
const HEURE = 60 * MIN;
/** Mardi 15 décembre 2026, 11 h à Zurich (10 h UTC, heure d'hiver). */
const T0 = Date.UTC(2026, 11, 15, 10);

/** Ferme sans villageois ni envie, premiers pas finis. */
function prete(t = T0): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    quete: { index: QUETES.length, progres: 0 },
    marche: { ...f.marche, prochaineArriveeLe: t + 1e6 * HEURE, prochaineEnvieLe: t + 1e6 * HEURE },
  };
}

/** La ferme avec exactement ces quêtes du jour (pour viser un objectif). */
function avecQuetes(f: Ferme, ids: QueteDuJourId[], t = T0): Ferme {
  return {
    ...f,
    quetesDuJour: { jour: jourDe(t), quetes: ids.map((id) => ({ id, progres: 0, recue: false })) },
  };
}

const nombre = (id: QueteDuJourId) => QUETES_DU_JOUR.find((q) => q.id === id)!.nombre;
const pieces = (id: QueteDuJourId) => QUETES_DU_JOUR.find((q) => q.id === id)!.pieces;

describe('quêtes du jour : contenu', () => {
  it('7 quêtes, ids uniques, consignes courtes, recopiées dans le protocole', () => {
    const ids = QUETES_DU_JOUR.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(QueteDuJourIdSchema.options).toEqual(ids);
    for (const q of QUETES_DU_JOUR) {
      expect(q.consigne.length).toBeLessThanOrEqual(60);
      expect(q.nombre).toBeGreaterThan(0);
      expect(q.pieces).toBeGreaterThan(0);
    }
    // Toujours de quoi remplir une journée, même avec la mangeoire.
    expect(QUETES_DU_JOUR.filter((q) => q.condition === 'toujours').length).toBeGreaterThanOrEqual(
      REGLES_QUETES_DU_JOUR.parJour,
    );
  });
});

describe('quêtes du jour : tirage', () => {
  it('jourDe suit minuit à Zurich, pas à Londres', () => {
    expect(jourDe(T0)).toBe('2026-12-15');
    // 23 h 30 UTC le 15 = 0 h 30 le 16 à Zurich.
    expect(jourDe(Date.UTC(2026, 11, 15, 23, 30))).toBe('2026-12-16');
    expect(jourDe(Date.UTC(2026, 11, 15, 22, 59))).toBe('2026-12-15');
    // Heure d'été : minuit à Zurich = 22 h UTC.
    expect(jourDe(Date.UTC(2026, 6, 1, 22, 0))).toBe('2026-07-02');
  });

  it('rien avant la fin des premiers pas', () => {
    const f = creerFerme(T0);
    expect(renouvelerQuetesDuJour(f, T0)).toBe(f);
    expect(avancerFerme(f, T0 + MIN).quetesDuJour ?? null).toBeNull();
    expect(quetesDuJourEnCours(f)).toEqual([]);
  });

  it('3 quêtes différentes par jour, le même tirage pour le même jour', () => {
    const f = prete();
    const a = renouvelerQuetesDuJour(f, T0);
    expect(a.quetesDuJour!.jour).toBe('2026-12-15');
    expect(a.quetesDuJour!.quetes).toHaveLength(3);
    expect(new Set(a.quetesDuJour!.quetes.map((q) => q.id)).size).toBe(3);
    // Plus tard le même jour : rien ne change (même objet).
    expect(renouvelerQuetesDuJour(a, T0 + 5 * HEURE)).toBe(a);
    // Même ferme, même jour : même tirage.
    expect(tirerQuetesDuJour(f, '2026-12-15')).toEqual(a.quetesDuJour);
  });

  it('le lendemain : 3 nouvelles quêtes, l’avancement d’hier s’efface sans rien enlever', () => {
    let f = renouvelerQuetesDuJour(avecQuetes(prete(), ['calins', 'menage', 'bebe']), T0);
    f = agir(f, { type: 'calin', cochonId: 'popcorn' }, T0).ferme;
    const piecesAvant = f.pieces;
    const g = avancerFerme(f, T0 + 24 * HEURE);
    expect(g.quetesDuJour!.jour).toBe('2026-12-16');
    expect(g.quetesDuJour!.quetes.every((q) => q.progres === 0 && !q.recue)).toBe(true);
    expect(g.pieces).toBe(piecesAvant);
    const ev = evenementsEntre(f, g).filter((e) => e.type === 'quetesDuJourNouvelles');
    expect(ev).toHaveLength(1);
    expect(texteDe(ev[0]!.message)).toBe(TEXTES_MARCHE.quetesDuJour.nouvelles);
  });

  it('finie hier mais pas prise : payée d’office le lendemain, et Piquou le dit', () => {
    const f = {
      ...prete(),
      xp: 0,
      quetesDuJour: {
        jour: jourDe(T0),
        quetes: [
          { id: 'calins' as const, progres: 3, recue: false },
          { id: 'menage' as const, progres: 0, recue: false },
          { id: 'bebe' as const, progres: 1, recue: true },
        ],
      },
    };
    const g = avancerFerme(f, T0 + 24 * HEURE);
    expect(g.pieces).toBe(f.pieces + pieces('calins'));
    expect(g.xp).toBe(REGLES_QUETES_DU_JOUR.xp);
    const ev = evenementsEntre(f, g).find((e) => e.type === 'quetesDuJourNouvelles')!;
    expect(texteDe(ev.message)).toBe(
      `Tes quêtes finies d’hier : +${pieces('calins')} pièces, rien ne se perd ! ` +
        TEXTES_MARCHE.quetesDuJour.nouvelles,
    );
    // Les 3 finies, aucune prise : les 3 et le bonus.
    const toutes = {
      ...f,
      quetesDuJour: {
        jour: jourDe(T0),
        quetes: (['calins', 'menage', 'bebe'] as const).map((id) => ({
          id,
          progres: nombre(id),
          recue: false,
        })),
      },
    };
    const h = avancerFerme(toutes, T0 + 24 * HEURE);
    const { bonus } = REGLES_QUETES_DU_JOUR;
    expect(h.pieces).toBe(
      f.pieces + pieces('calins') + pieces('menage') + pieces('bebe') + bonus.pieces,
    );
    expect(h.champignons).toBe(f.champignons + bonus.champignons);
  });

  it('un bébé né ce matin compte pour les quêtes d’aujourd’hui', () => {
    // Une graine dont le tirage du 16 décembre contient « bebe ».
    const base = prete();
    let graine = 0;
    while (
      !tirerQuetesDuJour({ ...base, marche: { ...base.marche, graine } }, '2026-12-16').quetes.some(
        (q) => q.id === 'bebe',
      )
    )
      graine += 1;
    let f = avecQuetes({ ...base, marche: { ...base.marche, graine } }, [
      'calins',
      'menage',
      'nid',
    ]);
    f = {
      ...f,
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
    };
    f = agir(f, { type: 'preparerNid', miniDefiReussi: true, graine: 3 }, T0).ferme;
    expect(f.nid.etat).toBe('occupe');
    const fin = (f.nid as { finPrevue: number }).finPrevue;
    // Le lendemain, la naissance est faite pendant l'absence, après minuit ou non.
    const g = avancerFerme(f, Math.max(fin, T0 + 24 * HEURE));
    expect(g.cochons.some((c) => c.parents)).toBe(true);
    expect(g.quetesDuJour!.quetes.find((q) => q.id === 'bebe')!.progres).toBe(1);
    expect(g.quetesDuJour!.jour).toBe('2026-12-16');
  });

  it('pas de quête « repas » quand la mangeoire nourrit tout le monde (propriété)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 4000 }), fc.integer(), (jour, graine) => {
        const f = { ...prete(), achats: ['mangeoire' as const] };
        const g = { ...f, marche: { ...f.marche, graine } };
        const date = new Date(Date.UTC(2026, 0, 1) + jour * 24 * HEURE).toISOString().slice(0, 10);
        const t = tirerQuetesDuJour(g, date);
        expect(t.quetes).toHaveLength(3);
        expect(t.quetes.some((q) => q.id === 'repas')).toBe(false);
      }),
    );
  });

  it('les premiers pas finis : les quêtes du jour arrivent tout de suite', () => {
    const f = prete();
    const avant = { ...f, quete: { index: QUETES.length - 1, progres: 1 }, quetesDuJour: null };
    const r = agir(avant, { type: 'recompenseQuete' }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.quetesDuJour!.quetes).toHaveLength(3);
    expect(r.evenements.some((e) => e.type === 'quetesDuJourNouvelles')).toBe(true);
  });
});

describe('quêtes du jour : avancer et récompenser', () => {
  it('câlins, ménage et nid préparé (mini-défi réussi) comptent', () => {
    let f = avecQuetes(prete(), ['calins', 'menage', 'nid']);
    f = { ...f, proprete: 10 };
    f = agir(f, { type: 'calin', cochonId: 'popcorn' }, T0).ferme;
    f = agir(f, { type: 'nettoyer' }, T0).ferme;
    const raté = agir(f, { type: 'preparerNid', miniDefiReussi: false, graine: 1 }, T0).ferme;
    expect(quetesDuJourEnCours(raté).find((q) => q.quete.id === 'nid')!.progres).toBe(0);
    f = agir(f, { type: 'preparerNid', miniDefiReussi: true, graine: 1 }, T0).ferme;
    const q = Object.fromEntries(quetesDuJourEnCours(f).map((x) => [x.quete.id, x.progres]));
    expect(q).toEqual({ calins: 1, menage: 1, nid: 1 });
  });

  it('un refus ne compte pas, et jamais au-delà du nombre', () => {
    let f = avecQuetes(prete(), ['menage', 'calins', 'bebe']);
    // Cabane déjà propre : refus.
    const r = agir({ ...f, proprete: 100 }, { type: 'nettoyer' }, T0);
    expect(r.ok).toBe(false);
    expect(quetesDuJourEnCours(r.ferme)[0]!.progres).toBe(0);
    for (let i = 0; i < 6; i++) {
      f = agir(
        f,
        { type: 'calin', cochonId: i % 2 ? 'popcorn' : 'chocolat' },
        T0 + i * HEURE,
      ).ferme;
    }
    expect(quetesDuJourEnCours(f)[1]!.progres).toBe(nombre('calins'));
  });

  it('une quête finie : événement, badge, puis pièces et XP une seule fois', () => {
    let f = avecQuetes(prete(), ['calins', 'menage', 'bebe']);
    let r = agir(f, { type: 'calin', cochonId: 'popcorn' }, T0);
    for (let i = 1; i < nombre('calins'); i++) {
      r = agir(
        r.ferme,
        { type: 'calin', cochonId: i % 2 ? 'chocolat' : 'popcorn' },
        T0 + i * HEURE,
      );
    }
    expect(r.evenements.filter((e) => e.type === 'queteDuJourFinie')).toMatchObject([
      { quete: 'calins' },
    ]);
    f = r.ferme;
    expect(queteDuJourATerminer(f)).toBe(true);
    const pas = agir(f, { type: 'recompenseQueteDuJour', quete: 'menage' }, T0 + 5 * HEURE);
    expect(pas.ok).toBe(false);
    expect(pas.ferme.pieces).toBe(f.pieces);
    expect(texteDe(pas.message)).toBe(TEXTES_MARCHE.quetesDuJour.pasFinie);
    const ok = agir(f, { type: 'recompenseQueteDuJour', quete: 'calins' }, T0 + 5 * HEURE);
    expect(ok.ok).toBe(true);
    expect(ok.ferme.pieces).toBe(f.pieces + pieces('calins'));
    expect(ok.ferme.xp).toBe(f.xp + REGLES_QUETES_DU_JOUR.xp);
    expect(texteDe(ok.message)).toBe(`Bravo ! +${pieces('calins')} pièces`);
    expect(queteDuJourATerminer(ok.ferme)).toBe(false);
    const encore = agir(
      ok.ferme,
      { type: 'recompenseQueteDuJour', quete: 'calins' },
      T0 + 5 * HEURE,
    );
    expect(encore.ok).toBe(false);
    expect(encore.ferme.pieces).toBe(ok.ferme.pieces);
  });

  it('les 3 récompenses prises : le bonus (pièces, XP, un champignon)', () => {
    const f = {
      ...prete(),
      xp: 0,
      quetesDuJour: {
        jour: jourDe(T0),
        quetes: [
          { id: 'calins' as const, progres: 3, recue: true },
          { id: 'menage' as const, progres: 1, recue: true },
          { id: 'bebe' as const, progres: 1, recue: false },
        ],
      },
    };
    const r = agir(f, { type: 'recompenseQueteDuJour', quete: 'bebe' }, T0);
    const { bonus, xp } = REGLES_QUETES_DU_JOUR;
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(f.pieces + pieces('bebe') + bonus.pieces);
    expect(r.ferme.xp).toBe(xp + bonus.xp);
    expect(r.ferme.champignons).toBe(f.champignons + bonus.champignons);
    expect(texteDe(r.message)).toBe(
      `Bravo ! +${pieces('bebe')} pièces Les 3 quêtes du jour ! Bonus +${bonus.pieces} pièces ` +
        TEXTES_MARCHE.quetesDuJour.demain,
    );
  });
});

describe('quêtes du jour : sauvegarde', () => {
  it('le serveur garde les quêtes du jour et le cadeau de niveau ; une vieille v6 sans eux passe', () => {
    const f = { ...renouvelerQuetesDuJour(prete(), T0), cadeauxNiveau: 8 };
    const lue = FermeSchema.parse(JSON.parse(JSON.stringify(f)));
    expect(lue.quetesDuJour).toEqual(f.quetesDuJour);
    expect(lue.cadeauxNiveau).toBe(8);
    const m = migrerFerme(lue)!;
    expect(m.quetesDuJour).toEqual(f.quetesDuJour);
    expect(m.cadeauxNiveau).toBe(8);
    const vieille: Record<string, unknown> = { ...f };
    delete vieille.quetesDuJour;
    delete vieille.cadeauxNiveau;
    expect(FermeSchema.safeParse(vieille).success).toBe(true);
    expect(migrerFerme(vieille)).not.toBeNull();
    expect(ActionSchema.safeParse({ type: 'recompenseQueteDuJour', quete: 'calins' }).success).toBe(
      true,
    );
    expect(ActionSchema.safeParse({ type: 'recompenseQueteDuJour', quete: 'x' }).success).toBe(
      false,
    );
    expect(
      FermeSchema.safeParse({
        ...f,
        quetesDuJour: { jour: 'demain', quetes: [] },
      }).success,
    ).toBe(false);
  });
});

describe('niveaux 8 à 10 : cadeaux de Piquou', () => {
  const xpDe = (n: number) => NIVEAUX.find((x) => x.niveau === n)!.xp;
  const cadeau = (n: number) => NIVEAUX.find((x) => x.niveau === n)!.cadeau ?? 0;

  it('niveaux 8, 9, 10 : XP, cadeaux, chemin de la Neige', () => {
    expect(niveauDe(xpDe(8))).toEqual({ niveau: 8, xpDansNiveau: 0, xpPourSuivant: 350 });
    expect(niveauDe(xpDe(10)).niveau).toBe(10);
    const g = { ...prete(), xp: xpDe(7) };
    const h = { ...g, xp: xpDe(10) };
    const ev = evenementsEntre(g, h).filter((e) => e.type === 'niveauGagne');
    expect(ev.map((e) => e.type === 'niveauGagne' && e.niveau)).toEqual([8, 9, 10]);
    expect(texteDe(ev[0]!.message)).toBe(
      `Niveau 8 ! Tu débloques : Verger Cadeau de Piquou : +${cadeau(8)} pièces ! ${TEXTES_MAISON.messages.etageOuvert.replace('{etage}', '3')}`,
    );
    expect(ev[2]).toMatchObject({ niveau: 10, monde: 'neige', cadeau: cadeau(10) });
    expect(texteDe(ev[2]!.message)).toBe(
      `Niveau 10 ! Le chemin du monde Neige s’ouvre ! Cadeau de Piquou : +${cadeau(10)} pièces !`,
    );
  });

  it('chaque cadeau est donné une seule fois, par une action ou par le temps', () => {
    // 5 XP avant le niveau 8 ; la quête finie en donne 15.
    const f = {
      ...prete(),
      xp: xpDe(8) - 5,
      cadeauxNiveau: 7,
      quete: { index: QUETES.length - 1, progres: 1 },
    };
    const r = agir(f, { type: 'recompenseQuete' }, T0);
    const gain = QUETES[QUETES.length - 1]!.pieces;
    expect(r.ferme.pieces).toBe(f.pieces + gain + cadeau(8));
    expect(r.ferme.cadeauxNiveau).toBe(8);
    expect(avancerFerme(r.ferme, T0 + HEURE).pieces).toBe(r.ferme.pieces);
    // Une sauvegarde d'avant les cadeaux, déjà au niveau 9 : les cadeaux 8 et 9, une fois.
    const vieille = { ...prete(), xp: xpDe(9) + 10 };
    expect(cadeauxDonnes(vieille)).toBe(7);
    const d = donnerCadeauxNiveau(vieille);
    expect(d.pieces).toBe(vieille.pieces + cadeau(8) + cadeau(9));
    expect(donnerCadeauxNiveau(d)).toBe(d);
    // Sous le niveau 8, la ferme ne change pas.
    const petit = prete();
    expect(donnerCadeauxNiveau(petit)).toBe(petit);
  });
});
