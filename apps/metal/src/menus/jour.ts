import { NOMS_FUSILS } from '@foliii/content/cadeauJour';
import type { MissionMetal, PartieMetal } from '@foliii/protocol';
import { estDefi, jourDe, prochaineArme } from '../regles';
import { image, LIEUX, nombre } from './index';

/** La mission et l'arme en attente, dans les menus. Que des noms et des nombres du jeu. */
function phraseDefi({ defi, but }: MissionMetal): string {
  if (!estDefi(defi)) return '';
  if (defi === 'sansChute') return 'zéro chute';
  if (defi === 'legumes') return `${but} légumes`;
  if (defi === 'vie') return 'garde la moitié de ta vie';
  return `${nombre(but)} points`;
}

/** Le bandeau de la carte : le toucher choisit le niveau de la mission. */
export function htmlMission(p: PartieMetal): string {
  const { mission } = jourDe(p);
  if (!mission) return '';
  const { niveau, faite } = mission;
  return `<button class="plaque mission ${faite ? 'faite' : ''}" type="button" data-niveau="${niveau}">
    <img src="${image(faite ? 'citrouille' : 'drapeau')}" alt="" />
    <span>${faite ? 'Mission réussie ! À demain.' : `MISSION ${LIEUX[niveau]} : ${phraseDefi(mission)}`}</span>
  </button>`;
}

/** L'arme avec laquelle on commencera, à côté de JOUER. */
export function htmlArme(p: PartieMetal): string {
  const arme = prochaineArme(p);
  if (!arme) return '';
  const nom = `Au départ : ${NOMS_FUSILS[arme.fusil as keyof typeof NOMS_FUSILS]}, ${arme.secondes} s`;
  const { length } = jourDe(p).caisses;
  return `<span class="arme" role="img" aria-label="${nom}" title="${nom}">
    <img src="${image(`arme-${arme.fusil}`)}" alt="" />${length > 1 ? `<b>x${length}</b>` : ''}</span>`;
}

/** Écran de victoire : la mission vient d'être réussie. */
export const MISSION_REUSSIE = 'Mission du jour réussie ! Une arme t’attend au prochain départ.';
