import { JetonParentsSchema } from '@foliii/protocol';

/**
 * La page des parents ouverte avec le code, sur l'appareil de l'enfant : le secret n'est ni dans
 * l'adresse ni gardé. La page des jeux le pose, la page des parents le prend une seule fois.
 */
const CLE = 'foliii.parents.ici';

export function ouvrirIci(jeton: string): void {
  sessionStorage.setItem(CLE, jeton);
  location.assign('/parents/');
}

export function prendreIci(): string | null {
  try {
    const jeton = JetonParentsSchema.safeParse(sessionStorage.getItem(CLE)).data ?? null;
    sessionStorage.removeItem(CLE);
    return jeton;
  } catch {
    return null;
  }
}
