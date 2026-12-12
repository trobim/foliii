import { PSEUDOS_INTERDITS } from '@foliii/content';
import { clePseudo } from '@foliii/protocol';

/** Alphabet des codes générés : sans 0/O, 1/I/L, faciles à recopier par un enfant. */
export const ALPHABET_CODES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** `n` caractères tirés au hasard (crypto.getRandomValues, sans biais). */
export function tirerCaracteres(n: number): string {
  const taille = ALPHABET_CODES.length;
  const limite = 256 - (256 % taille);
  let resultat = '';
  while (resultat.length < n) {
    const octets = crypto.getRandomValues(new Uint8Array(n * 2));
    for (const o of octets) {
      if (o < limite && resultat.length < n) resultat += ALPHABET_CODES[o % taille];
    }
  }
  return resultat;
}

/** Code d'invitation `XXXX-XXXX-XXXX`. */
export const nouveauCodeInvitation = () =>
  [tirerCaracteres(4), tirerCaracteres(4), tirerCaracteres(4)].join('-');

/** Code secret temporaire donné par l'admin à un joueur qui a oublié le sien. */
export const nouveauCodeTemporaire = () => tirerCaracteres(8);

/** Empreinte SHA-256 (hex) d'un code d'invitation, après trim et mise en majuscules. */
export async function empreinte(code: string): Promise<string> {
  const octets = new TextEncoder().encode(code.trim().toUpperCase());
  const hash = await crypto.subtle.digest('SHA-256', octets);
  return [...new Uint8Array(hash)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

/**
 * Pseudo autorisé ? Clé du pseudo sans les tirets : refusé s'il est égal à un mot interdit, ou
 * s'il contient un mot interdit de 4 lettres ou plus (« con » seul est refusé, « Conan » non).
 */
export function pseudoAutorise(pseudo: string): boolean {
  const cle = clePseudo(pseudo).replace(/-/g, '');
  return !PSEUDOS_INTERDITS.some((mot) => cle === mot || (mot.length >= 4 && cle.includes(mot)));
}
