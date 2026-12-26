/** La page des jeux : la nouvelle du moment et les jeux ouverts, réglés par l'admin. */
import { z } from 'zod';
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
      /** Faux : une demande attend encore sa réponse. */
      accepte: z.boolean(),
    }),
  ),
});
export type AmisDuJoueur = z.infer<typeof AmisDuJoueurSchema>;
