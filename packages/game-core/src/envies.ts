import { ENVIES, NOURRITURES, SOINS, XP, type NourritureId } from '@foliii/content';
import { HEURE, MINUTE, SECONDE, borne, typeDe } from './etat';
import { hasardNumero } from './hasard';
import { avancerQuete } from './quetes';
import { enSiesteAuNid } from './nids';
import type { Cochon, Envie, Evenement, Ferme, Message } from './types';

/** Flux de hasard des envies (voir `hasardNumero`). */
export const FLUX_ENVIES = 2;
const DUREE_MS = ENVIES.dureeSecondes * SECONDE;

/** Écart (ms) jusqu'à la prochaine envie, tiré entre ENVIES.intervalleMinutes.min et .max. */
export function intervalleEnvie(u: number): number {
  const { min, max } = ENVIES.intervalleMinutes;
  return Math.round((min + u * (max - min)) * MINUTE);
}

/** La nourriture dont rêve ce cochon d'Inde : sa préférée si elle peut faire une envie, sinon le repli. */
export function nourritureEnvie(cochon: Cochon): NourritureId {
  const preferee = typeDe(cochon.type).nourriturePreferee;
  return ENVIES.nourrituresPossibles.includes(preferee) ? preferee : ENVIES.nourritureRepli;
}

/** Les cochons d'Inde qui peuvent avoir une envie : tous sauf les parents en sieste (tous les nids). */
function candidats(ferme: Ferme): Cochon[] {
  const auLit = enSiesteAuNid(ferme);
  return ferme.cochons.filter((c) => !auLit.has(c.id));
}

/**
 * Les envies pendant le temps écoulé jusqu'à `t` : une à la fois, une nouvelle toutes les 2 à
 * 4 min (graine du marché), qui dure ENVIES.dureeSecondes puis disparaît sans rien enlever.
 * Après une très longue absence, seules les SOINS.plafondHeures dernières heures sont rejouées.
 */
export function avancerEnvies(ferme: Ferme, t: number): Ferme {
  const { graine } = ferme.marche;
  let numero = ferme.marche.envies;
  let prochaine = ferme.marche.prochaineEnvieLe;
  let envie = ferme.envie;
  if (envie && !ferme.cochons.some((c) => c.id === envie!.cochonId)) envie = null;
  const fenetre = SOINS.plafondHeures * HEURE;
  if (t - prochaine > fenetre) {
    envie = null;
    prochaine = t - fenetre + intervalleEnvie(hasardNumero(graine, FLUX_ENVIES, numero)());
    numero += 1;
  }
  while (prochaine <= t) {
    if (envie && envie.fin <= prochaine) envie = null;
    const hasard = hasardNumero(graine, FLUX_ENVIES, numero);
    numero += 1;
    const ecart = intervalleEnvie(hasard());
    const choix = hasard();
    const possibles = candidats(ferme);
    if (!envie && possibles.length > 0) {
      const c = possibles[Math.floor(choix * possibles.length)] ?? possibles[0]!;
      envie = {
        cochonId: c.id,
        nourriture: nourritureEnvie(c),
        debut: prochaine,
        fin: prochaine + DUREE_MS,
      };
    }
    prochaine += ecart;
  }
  if (envie && envie.fin <= t) envie = null;
  return {
    ...ferme,
    envie,
    marche: { ...ferme.marche, envies: numero, prochaineEnvieLe: prochaine },
  };
}

/** Les envies en cours (0 ou 1 en J3), pour la scène : cochon, nourriture, fin (ms). */
export function enviesEnCours(ferme: Ferme, maintenant: number = ferme.majLe): Envie[] {
  const e = ferme.envie;
  return e && e.fin > maintenant && ferme.cochons.some((c) => c.id === e.cochonId) ? [e] : [];
}

/** L'envie en cours de ce cochon d'Inde (icône au-dessus de lui), ou `null`. */
export function envieDe(
  ferme: Ferme,
  cochonId: string,
  maintenant: number = ferme.majLe,
): Envie | null {
  return enviesEnCours(ferme, maintenant).find((e) => e.cochonId === cochonId) ?? null;
}

/**
 * Donner la nourriture de l'envie pendant l'envie : effet normal de la nourriture, + ENVIES.bonheur
 * (plafond 100), + XP.envie, quête « satisfaire une envie » (et « nourrir »), même si le cochon
 * d'Inde n'a plus faim. `null` si ce n'est pas l'envie en cours (le `nourrir` normal s'applique).
 */
export function satisfaireEnvie(
  ferme: Ferme,
  cochonId: string,
  nourriture: NourritureId,
  maintenant: number,
): { ferme: Ferme; message: Message } | null {
  const e = envieDe(ferme, cochonId, maintenant);
  if (!e || e.nourriture !== nourriture) return null;
  const n = NOURRITURES.find((x) => x.id === nourriture);
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!n || !c) return null;
  let g: Ferme = {
    ...ferme,
    xp: ferme.xp + XP.envie,
    envie: null,
    cochons: ferme.cochons.map((x) =>
      x.id === cochonId
        ? {
            ...x,
            satiete: borne(x.satiete + n.rassasie),
            bonheur: borne(x.bonheur + n.bonheur + ENVIES.bonheur),
          }
        : x,
    ),
  };
  g = avancerQuete(avancerQuete(g, 'satisfaireEnvie'), 'nourrir');
  return {
    ferme: g,
    message: { groupe: 'marche', cle: 'envies.satisfaite', valeurs: { nom: c.nom } },
  };
}

/** `enviePropose` si une nouvelle envie est apparue entre ces deux états. */
export function evenementsEnvie(avant: Ferme, apres: Ferme): Evenement[] {
  const e = apres.envie;
  if (!e) return [];
  const a = avant.envie;
  if (a && a.cochonId === e.cochonId && a.debut === e.debut) return [];
  const c = apres.cochons.find((x) => x.id === e.cochonId);
  const n = NOURRITURES.find((x) => x.id === e.nourriture);
  if (!c || !n) return [];
  return [
    {
      type: 'enviePropose',
      cochonId: c.id,
      nourriture: e.nourriture,
      message: {
        groupe: 'marche',
        cle: 'envies.propose',
        valeurs: { nom: c.nom, type: n.nom.toLowerCase() },
      },
    },
  ];
}
