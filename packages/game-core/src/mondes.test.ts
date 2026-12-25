import { describe, expect, it } from 'vitest';
import {
  MONDES,
  MONDES_AVENTURE_IDS,
  NIVEAUX,
  TEXTES_MONDES,
  TYPES,
  type MondeAventureId,
} from '@foliii/content';
import { ActionSchema, FermeSchema, MondeAventureSchema } from '../../protocol/src/index';
import {
  aSonPouvoir,
  agir,
  avancerFerme,
  capaciteCabane,
  creerFerme,
  etatMonde,
  messagePortail,
  messageRepaire,
  migrerFerme,
  mondeDe,
  peutServir,
  texteDe,
  type Action,
  type Ferme,
} from './index';

const HEURE = 3_600_000;
const T0 = 1_000 * HEURE;

it('le protocole connaît les mêmes mondes que le contenu', () => {
  expect(MondeAventureSchema.options).toEqual([...MONDES_AVENTURE_IDS]);
});

describe.each(MONDES_AVENTURE_IDS.map((id) => [id] as [MondeAventureId]))('monde %s', (monde) => {
  const R = MONDES[monde];
  const xpDuMonde = NIVEAUX.find((n) => n.niveau === R.niveauDeblocage)!.xp;

  /** Une ferme au niveau du portail, avec de la place (cadeaux de niveau déjà donnés). */
  const ouverte = (): Ferme => ({
    ...creerFerme(T0),
    xp: xpDuMonde,
    cadeauxNiveau: R.niveauDeblocage,
    achats: ['cabane'],
  });
  const jouer = (f: Ferme, action: Action, t = T0) => {
    expect(ActionSchema.safeParse(action).success).toBe(true);
    const r = agir(f, action, t);
    expect(FermeSchema.safeParse(r.ferme).success, action.type).toBe(true);
    return r;
  };
  const premier = (f: Ferme) => mondeDe(f, monde).sauvages[0]!;
  /** Gagne la confiance du premier sauvage, point par point. */
  const adopter = (f: Ferme, t = T0) => {
    let r = { ferme: f } as ReturnType<typeof agir>;
    const cible = premier(f).id;
    for (let i = premier(f).confiance; i < R.confiance; i++) {
      r = jouer(r.ferme, { type: 'momentMonde', monde, cible }, t);
      expect(r.ok).toBe(true);
    }
    return r;
  };
  const deuxAdoptes = () => {
    let f = ouverte();
    for (let i = 0; i < R.heros.adoptesAvant; i++) f = adopter(f).ferme;
    return f;
  };

  it('s’ouvre au niveau annoncé par NIVEAUX', () => {
    expect(NIVEAUX.find((n) => n.monde === R.monde)?.niveau).toBe(R.niveauDeblocage);
    const avant = { ...ouverte(), xp: xpDuMonde - 1 };
    expect(etatMonde(avant, monde, T0).ouvert).toBe(false);
    const r = jouer(avant, { type: 'momentMonde', monde, cible: premier(avant).id });
    expect(r.ok).toBe(false);
    expect(r.ferme.mondes).toBeUndefined();
    expect(texteDe(messagePortail(avant, monde))).toContain(`${R.niveauDeblocage}`);
    expect(texteDe(messagePortail(ouverte(), monde))).toBe(TEXTES_MONDES[monde].porte.depart);
  });

  it('la ferme d’un joueur qui n’y est jamais allé ne change pas', () => {
    const f = avancerFerme(ouverte(), T0 + HEURE);
    expect('mondes' in f && f.mondes !== undefined).toBe(false);
    expect(etatMonde(f, monde, T0).sauvages.map((s) => s.id)).toEqual(
      Array.from({ length: R.sauvages }, (_, i) => `${R.typeSauvage}-${i + 1}`),
    );
  });

  it('chaque réussite donne un point ; jauge pleine, il vient à la ferme', () => {
    const f = ouverte();
    const cible = premier(f);
    const un = jouer(f, { type: 'momentMonde', monde, cible: cible.id });
    expect(premier(un.ferme).confiance).toBe(1);
    const r = adopter(f);
    expect(r.monde).toEqual({ monde, adopte: cible.id });
    const arrive = r.ferme.cochons.at(-1)!;
    expect(arrive).toMatchObject({ id: cible.id, type: R.typeSauvage, adopteAu: R.monde });
    expect(r.ferme.xp).toBe(f.xp + R.recompenses.sauvage.xp);
    expect(r.evenements.some((e) => e.type === 'nouvellePage')).toBe(true);
    expect(texteDe(r.message)).toContain(cible.nom);
    // Un autre prend sa place, avec un nouveau numéro ; un appui de trop ne fait rien.
    const ids = mondeDe(r.ferme, monde).sauvages.map((s) => s.id);
    expect(ids).toHaveLength(R.sauvages);
    expect(new Set(ids).size).toBe(R.sauvages);
    expect(ids).not.toContain(cible.id);
    expect(jouer(r.ferme, { type: 'momentMonde', monde, cible: cible.id }).ok).toBe(false);
    // Un adopté n'est pas un héros : un villageois peut l'accueillir.
    expect(peutServir(r.ferme, cible.id).ok).toBe(true);
  });

  it('un champignon donne plusieurs points et sort du stock ; sans champignon, refus gentil', () => {
    const f = { ...ouverte(), champignons: 1 };
    const cible = premier(f).id;
    const r = jouer(f, { type: 'champignonMonde', monde, cible });
    expect(premier(r.ferme).confiance).toBe(R.champignon);
    expect(r.ferme.champignons).toBe(0);
    const vide = jouer(r.ferme, { type: 'champignonMonde', monde, cible });
    expect(vide.ok).toBe(false);
    expect(premier(vide.ferme).confiance).toBe(R.champignon);
  });

  it('stock d’adoptions vide : le suivant attend sans rien perdre, puis vient', () => {
    const f = deuxAdoptes();
    expect(etatMonde(f, monde, T0).adoptions.stock).toBe(
      R.adoptions.stockMax - R.heros.adoptesAvant,
    );
    const cible = premier(f).id;
    const attend = adopter(f);
    expect(attend.ok).toBe(true);
    expect(attend.monde?.attente).toBe('plusAujourdhui');
    expect(texteDe(attend.message)).toContain('12 h');
    const trop = jouer(attend.ferme, { type: 'adopterMonde', monde, cible }, T0 + HEURE);
    expect(trop.ok).toBe(false);
    const t = T0 + R.adoptions.rechargeMs;
    const r = jouer(attend.ferme, { type: 'adopterMonde', monde, cible }, t);
    expect(r.ok).toBe(true);
    expect(r.ferme.cochons.some((c) => c.id === cible)).toBe(true);
  });

  it('ferme pleine : il attend, sa jauge reste pleine', () => {
    const f = ouverte();
    const modele = f.cochons[0]!;
    const pleine = {
      ...f,
      cochons: Array.from({ length: capaciteCabane(f) }, (_, i) =>
        i < f.cochons.length
          ? f.cochons[i]!
          : { ...modele, id: `b${i}`, type: 'americain' as const },
      ),
    };
    const r = adopter(pleine);
    expect(r.ok).toBe(true);
    expect(r.monde?.attente).toBe('fermePleine');
    expect(premier(r.ferme).confiance).toBe(R.confiance);
  });

  it('le héros : repaire fermé, puis défi, et il ne vient qu’une fois', () => {
    const tot = jouer(ouverte(), { type: 'herosMonde', monde });
    expect(tot.ok).toBe(false);
    expect(texteDe(messageRepaire(ouverte(), monde))).toContain(`${R.heros.adoptesAvant}`);
    const f = deuxAdoptes();
    expect(etatMonde(f, monde, T0).heros).toBe('defi');
    const r = jouer(f, { type: 'herosMonde', monde });
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(f.pieces + R.recompenses.heros.pieces);
    expect(etatMonde(r.ferme, monde, T0).heros).toBe('parti');
    expect(aSonPouvoir(f, R.heros.type)).toBe(false);
    if (!R.heros.rejoint) {
      // Il vit déjà à la ferme : personne n'arrive, il gagne son pouvoir pour toujours.
      expect(r.ferme.cochons).toEqual(f.cochons);
      expect(r.monde).toMatchObject({ monde, pouvoir: R.heros.type });
      expect(aSonPouvoir(r.ferme, R.heros.type)).toBe(true);
    }
    if (R.heros.rejoint) {
      expect(r.ferme.cochons.at(-1)).toMatchObject({ id: R.heros.type, type: R.heros.type });
      expect(peutServir(r.ferme, R.heros.type).ok).toBe(false);
    }
    const deuxieme = jouer(r.ferme, { type: 'herosMonde', monde });
    expect(deuxieme.ok).toBe(false);
    expect(deuxieme.ferme.pieces).toBe(r.ferme.pieces);
  });

  it('le héros gagné, ferme pleine : il attend une place sans refaire le défi', () => {
    if (!R.heros.rejoint) return;
    const f = deuxAdoptes();
    const modele = f.cochons[0]!;
    const ajout = Array.from({ length: capaciteCabane(f) - f.cochons.length }, (_, i) => ({
      ...modele,
      id: `b${i}`,
      type: 'americain' as const,
    }));
    const r = jouer({ ...f, cochons: [...f.cochons, ...ajout] }, { type: 'herosMonde', monde });
    expect(etatMonde(r.ferme, monde, T0).heros).toBe('attend');
    expect(r.ferme.pieces).toBe(f.pieces);
    expect(messageRepaire(r.ferme, monde).cle).toContain('heros.fermePleine');
    const place = { ...r.ferme, cochons: r.ferme.cochons.slice(0, -1) };
    expect(jouer(place, { type: 'herosMonde', monde }).monde?.adopte).toBe(R.heros.type);
  });

  it('la sauvegarde se relit telle quelle, et un morceau abîmé est réparé', () => {
    const f = deuxAdoptes();
    expect(migrerFerme(JSON.parse(JSON.stringify(f)))?.mondes).toEqual(f.mondes);
    const etat = f.mondes![monde]!;
    const adopte = f.cochons.at(-1)!;
    const abimee = {
      ...f,
      mondes: {
        [monde]: {
          ...etat,
          prochain: 1,
          adoptions: 99,
          // Un sauvage déjà à la ferme, un illisible.
          sauvages: [{ ...etat.sauvages[0]!, id: adopte.id }, { id: 3 }, ...etat.sauvages.slice(2)],
        },
        inconnu: {},
      },
    };
    const relue = migrerFerme(JSON.parse(JSON.stringify(abimee)))!;
    expect(FermeSchema.safeParse(relue).success).toBe(true);
    const m = relue.mondes![monde]!;
    expect(m.sauvages).toHaveLength(R.sauvages);
    expect(m.adoptions).toBe(R.adoptions.stockMax);
    expect(m.adoptes).toBe(etat.adoptes);
    const ids = [...m.sauvages.map((s) => s.id), ...relue.cochons.map((c) => c.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('contenu des mondes', () => {
  const textes = (x: unknown): string[] =>
    typeof x === 'string' ? [x] : Object.values(x as object).flatMap(textes);
  it.each(MONDES_AVENTURE_IDS.map((id) => [id] as [MondeAventureId]))(
    '%s : textes et types',
    (id) => {
      const { libelles, ...messages } = TEXTES_MONDES[id];
      for (const t of textes(libelles)) expect(t.length, t).toBeLessThanOrEqual(30);
      for (const t of textes(messages)) expect(t.length, t).toBeLessThanOrEqual(70);
      for (const t of textes(TEXTES_MONDES[id]))
        expect(t).not.toMatch(/attrap|captur|piège|combat|vendre/i);
      expect(libelles.partir).not.toContain(' ');
      expect(libelles.rentrer).not.toContain(' ');
      const { typeSauvage, heros, monde } = MONDES[id];
      expect(TYPES.find((t) => t.id === typeSauvage)?.origine).toBe(monde);
      expect(TYPES.find((t) => t.id === heros.type)?.heritage).toBeDefined();
    },
  );
});
