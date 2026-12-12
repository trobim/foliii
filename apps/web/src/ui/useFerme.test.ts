import { describe, expect, it } from 'vitest';
import { avancerFerme, creerFerme, evenementsEntre, type Ferme } from '@foliii/game-core';
import { aEnvoyerAuCompte } from './useFerme';

const T0 = Date.UTC(2026, 11, 12, 10);
const HEURE = 3_600_000;

describe('horloge et compte', () => {
  it('une naissance à l’horloge part vers le compte (les copains la voient)', () => {
    const depart = creerFerme(T0);
    const [a, b] = depart.cochons;
    const auNid: Ferme = {
      ...depart,
      nid: {
        etat: 'occupe',
        parents: [a!.id, b!.id],
        debut: T0,
        finPrevue: T0 + HEURE,
        bonusMiniDefi: true,
        tresContents: false,
        graine: 7,
      },
    };
    const apres = avancerFerme(auNid, T0 + 2 * HEURE);
    expect(aEnvoyerAuCompte(evenementsEntre(auNid, apres))).toBe(true);
  });

  it('un tic sans nouveauté ne part pas (pas d’envoi toutes les 5 secondes)', () => {
    const f = creerFerme(T0);
    expect(aEnvoyerAuCompte(evenementsEntre(f, avancerFerme(f, T0 + 5000)))).toBe(false);
  });
});
