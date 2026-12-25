import { CARTES_POSTALES, type CartePostale, type CartePostaleId } from '@foliii/content';
import { t } from '@foliii/langues';
import { HEURE, MINUTE } from './etat';
import { arriveeCarte } from './ferme';
import type { BilanAbsence, Evenement, Ferme, Message, Voyage } from './types';

const JOUR = 24 * HEURE;

/** « 12 min », « 3 h », « 2 jours » : le temps passé loin de la ferme, arrondi vers le bas. */
export function dureeAbsence(ms: number): string {
  const d = Math.max(0, ms);
  if (d >= 2 * JOUR) return t('{n} jours', { n: Math.floor(d / JOUR) });
  if (d >= HEURE) return t('{n} h', { n: Math.floor(d / HEURE) });
  return t('{n} min', { n: Math.max(1, Math.floor(d / MINUTE)) });
}

/** « Pistache », « Pistache et Nougat », « Pistache, Nougat et Biscotte ». */
export function joindreNoms(noms: readonly string[]): string {
  if (noms.length <= 1) return noms[0] ?? '';
  return t('{a} et {b}', { a: noms.slice(0, -1).join(', '), b: noms.at(-1) });
}

const ligne = (cle: Extract<Message, { groupe: 'absence' }>['cle'], valeurs = {}): Message => ({
  groupe: 'absence',
  cle,
  valeurs,
});

/**
 * J2+ : la carte « Pendant ton absence ». `avant` = la ferme sauvegardée, `apres` = la même
 * ferme avancée jusqu'à l'ouverture, `evenements` = `evenementsEntre(avant, apres)`.
 * Rend `null` s'il ne s'est rien passé de notable (le jeu garde alors le bonjour de Piquou).
 * Le nid redevenu plat n'est pas une nouvelle : il n'est pas dans le bilan.
 */
export function bilanAbsence(
  avant: Ferme,
  apres: Ferme,
  evenements: readonly Evenement[],
): BilanAbsence | null {
  const nom = (id: string) => apres.cochons.find((c) => c.id === id)?.nom ?? '';
  const lignes: Message[] = [];
  const adultes = evenements.filter((e) => e.type === 'devenuAdulte');
  const cartes = evenements.filter((e) => e.type === 'cartePostale');
  for (const e of evenements) {
    switch (e.type) {
      case 'naissance':
        lignes.push(
          e.bebes.length === 1
            ? ligne('naissanceUn', { nom: nom(e.bebes[0]!) })
            : ligne('naissancePlusieurs', {
                n: e.bebes.length,
                noms: joindreNoms(e.bebes.map(nom)),
              }),
        );
        break;
      case 'rareteSurprise':
        lignes.push(ligne('rareteSurprise', { type: e.message.valeurs.type }));
        break;
      case 'cartePostale':
        // Une seule ligne pour toutes les cartes arrivées, à la place de la première.
        if (e !== cartes[0]) break;
        lignes.push(
          cartes.length === 1
            ? ligne('cartePostale', { nom: e.message.valeurs.nom })
            : ligne('cartesPostales', { n: cartes.length }),
        );
        break;
      case 'installation':
        lignes.push(ligne('installation', { a: nom(e.parents[0]), b: nom(e.parents[1]) }));
        break;
      case 'nouvellePage':
        lignes.push(ligne('nouvellePage', { type: e.message.valeurs.type }));
        break;
      case 'nouvelleRecette':
        lignes.push(ligne('nouvelleRecette', e.message.valeurs));
        break;
      case 'carnetComplet':
        lignes.push(ligne('complet'));
        break;
      case 'devenuAdulte':
        // Une seule ligne pour tous les bébés qui ont grandi, à la place du premier.
        if (e !== adultes[0]) break;
        lignes.push(
          adultes.length === 1
            ? ligne('devientAdulte', { nom: nom(e.cochonId) })
            : ligne('devenusAdultes', { n: adultes.length }),
        );
        break;
      case 'maisonOfferte':
      case 'niveauGagne':
        lignes.push(e.message);
        break;
      case 'nidDefait':
        break;
    }
  }
  if (lignes.length === 0) return null;
  return {
    duree: ligne('duree', { duree: dureeAbsence(apres.majLe - avant.majLe) }),
    lignes,
  };
}

/** Une carte postale de la collection, avec le voyage qui l'a rapportée en dernier. */
export interface CarteRecue {
  carte: CartePostale;
  /** Le dernier voyage qui a rapporté cette carte. */
  voyage: Voyage;
  /** Nombre de fois reçue (doubles compris). */
  fois: number;
}

const carteDe = (id: CartePostaleId) => CARTES_POSTALES.find((c) => c.id === id);

/** Les cartes reçues, dans l'ordre de la collection (CARTES_POSTALES), sans doubles. */
export function cartesRecues(ferme: Ferme): CarteRecue[] {
  const recues: CarteRecue[] = [];
  for (const carte of CARTES_POSTALES) {
    const voyages = ferme.voyages.filter((v) => v.carte === carte.id && v.recueLe !== undefined);
    const voyage = voyages.at(-1);
    if (voyage) recues.push({ carte, voyage, fois: voyages.length });
  }
  return recues;
}

/** Les cartes encore en route, avec les minutes qui restent (au moins 1), la plus proche d'abord. */
export function cartesEnRoute(
  ferme: Ferme,
  maintenant: number,
): { voyage: Voyage; carte: CartePostale; minutes: number }[] {
  return ferme.voyages
    .filter((v) => v.recueLe === undefined)
    .map((voyage) => ({
      voyage,
      carte: carteDe(voyage.carte) ?? CARTES_POSTALES[0]!,
      minutes: Math.max(1, Math.ceil((arriveeCarte(voyage.parti) - maintenant) / MINUTE)),
    }))
    .sort((a, b) => a.voyage.parti - b.voyage.parti);
}
