/** La page des jeux : la nouvelle du moment et les jeux ouverts, réglés par l'admin. */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { HorodatageSchema } from './compte';

export const ANNONCE_MAX_CARACTERES = 300;

/** Pourquoi un joueur ne peut pas entrer dans un jeu : pas encore pour lui, ou fermé pour tous. */
export const JeuFermeSchema = z.enum(['bientot', 'travaux']);
export type JeuFerme = z.infer<typeof JeuFermeSchema>;

/** `GET /api/accueil` : ce que ce joueur-là voit. */
export const AccueilSchema = z.object({
  annonce: z.object({ id: z.number().int().positive(), texte: z.string() }).nullable(),
  /** Par id de jeu ; absent : ouvert. */
  fermes: z.record(z.string(), JeuFermeSchema),
});
export type Accueil = z.infer<typeof AccueilSchema>;

/** `GET /api/admin/annonce`. */
export const AnnonceAdminSchema = z.object({
  annonce: z
    .object({ id: z.number().int().positive(), texte: z.string(), finitLe: HorodatageSchema })
    .nullable(),
});
export type AnnonceAdmin = z.infer<typeof AnnonceAdminSchema>;

/** `POST /api/admin/annonce` → `AnnonceAdminSchema` ; remplace celle d'avant. */
export const PublierAnnonceSchema = z.object({
  texte: z.string().trim().min(1).max(ANNONCE_MAX_CARACTERES),
  /** Une des durées de `ANNONCE.jours`, vérifiée par l'API. */
  jours: z.number().int(),
});
export type PublierAnnonce = z.infer<typeof PublierAnnonceSchema>;

export const AccesJeuSchema = z.enum(['tous', 'testeurs', 'ferme']);
export type AccesJeu = z.infer<typeof AccesJeuSchema>;

/** `GET /api/admin/jeux` : par id de jeu ; absent : ouvert à tous. */
export const AccesJeuxSchema = z.object({ acces: z.record(z.string(), AccesJeuSchema) });
export type AccesJeux = z.infer<typeof AccesJeuxSchema>;

/** `PUT /api/admin/jeux/:jeu` → `OkSchema`. */
export const ReglerAccesSchema = z.object({ acces: AccesJeuSchema });

/** `PUT /api/admin/joueurs/:id/testeur` → `OkSchema`. */
export const ReglerTesteurSchema = z.object({ testeur: z.boolean() });

/** `GET /api/admin/joueurs/:id/amis` (`PUT` et `DELETE …/amis/:autre` → `OkSchema`). */
export const AmisDuJoueurSchema = z.object({
  amis: z.array(
    z.object({
      id: z.uuid(),
      pseudo: z.string(),
      avatar: AvatarLuSchema,
      /** Faux : une demande attend encore sa réponse. */
      accepte: z.boolean(),
    }),
  ),
});
export type AmisDuJoueur = z.infer<typeof AmisDuJoueurSchema>;

/** `PUT /api/admin/joueurs/:id/pause` → `OkSchema`. */
export const ReglerPauseSchema = z.object({ pause: z.boolean() });

/** `DELETE /api/admin/joueurs/:id` → `OkSchema` : le pseudo recopié, pour être sûr. */
export const EffacerJoueurSchema = z.object({ pseudo: z.string() });

/** `GET /api/admin/joueurs/:id/sauvegardes` (`POST …/sauvegardes/:sauvegarde` → `OkSchema`). */
export const SauvegardesSchema = z.object({
  /** La ferme : son niveau, et comment elle était à la fin des jours joués. */
  ferme: z.object({
    niveau: z.number().int().nullable(),
    jours: z.array(
      z.object({
        id: z.number().int().positive(),
        faiteLe: HorodatageSchema,
        niveau: z.number().int(),
      }),
    ),
  }),
  /** Les parties de Popcorn Metal effacées. */
  metal: z.array(
    z.object({
      id: z.number().int().positive(),
      faiteLe: HorodatageSchema,
      /** Niveaux finis dedans. */
      finis: z.number().int().min(0),
    }),
  ),
});
export type Sauvegardes = z.infer<typeof SauvegardesSchema>;
