/** Plantages des jeux : envoyés par l'appareil, lus par l'admin. Jamais rien sur le joueur. */
import { z } from 'zod';

export const MOMENTS_PLANTAGE = ['ouverture', 'partie'] as const;
export const APPAREILS = [
  'iphone',
  'ipad',
  'telephoneAndroid',
  'tabletteAndroid',
  'ordinateur',
] as const;
export const NAVIGATEURS = ['safari', 'chrome', 'firefox', 'edge', 'samsung', 'autre'] as const;

export const MESSAGE_PLANTAGE_MAX = 300;
export const TRACE_PLANTAGE_MAX = 600;

/** `POST /api/plantages` → `OkSchema`. */
export const PlantageSchema = z.object({
  /** L'id du jeu, ou « accueil » pour la page des jeux. */
  jeu: z.string().regex(/^[a-z]{1,20}$/),
  /** En s'ouvrant, ou en pleine partie. */
  moment: z.enum(MOMENTS_PLANTAGE),
  /** Sans caractère invisible ni moitié d'émoji : la base les refuse. */
  message: z
    .string()
    .min(1)
    .max(MESSAGE_PLANTAGE_MAX)
    .regex(/^[^\p{Cc}\p{Cs}]*$/u),
  /** Où dans le code : un fichier, une ligne et une colonne par ligne. */
  trace: z
    .string()
    .max(TRACE_PLANTAGE_MAX)
    .regex(/^[\w./:@ \n-]*$/),
  appareil: z.enum(APPAREILS),
  navigateur: z.enum(NAVIGATEURS),
  /** La première fois sur cet appareil : on compte les appareils sans les reconnaître. */
  neuf: z.boolean(),
  /** Quand c'est arrivé, parfois sans Internet. */
  le: z.iso.datetime(),
});
export type Plantage = z.infer<typeof PlantageSchema>;

const Compte = z.number().int().min(0);
export const PlantageVuSchema = z.object({
  id: z.number().int(),
  jeu: z.string(),
  moment: z.enum(MOMENTS_PLANTAGE),
  message: z.string(),
  trace: z.string(),
  version: z.string(),
  fois: Compte,
  appareils: Compte,
  /** Le plus touché d'abord. */
  sur: z.array(
    z.object({ appareil: z.enum(APPAREILS), navigateur: z.enum(NAVIGATEURS), fois: Compte }),
  ),
  premierLe: z.string(),
  dernierLe: z.string(),
  repare: z.boolean(),
  /** Réparé, puis arrivé encore. */
  revenu: z.boolean(),
});
export type PlantageVu = z.infer<typeof PlantageVuSchema>;

/** `GET /api/admin/plantages`, le plus récent d'abord. */
export const ListePlantagesSchema = z.object({ plantages: z.array(PlantageVuSchema) });
export type ListePlantages = z.infer<typeof ListePlantagesSchema>;
