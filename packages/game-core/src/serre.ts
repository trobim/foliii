/**
 * La serre à champignons (achat du niveau 23, réglages SERRE) : un champignon exotique y pousse
 * toutes les SERRE.pousseHeures, en temps réel, jusqu'à SERRE.max qui attendent. La sauvegarde ne
 * garde que `serre.depuis`, l'heure où la pousse a commencé : le nombre prêt s'en déduit.
 */
import { SERRE, TEXTES_CULTURES } from '@foliii/content';
import { dureeCulture } from './cultures';
import { HEURE } from './etat';
import { achatsInstalles } from './placement';
import type { Ferme, Message } from './types';

const PERIODE = SERRE.pousseHeures * HEURE;

/** Ce que montre la serre : champignons prêts, part (0 à 1) du suivant et son heure (`null` : pleine). */
export interface EtatSerre {
  prets: number;
  progression: number;
  prochainLe: number | null;
}

const serrePosee = (ferme: Ferme): boolean => achatsInstalles(ferme).includes('serre');

function etatDepuis(depuis: number, t: number): EtatSerre {
  // Une base dans le futur (horloge corrigée) compte comme « à l'instant ».
  const ecoule = Math.max(0, t - depuis);
  const prets = Math.min(SERRE.max, Math.floor(ecoule / PERIODE));
  if (prets === SERRE.max) return { prets, progression: 1, prochainLe: null };
  return {
    prets,
    progression: ecoule / PERIODE - prets,
    prochainLe: Math.min(depuis, t) + (prets + 1) * PERIODE,
  };
}

/** L'état de la serre à `t`, ou `null` si elle n'est pas posée dans la ferme. */
export function etatSerre(ferme: Ferme, t: number): EtatSerre | null {
  return serrePosee(ferme) ? etatDepuis(ferme.serre?.depuis ?? t, t) : null;
}

/**
 * Tient `ferme.serre` d'accord avec l'objet : la serre vient d'être posée, la pousse commence ; elle
 * vient d'être vendue ou rangée, les champignons prêts rejoignent le stock (rien ne se perd).
 */
export function tenirSerre(ferme: Ferme, t: number): Ferme {
  if (serrePosee(ferme)) {
    return ferme.serre && ferme.serre.depuis <= t ? ferme : { ...ferme, serre: { depuis: t } };
  }
  if (!ferme.serre) return ferme;
  const { serre, ...reste } = ferme;
  return { ...reste, champignons: ferme.champignons + etatDepuis(serre.depuis, t).prets };
}

const message = (
  cle: `serre.${keyof typeof TEXTES_CULTURES.serre}`,
  valeurs: Message['valeurs'],
): Message => ({ groupe: 'cultures', cle, valeurs });

/**
 * Cueille tous les champignons prêts : ils s'ajoutent au stock (même au-delà du maximum qui se
 * recharge). Le temps déjà commencé pour le suivant est gardé, sauf si la serre était pleine.
 */
export function cueillirSerre(
  ferme: Ferme,
  t: number,
): { ok: boolean; ferme: Ferme; message: Message } {
  const e = etatSerre(ferme, t);
  if (!e) return { ok: false, ferme, message: { groupe: 'cultures', cle: 'rienIci', valeurs: {} } };
  if (e.prets === 0) {
    const duree = dureeCulture((e.prochainLe ?? t) - t);
    return { ok: false, ferme, message: message('serre.pousse', { duree }) };
  }
  const depuis = e.prochainLe === null ? t : e.prochainLe - PERIODE;
  return {
    ok: true,
    ferme: { ...ferme, champignons: ferme.champignons + e.prets, serre: { depuis } },
    message: message('serre.cueilli', { n: e.prets }),
  };
}
