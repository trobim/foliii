import {
  cadeauNumero,
  CADEAUX_EN_ATTENTE,
  cadeauxNonRecus,
  FUSEAU_JOUR,
  rangCadeau,
} from '@foliii/content/cadeauJour';
import { CAISSES_METAL_MAX, NIVEAUX_METAL, type NiveauMetal } from '@foliii/protocol';
import type { JourMetal, MissionMetal, PartieMetal } from '@foliii/protocol';
import { difficulteDe, estOuvert, NIVEAUX } from './progression';
import { DIFFICULTES, HEROS, type Fusil } from './reglages';
import type { Monde } from './types';

/**
 * Ce qui fait revenir chaque jour (« Yes » de Fabio, 25 décembre 2026) : la part de Popcorn Metal
 * dans le cadeau du jour de la page des jeux, et la mission du jour. Les deux donnent des caisses :
 * chacune met une arme en main au début d'un niveau. Rien n'est jamais perdu en manquant un jour.
 */
const RIEN_DU_JOUR: JourMetal = { cadeau: 0, caisses: [], mission: null, reussies: 0 };
export const jourDe = (p: PartieMetal): JourMetal => p.jour ?? RIEN_DU_JOUR;

const ajouterCaisses = (j: JourMetal, rangs: readonly number[]): JourMetal => ({
  ...j,
  caisses: [...j.caisses, ...rangs].slice(-CAISSES_METAL_MAX),
});

/** `numero` : combien de cadeaux le joueur a ouverts, selon le serveur. */
export function recevoirCadeaux(p: PartieMetal, numero: number): PartieMetal {
  const j = jourDe(p);
  const recus = cadeauxNonRecus(j.cadeau, numero, CADEAUX_EN_ATTENTE.metal);
  if (recus.length === 0) return p;
  return { ...p, jour: { ...ajouterCaisses(j, recus.map(rangCadeau)), cadeau: numero } };
}

/** L'arme de la prochaine caisse, et combien de secondes elle dure. */
export function prochaineArme(p: PartieMetal): { fusil: Fusil; secondes: number } | null {
  const rang = jourDe(p).caisses[0];
  return rang === undefined ? null : cadeauNumero(rang).metal;
}
export function prendreCaisse(p: PartieMetal): PartieMetal {
  const j = jourDe(p);
  return j.caisses.length === 0 ? p : { ...p, jour: { ...j, caisses: j.caisses.slice(1) } };
}

// --- La mission ---------------------------------------------------------------------------------

export const DEFIS = ['sansChute', 'legumes', 'vie', 'score'] as const;
export type Defi = (typeof DEFIS)[number];
export const estDefi = (d: string): d is Defi => (DEFIS as readonly string[]).includes(d);
/**
 * Le score à refaire : un peu moins que son propre record. Il est rangé en points du moyen, pour
 * rester possible si l'on change de difficulté (voir `butAffiche`).
 */
const PART_DU_RECORD = 0.9;

const formatJour = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSEAU_JOUR,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
/** Le jour (AAAA-MM-JJ) à Zurich, comme pour le cadeau et les quêtes de la ferme. */
export const jourA = (ms: number): string => formatJour.format(ms);

/**
 * La mission de ce jour, tirée parmi les niveaux déjà finis : on sait ce qui nous attend, et une
 * toute première partie n'en a pas encore. Une fois tirée, elle ne bouge plus de la journée.
 */
export function donnerMission(p: PartieMetal, jour: string): PartieMetal {
  const j = jourDe(p);
  if (j.mission?.jour === jour) return p;
  const finis = NIVEAUX_METAL.filter((n) => n in p.niveaux && n in NIVEAUX && estOuvert(p, n));
  if (finis.length === 0) return p;
  const n = Math.floor(Date.parse(jour) / 86_400_000);
  // Le genre change chaque jour ; le niveau avance d'un pas différent, pour varier les paires.
  const defi = DEFIS[n % DEFIS.length]!;
  const niveau = finis[Math.floor(n / DEFIS.length + n) % finis.length]!;
  return {
    ...p,
    jour: { ...j, mission: { jour, niveau, faite: false, ...viser(p, niveau, defi) } },
  };
}

function viser(
  p: PartieMetal,
  niveau: NiveauMetal,
  defi: Defi,
): Pick<MissionMetal, 'defi' | 'but'> {
  if (defi === 'vie') return { defi, but: Math.ceil(HEROS[p.heros].vie / 2) };
  const fini = p.niveaux[niveau];
  const record = fini ? fini.score / DIFFICULTES[difficulteDe(fini)].points : 0;
  const but = Math.floor((record * PART_DU_RECORD) / 100) * 100;
  if (defi === 'score' && but > 0) return { defi, but };
  if (defi === 'sansChute') return { defi, but: 0 };
  return { defi: 'legumes', but: NIVEAUX[niveau]!.medaille };
}

/** Le but de la mission, en points de la difficulté choisie. */
export const butAffiche = (p: PartieMetal, { defi, but }: MissionMetal): number =>
  defi === 'score' ? but * DIFFICULTES[difficulteDe(p)].points : but;

function reussie({ defi, but }: MissionMetal, m: Monde): boolean {
  if (defi === 'sansChute') return m.chutes === 0;
  if (defi === 'legumes') return m.legumes >= but;
  if (defi === 'vie') return m.joueur.vie >= but;
  return defi === 'score' && m.score >= but * DIFFICULTES[m.difficulte].points;
}

/** Niveau gagné : la mission est peut-être réussie. Elle donne une caisse, de plus en plus belle. */
export function finirMission(p: PartieMetal, niveau: NiveauMetal, m: Monde): PartieMetal {
  const j = jourDe(p);
  const { mission } = j;
  if (!mission || mission.faite || mission.niveau !== niveau || m.phase !== 'gagne') return p;
  if (!reussie(mission, m)) return p;
  const rang = rangCadeau(j.reussies + 1);
  return {
    ...p,
    jour: {
      ...ajouterCaisses(j, [rang]),
      mission: { ...mission, faite: true },
      reussies: j.reussies + 1,
    },
  };
}

/** Deux appareils : `a` est le plus récent ; une mission réussie ou un cadeau reçu le reste. */
export function fusionnerJour(a?: JourMetal, b?: JourMetal): JourMetal | undefined {
  if (!a || !b) return a ?? b;
  const faite =
    a.mission?.jour === b.mission?.jour && (a.mission?.faite || b.mission?.faite) === true;
  const avance = (j: JourMetal) => j.cadeau + j.reussies;
  // On part du plus avancé (à égalité, de celui qui s'est le plus servi)…
  const ecart = avance(a) - avance(b) || b.caisses.length - a.caisses.length;
  const [base, autre] = ecart >= 0 ? [a, b] : [b, a];
  // … et on lui ajoute les caisses que seul l'autre a gagnées.
  const enPlus = [
    ...cadeauxNonRecus(base.cadeau, autre.cadeau, CADEAUX_EN_ATTENTE.metal),
    ...cadeauxNonRecus(base.reussies, autre.reussies, CAISSES_METAL_MAX),
  ].map(rangCadeau);
  return {
    caisses: ajouterCaisses(base, enPlus).caisses,
    cadeau: Math.max(a.cadeau, b.cadeau),
    reussies: Math.max(a.reussies, b.reussies),
    mission: a.mission && { ...a.mission, faite },
  };
}
