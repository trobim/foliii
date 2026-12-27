/** Champions Foliii : le classement entre amis de tous les jeux (page des jeux). */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';

/**
 * Plafond de niveaux gagnés montrés dans un jeu : les niveaux de Popcorn Pop viennent du
 * navigateur et n'ont pas de fin, le plafond écarte seulement les nombres absurdes.
 */
export const NIVEAUX_CHAMPIONS_MAX = 9_999;

/** Une ligne : moi ou un ami accepté, avec ses niveaux gagnés dans chaque jeu. */
export const LigneChampionsSchema = z.object({
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  moi: z.boolean(),
  /**
   * Par id de jeu. `metal` compte tous les niveaux finis, dont `metalFacile` seulement en facile et
   * `metalDifficile` en difficile. Texte libre : une page déjà ouverte ignore ce qui est ajouté depuis.
   */
  niveaux: z.record(z.string(), z.number().int().min(0).max(NIVEAUX_CHAMPIONS_MAX)),
});
export type LigneChampions = z.infer<typeof LigneChampionsSchema>;

/** GET /api/champions : moi et mes amis, dans aucun ordre (la page compte les points et trie). */
export const ChampionsSchema = z.object({ lignes: z.array(LigneChampionsSchema) });
export type Champions = z.infer<typeof ChampionsSchema>;
