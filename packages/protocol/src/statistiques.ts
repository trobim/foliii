/** Parties comptées par les jeux et statistiques de l'admin. */
import { z } from 'zod';

/** Les jeux où l'on gagne ou rate un niveau (pas la ferme). */
export const JeuANiveauxSchema = z.enum(['metal', 'pop', 'guard', 'tricycle', 'machine']);
export type JeuANiveaux = z.infer<typeof JeuANiveauxSchema>;

export const PartieFinieSchema = z.object({
  /** Tiré par le jeu : la même partie renvoyée ne compte qu'une fois. */
  id: z.uuid(),
  jeu: JeuANiveauxSchema,
  /** Le numéro du niveau, ou son nom dans Popcorn Metal. */
  niveau: z.string().regex(/^[a-z0-9]{1,20}$/),
  gagne: z.boolean(),
  /** Le jour où elle a été jouée (AAAA-MM-JJ), parfois sans Internet. Jamais l'heure. */
  jour: z.iso.date(),
});
export type PartieFinie = z.infer<typeof PartieFinieSchema>;

export const PARTIES_PAR_ENVOI = 50;
/** `POST /api/parties` → `OkSchema`. */
export const NoterPartiesSchema = z.object({
  parties: z.array(PartieFinieSchema).min(1).max(PARTIES_PAR_ENVOI),
});

const Compte = z.number().int().min(0);
/** `GET /api/admin/statistiques?jours=7` : des nombres, jamais un nom de joueur. */
export const StatistiquesSchema = z.object({
  /** Joueurs venus dans un jeu au moins. */
  joueurs: Compte,
  /** Niveaux gagnés, chacun une fois par joueur. */
  gagnes: Compte,
  /** Joueurs venus, par id de jeu ; absent : personne. */
  jeux: z.record(z.string(), Compte),
  /** Là où l'on bloque, le pire d'abord. */
  bloques: z.array(
    z.object({
      jeu: JeuANiveauxSchema,
      niveau: z.string(),
      /** Joueurs qui l'ont essayé, ceux qui y bloquent, et ceux qui ne l'ont pas encore gagné. */
      joueurs: Compte,
      bloques: Compte,
      pasGagne: Compte,
    }),
  ),
});
export type Statistiques = z.infer<typeof StatistiquesSchema>;
