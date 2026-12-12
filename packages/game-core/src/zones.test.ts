/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ACHATS, ENCLOS_COPAINS, NIVEAUX, ZONES, ZONES_ACHETABLES } from '@foliii/content';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  capaciteCabane,
  casesZoneLibres,
  creerFerme,
  etatAchat,
  migrerFerme,
  peutPoserZone,
  texteDe,
  zonesDepart,
  zonesIle,
  type Ferme,
} from './index';

const T0 = 1_000 * 3_600_000;
const ENCLOS = ACHATS.find((a) => a.id === 'enclos')!;

/** Une ferme assez riche et d'assez haut niveau pour acheter le pré des copains. */
function riche(): Ferme {
  const f = creerFerme(T0);
  const xp = NIVEAUX.find((n) => n.niveau === ENCLOS.niveau)!.xp;
  return { ...f, pieces: 10_000, xp };
}

describe('zones de terrain (monde plus grand)', () => {
  it('chaque zone achetable est un achat « zone » et inversement', () => {
    const zones = ACHATS.filter((a) => a.ou === 'zone').map((a) => a.id);
    expect(ZONES_ACHETABLES.map((z) => z.id).sort()).toEqual(zones.sort());
    for (const z of ZONES_ACHETABLES) {
      expect(Math.abs(z.caseDepart.colonne) + Math.abs(z.caseDepart.rangee)).toBe(1);
    }
  });

  it('une ferme neuve : la ferme seule au centre, le pré proposé à sa case de départ', () => {
    const f = creerFerme(T0);
    expect(zonesIle(f)).toEqual([{ id: 'cabane', colonne: 0, rangee: 0 }]);
    expect(f.zones).toEqual(zonesDepart());
    expect(casesZoneLibres(f, 'enclos')[0]).toEqual({ colonne: -1, rangee: 0 });
    // Seules les 4 voisines de la ferme sont libres (par un côté, pas par un coin).
    expect(casesZoneLibres(f, 'enclos')).toHaveLength(4);
    expect(FermeSchema.safeParse(f).success).toBe(true);
  });

  it('acheter le pré : niveau, pièces, puis la case choisie dans la brume', () => {
    const pauvre = creerFerme(T0);
    expect(etatAchat(pauvre, 'enclos').etat).toBe('niveau');
    const f = riche();
    expect(etatAchat(f, 'enclos')).toEqual({ etat: 'disponible', prix: ENCLOS.prix });
    const r = agir(f, { type: 'acheter', achat: 'enclos', zone: { colonne: 0, rangee: -1 } }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(f.pieces - ENCLOS.prix);
    expect(zonesIle(r.ferme)).toEqual([
      { id: 'cabane', colonne: 0, rangee: 0 },
      { id: 'enclos', colonne: 0, rangee: -1 },
    ]);
    expect(capaciteCabane(r.ferme)).toBe(capaciteCabane(f) + 4);
    expect(etatAchat(r.ferme, 'enclos').etat).toBe('achete');
    expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
  });

  it('sans case choisie, le pré va à sa case de départ', () => {
    const r = agir(riche(), { type: 'acheter', achat: 'enclos' }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.zones.enclos).toEqual({ colonne: -1, rangee: 0 });
  });

  it('refus gentil : case qui ne touche pas la ferme, coin, ferme elle-même, hors grille', () => {
    const f = riche();
    for (const zone of [
      { colonne: 2, rangee: 0 },
      { colonne: 1, rangee: 1 },
      { colonne: 0, rangee: 0 },
      { colonne: 3, rangee: 0 },
    ]) {
      const r = agir(f, { type: 'acheter', achat: 'enclos', zone }, T0);
      expect(r.ok).toBe(false);
      expect(r.ferme.pieces).toBe(f.pieces);
      expect(r.ferme.achats).not.toContain('enclos');
      expect(texteDe(r.message)).toContain('toucher ta ferme');
    }
  });

  it('déplacer le pré autour de la ferme, jamais loin d’elle', () => {
    const f = agir(riche(), { type: 'acheter', achat: 'enclos' }, T0).ferme;
    const ok = agir(
      f,
      { type: 'deplacerZone', zone: 'enclos', vers: { colonne: 1, rangee: 0 } },
      T0,
    );
    expect(ok.ok).toBe(true);
    expect(ok.ferme.zones.enclos).toEqual({ colonne: 1, rangee: 0 });
    const non = agir(
      f,
      { type: 'deplacerZone', zone: 'enclos', vers: { colonne: 2, rangee: 2 } },
      T0,
    );
    expect(non.ok).toBe(false);
    expect(non.ferme.zones).toEqual(f.zones);
    // Pas encore acheté : on ne le déplace pas.
    const pas = agir(
      riche(),
      { type: 'deplacerZone', zone: 'enclos', vers: { colonne: 1, rangee: 0 } },
      T0,
    );
    expect(pas.ok).toBe(false);
  });

  it('les actions de zone passent le protocole', () => {
    expect(
      ActionSchema.safeParse({ type: 'acheter', achat: 'enclos', zone: { colonne: -1, rangee: 0 } })
        .success,
    ).toBe(true);
    expect(
      ActionSchema.safeParse({
        type: 'deplacerZone',
        zone: 'enclos',
        vers: { colonne: 0, rangee: 1 },
      }).success,
    ).toBe(true);
    expect(
      ActionSchema.safeParse({
        type: 'deplacerZone',
        zone: 'enclos',
        vers: { colonne: 5, rangee: 1 },
      }).success,
    ).toBe(false);
  });

  it('le protocole suit la grille et la liste des zones du contenu', () => {
    const vers = (colonne: number) => ({
      type: 'deplacerZone',
      zone: 'enclos',
      vers: { colonne, rangee: 0 },
    });
    expect(ActionSchema.safeParse(vers(ZONES.portee)).success).toBe(true);
    expect(ActionSchema.safeParse(vers(-ZONES.portee)).success).toBe(true);
    expect(ActionSchema.safeParse(vers(ZONES.portee + 1)).success).toBe(false);
    for (const z of ZONES_ACHETABLES) {
      const a = { type: 'deplacerZone', zone: z.id, vers: z.caseDepart };
      expect(ActionSchema.safeParse(a).success).toBe(true);
    }
  });

  it('une sauvegarde trafiquée garde deux copains au plus au pré', () => {
    const f = agir(riche(), { type: 'acheter', achat: 'enclos' }, T0).ferme;
    const cochons = [...f.cochons, { ...f.cochons[0]!, id: 'x', nom: 'Xo' }].map((c) => ({
      ...c,
      enclos: true,
    }));
    const g = migrerFerme(JSON.parse(JSON.stringify({ ...f, cochons })));
    expect(g?.cochons.filter((c) => c.enclos)).toHaveLength(ENCLOS_COPAINS.places);
  });

  it('relire une sauvegarde : sans zones (avant), zones abîmées, pré coupé de la ferme', () => {
    const f = agir(
      riche(),
      { type: 'acheter', achat: 'enclos', zone: { colonne: 0, rangee: 1 } },
      T0,
    ).ferme;
    // Une v6 d'avant les zones (ou un ancien jeu qui ne les connaît pas) : l'achat reste, la case
    // reprend son départ.
    const sansZones: Partial<Ferme> = { ...f };
    delete sansZones.zones;
    const a = migrerFerme(JSON.parse(JSON.stringify(sansZones)));
    expect(a?.achats).toContain('enclos');
    expect(a?.zones.enclos).toEqual({ colonne: -1, rangee: 0 });
    // Gardée telle quelle si elle va bien.
    expect(migrerFerme(JSON.parse(JSON.stringify(f)))?.zones.enclos).toEqual({
      colonne: 0,
      rangee: 1,
    });
    // Abîmée ou coupée de la ferme : une place valide.
    for (const zones of [
      { enclos: 'x' },
      { enclos: { colonne: 2, rangee: 2 } },
      { enclos: { colonne: 0, rangee: 0 } },
    ]) {
      const g = migrerFerme(JSON.parse(JSON.stringify({ ...f, zones })));
      expect(g).not.toBeNull();
      expect(peutPoserZone(g!, 'enclos', g!.zones.enclos)).toBe(true);
      expect(FermeSchema.safeParse(g).success).toBe(true);
    }
  });

  it('toute place acceptée garde les zones reliées à la ferme, dans la grille', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -ZONES.portee - 1, max: ZONES.portee + 1 }),
        fc.integer({ min: -ZONES.portee - 1, max: ZONES.portee + 1 }),
        (colonne, rangee) => {
          const f = riche();
          const r = agir(f, { type: 'acheter', achat: 'enclos', zone: { colonne, rangee } }, T0);
          expect(r.ok).toBe(Math.abs(colonne) + Math.abs(rangee) === 1);
          if (r.ok) {
            expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
            expect(migrerFerme(JSON.parse(JSON.stringify(r.ferme)))?.zones).toEqual(r.ferme.zones);
          }
        },
      ),
    );
  });
});
