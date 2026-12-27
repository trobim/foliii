import {
  CODES_SECRETS_FACILES,
  PSEUDOS_INTERDITS,
  PSEUDOS_INTERDITS_PARTOUT,
} from '@foliii/content';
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

/** Le secret du lien des parents (près de 119 bits : il ne se devine pas). */
export const nouveauJeton = () => tirerCaracteres(24);

/** Empreinte SHA-256 (hex) d'un code d'invitation, après trim et mise en majuscules. */
export async function empreinte(code: string): Promise<string> {
  const octets = new TextEncoder().encode(code.trim().toUpperCase());
  const hash = await crypto.subtle.digest('SHA-256', octets);
  return [...new Uint8Array(hash)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

/** Chiffres « leet » ramenés en lettres pour comparer aux mots interdits. */
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' };

/**
 * Clé de comparaison aux mots interdits : clé du pseudo (minuscules, sans accents), sans les
 * tirets, chiffres « leet » ramenés en lettres (« M3rd-e » → « merde »).
 */
export const cleInterdits = (pseudo: string) =>
  clePseudo(pseudo)
    .replace(/-/g, '')
    .replace(/[013457]/g, (ch) => LEET[ch] ?? ch);

/**
 * Pseudo autorisé ? Refusé si sa clé est ÉGALE à un mot de `PSEUDOS_INTERDITS` (noms réservés,
 * mots courts : « con » refusé, « Conan » accepté), ou CONTIENT un mot de
 * `PSEUDOS_INTERDITS_PARTOUT`.
 */
export function pseudoAutorise(pseudo: string): boolean {
  const cle = cleInterdits(pseudo);
  return (
    !PSEUDOS_INTERDITS.includes(cle) && !PSEUDOS_INTERDITS_PARTOUT.some((m) => cle.includes(m))
  );
}

/** Code secret trop facile à deviner (liste `CODES_SECRETS_FACILES`, comparée en minuscules). */
export const codeSecretFacile = (code: string) =>
  CODES_SECRETS_FACILES.includes(code.toLowerCase());
