/** Parties comptées par les jeux et statistiques de l'admin. */
import { z } from 'zod';
import { NIVEAUX_CANNON_MAX } from './cannon';
import { NIVEAUX_GUARD_MAX } from './guard';
import { NIVEAUX_MACHINE_MAX } from './machine';
import { NiveauMetalSchema } from './metal';
import { NIVEAUX_POP_MAX } from './pop';
import { NIVEAUX_STEAM_MAX } from './steam';
import { NIVEAUX_TRICYCLE_MAX } from './tricycle';

/** Les jeux où l'on gagne ou rate un niveau (pas la ferme). */
export const JeuANiveauxSchema = z.enum([
  'metal',
  'pop',
  'guard',
  'tricycle',
  'machine',
  'steam',
  'cannon',
]);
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

const NIVEAUX_MAX = {
  pop: NIVEAUX_POP_MAX,
  guard: NIVEAUX_GUARD_MAX,
  tricycle: NIVEAUX_TRICYCLE_MAX,
  machine: NIVEAUX_MACHINE_MAX,
  steam: NIVEAUX_STEAM_MAX,
  cannon: NIVEAUX_CANNON_MAX,
};
/** Ce niveau existe : sinon n'importe quel mot arriverait sur l'écran de l'admin. */
export const niveauExiste = (jeu: JeuANiveaux, niveau: string): boolean =>
  jeu === 'metal'
    ? NiveauMetalSchema.safeParse(niveau).success
    : /^[1-9][0-9]*$/.test(niveau) && Number(niveau) <= NIVEAUX_MAX[jeu];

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
