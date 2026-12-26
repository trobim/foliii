/** Les notifications : chaque appareil s'inscrit, avec ses propres choix. */
import { z } from 'zod';

/** Les mêmes que `GENRES_NOTIFICATIONS` (content). */
export const GenreNotificationSchema = z.enum(['amis', 'messages', 'nouveau', 'records', 'cadeau']);

/**
 * Les services qui portent les notifications jusqu'aux appareils : Chrome et Android, Firefox,
 * Safari, Edge. Notre serveur n'écrit à aucune autre adresse : le nom du site va jusqu'au premier
 * « / », sans port ni identifiant, et jamais en punycode (un « xn-- » mal formé fait lever `new URL`).
 */
const ADRESSE_DE_SERVICE =
  /^https:\/\/(?!\S*xn--)(fcm\.googleapis\.com|[a-z0-9.-]+\.(push\.services\.mozilla|push\.apple|notify\.windows)\.com)\/\S*$/;
const AdresseSchema = z.string().max(1000).regex(ADRESSE_DE_SERVICE);

/** Ce que rend `PushSubscription.toJSON()` : l'adresse de l'appareil et ses clés publiques. */
export const AbonnementSchema = z.object({
  endpoint: AdresseSchema,
  keys: z.object({
    // Un point de la courbe P-256 (65 octets) et un secret (16 octets), en base64url.
    p256dh: z.string().regex(/^B[\w-]{86}$/),
    auth: z.string().regex(/^[\w-]{22}$/),
  }),
});
export type Abonnement = z.infer<typeof AbonnementSchema>;

/** `PUT /api/notifications/appareil` → `OkSchema` : inscrit cet appareil, ou change ses choix. */
export const InscrireAppareilSchema = z.object({
  abonnement: AbonnementSchema,
  choix: z.array(GenreNotificationSchema).max(5),
  langue: z.enum(['fr', 'en', 'de', 'pt', 'tr']),
  /** « Europe/Zurich » : pour ne rien envoyer la nuit. */
  fuseau: z.string().min(1).max(60),
});
export type InscrireAppareil = z.infer<typeof InscrireAppareilSchema>;

/** `POST /api/notifications/oublier` → `OkSchema`. */
export const OublierAppareilSchema = z.object({ endpoint: AdresseSchema });

/** `GET /api/notifications/cle` : la clé publique du serveur, demandée par le navigateur. */
export const CleNotificationsSchema = z.object({ cle: z.string().regex(/^B[\w-]{86}$/) });
export type CleNotifications = z.infer<typeof CleNotificationsSchema>;
