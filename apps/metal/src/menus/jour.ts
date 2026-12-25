import { NOMS_FUSILS } from '@foliii/content/cadeauJour';
import type { MissionMetal, PartieMetal } from '@foliii/protocol';
import { t } from '@foliii/langues';
import { butAffiche, estDefi, jourDe, prochaineArme } from '../regles';
import { image, LIEUX, nombre } from './index';

/** La mission et l'arme en attente, dans les menus. Que des noms et des nombres du jeu. */
function phraseDefi({ defi }: MissionMetal, but: number): string {
  if (!estDefi(defi)) return '';
  if (defi === 'sansChute') return t('zéro chute');
  if (defi === 'legumes') return t('{n} légumes', { n: but });
  if (defi === 'vie') return t('garde la moitié de ta vie');
  return t('{n} points', { n: nombre(but) });
}

/** Le bandeau de la carte : le toucher choisit le niveau de la mission. */
export function htmlMission(p: PartieMetal): string {
  const { mission } = jourDe(p);
  if (!mission) return '';
  const { niveau, faite } = mission;
  return `<button class="plaque mission ${faite ? 'faite' : ''}" type="button" data-niveau="${niveau}">
    <img src="${image(faite ? 'citrouille' : 'drapeau')}" alt="" />
    <span>${faite ? t('Mission réussie\u00a0! À demain.') : t('MISSION {lieu} : {defi}', { lieu: LIEUX[niveau], defi: phraseDefi(mission, butAffiche(p, mission)) })}</span>
  </button>`;
}

/** L'arme avec laquelle on commencera, à côté de JOUER. */
export function htmlArme(p: PartieMetal): string {
  const arme = prochaineArme(p);
  if (!arme) return '';
  const nom = t('Au départ : {arme}, {n} s', {
    arme: NOMS_FUSILS[arme.fusil as keyof typeof NOMS_FUSILS],
    n: arme.secondes,
  });
  const { length } = jourDe(p).caisses;
  return `<span class="arme" role="img" aria-label="${nom}" title="${nom}">
    <img src="${image(`arme-${arme.fusil}`)}" alt="" />${length > 1 ? `<b>x${length}</b>` : ''}</span>`;
}

/** Écran de victoire : la mission vient d'être réussie. */
export const MISSION_REUSSIE = t('Mission réussie\u00a0! Une arme pour toi.');
