/**
 * Le lien d'une invitation (demande de Fabio, 26 décembre 2026) : `/#i=CODE&l=tr`. Le code est
 * derrière le `#` : le navigateur ne l'envoie jamais au serveur, il n'est donc dans aucun journal.
 *
 * Lu par `depart.ts` avant les textes : aucun texte ni schéma ici.
 */
import { LANGUES, type Langue } from '@foliii/langues';
import { CLE_LANGUE } from '@foliii/langues/page';

export const lienInvitation = (code: string, l: Langue, origine = location.origin): string =>
  `${origine}/#i=${encodeURIComponent(code)}&l=${l}`;

const lire = (ancre: string) => new URLSearchParams(ancre.replace(/^#/, ''));

/** Le code apporté par le lien, ou null. */
export function codeInvite(ancre: string): string | null {
  const code = lire(ancre).get('i')?.trim().toUpperCase() ?? '';
  return /^[A-Z0-9-]{4,40}$/.test(code) ? code : null;
}

/** La page s'ouvre dans la langue de l'invitation, sauf si l'appareil a déjà choisi la sienne ou
 * si un joueur y est connecté (l'invitation n'est pas pour lui). */
export function parlerCommeInvitation(ancre: string, stockage: Storage): void {
  const l = LANGUES.find((x) => x === lire(ancre).get('l'));
  const connecte = /"session":\{/.test(stockage.getItem('foliii.compte.v1') ?? '');
  if (l && codeInvite(ancre) && !connecte && stockage.getItem(CLE_LANGUE) === null)
    stockage.setItem(CLE_LANGUE, l);
}

/** Le code a servi (ou n'est pas voulu) : il quitte l'adresse. */
export const oublierInvitation = (): void =>
  history.replaceState(history.state, '', location.pathname + location.search);
