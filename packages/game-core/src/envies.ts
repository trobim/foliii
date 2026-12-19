import { ENVIES, SOINS, XP, type SorteEnvie } from '@foliii/content';
import { HEURE, MINUTE, SECONDE, borne } from './etat';
import { ajouterStock, effetSorte, estSorteStock, nomSorte, stockDe } from './gardeManger';
import { hasardNumero } from './hasard';
import { avancerQuete } from './quetes';
import { enSiesteAuNid } from './nids';
import type { Cochon, Envie, Evenement, Ferme, Message } from './types';

/** Flux de hasard des envies (voir `hasardNumero`). */
export const FLUX_ENVIES = 2;

/** Écart (ms) jusqu'à la prochaine envie, tiré entre ENVIES.intervalleMinutes.min et .max. */
export function intervalleEnvie(u: number): number {
  const { min, max } = ENVIES.intervalleMinutes;
  return Math.round((min + u * (max - min)) * MINUTE);
}

/**
 * Les sortes dont un cochon d'Inde peut avoir envie : ENVIES.sortes, plus ENVIES.sortesVerger
 * quand le verger est acheté. Chacune a le même poids au tirage.
 */
export function sortesEnvie(ferme: Ferme): SorteEnvie[] {
  return [...ENVIES.sortes, ...(ferme.achats.includes('verger') ? ENVIES.sortesVerger : [])];
}

/** Vrai si on peut donner cette sorte tout de suite : le foin toujours, le reste s'il y en a. */
export function sorteDisponible(ferme: Ferme, sorte: SorteEnvie): boolean {
  return !estSorteStock(sorte) || stockDe(ferme, sorte) > 0;
}

/**
 * Durée (ms) d'une envie qui naît maintenant : ENVIES.dureeSecondesEnStock si la sorte est
 * disponible (`sorteDisponible`), sinon ENVIES.dureeSecondesSansStock (le temps d'en trouver).
 */
export function dureeEnvie(ferme: Ferme, sorte: SorteEnvie): number {
  return (
    (sorteDisponible(ferme, sorte) ? ENVIES.dureeSecondesEnStock : ENVIES.dureeSecondesSansStock) *
    SECONDE
  );
}

/** Les cochons d'Inde qui peuvent avoir une envie : tous sauf les parents en sieste (tous les nids). */
function candidats(ferme: Ferme): Cochon[] {
  const auLit = enSiesteAuNid(ferme);
  return ferme.cochons.filter((c) => !auLit.has(c.id));
}

/**
 * Les envies pendant le temps écoulé jusqu'à `t` : une à la fois, une nouvelle toutes les 2 à
 * 4 min (graine du marché), d'une sorte tirée parmi `sortesEnvie` (poids égaux), qui dure
 * `dureeEnvie` (selon le garde-manger à sa naissance) puis disparaît sans rien enlever.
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
    const tirage = hasard();
    const possibles = candidats(ferme);
    if (!envie && possibles.length > 0) {
      const c = possibles[Math.floor(choix * possibles.length)] ?? possibles[0]!;
      const sortes = sortesEnvie(ferme);
      const sorte = sortes[Math.floor(tirage * sortes.length)] ?? sortes[0]!;
      envie = {
        cochonId: c.id,
        nourriture: sorte,
        debut: prochaine,
        fin: prochaine + dureeEnvie(ferme, sorte),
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
 * d'Inde n'a plus faim. Une sorte du garde-manger en retire une (le foin est gratuit). `null` si
 * ce n'est pas l'envie en cours, ou si le garde-manger n'en a plus (le refus normal s'applique).
 */
export function satisfaireEnvie(
  ferme: Ferme,
  cochonId: string,
  nourriture: string,
  maintenant: number,
): { ferme: Ferme; message: Message } | null {
  const e = envieDe(ferme, cochonId, maintenant);
  if (!e || e.nourriture !== nourriture) return null;
  const n = effetSorte(nourriture);
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!n || !c || !sorteDisponible(ferme, e.nourriture)) return null;
  let g: Ferme = {
    ...ferme,
    stock: estSorteStock(e.nourriture) ? ajouterStock(ferme.stock, e.nourriture, -1) : ferme.stock,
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
  if (!c) return [];
  return [
    {
      type: 'enviePropose',
      cochonId: c.id,
      nourriture: e.nourriture,
      message: {
        groupe: 'marche',
        cle: 'envies.propose',
        valeurs: { nom: c.nom, type: nomSorte(e.nourriture) },
      },
    },
  ];
}
