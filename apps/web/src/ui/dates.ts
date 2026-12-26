import { langue, LOCALES } from '@foliii/langues';

const JOUR_MS = 24 * 60 * 60 * 1000;
const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Date courte (jour et mois, année si on la demande), dans le fuseau de l'appareil. */
export const dateCourte = (iso: string, year?: 'numeric') =>
  new Date(iso).toLocaleDateString(LOCALES[langue()], { day: 'numeric', month: 'short', year });

/** « aujourd'hui », « hier », « il y a 3 jours »… dans la langue du joueur. */
export function depuisQuand(iso: string, maintenant = new Date()): string {
  const jours = Math.max(0, Math.round((minuit(maintenant) - minuit(new Date(iso))) / JOUR_MS));
  return new Intl.RelativeTimeFormat(LOCALES[langue()], { numeric: 'auto' }).format(-jours, 'day');
}

/** La même chose, seule sur sa ligne : avec une majuscule. */
export function depuisQuandSeul(iso: string): string {
  const quand = depuisQuand(iso);
  return quand.charAt(0).toLocaleUpperCase(LOCALES[langue()]) + quand.slice(1);
}
