import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  sign,
} from 'node:crypto';
import type { Abonnement } from '@foliii/protocol';

/**
 * Web Push : écrire à un appareil par le service de son navigateur (Google, Apple, Mozilla,
 * Microsoft), gratuit et sans compte. Le message est chiffré pour l'appareil seul (RFC 8291) et
 * l'envoi signé par nos clés (VAPID, RFC 8292). Fait ici avec node:crypto : aucun paquet en plus
 * côté serveur.
 */

/** En base64url : le point public (65 octets) et le secret (32 octets). */
export type ClesVapid = { publique: string; privee: string };

/** `perdu` : l'appareil a refusé ou désinstallé, on l'oublie. */
export type ResultatEnvoi = 'ok' | 'perdu' | 'echec';
export type Pousser = (
  abonnement: Abonnement,
  message: string,
  cles: ClesVapid,
) => Promise<ResultatEnvoi>;

const b64 = (x: Buffer | string) => Buffer.from(x).toString('base64url');
const octets = (x: string) => Buffer.from(x, 'base64url');

/** Un service qui ne répond pas ne doit pas faire attendre le joueur qui offre un cadeau. */
const PATIENCE_MS = 3000;
/** Un appareil éteint la reçoit en se rallumant, dans la journée ; après, elle ne sert plus. */
const GARDER_S = 24 * 60 * 60;
/** Une signature vaut au plus 24 h. */
const SIGNATURE_S = 12 * 60 * 60;

export function nouvellesCles(): ClesVapid {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const { x, y, d } = privateKey.export({ format: 'jwk' });
  return { publique: b64(Buffer.concat([Buffer.of(4), octets(x!), octets(y!)])), privee: d! };
}

/** Chiffre pour l'appareil (RFC 8291, aes128gcm). `tirage` : pour vérifier l'exemple de la norme. */
export function chiffrer(
  { p256dh, auth }: Abonnement['keys'],
  message: string,
  tirage?: { privee: string; sel: string },
): Buffer {
  const ephemere = createECDH('prime256v1');
  if (tirage) ephemere.setPrivateKey(octets(tirage.privee));
  else ephemere.generateKeys();
  const sel = tirage ? octets(tirage.sel) : randomBytes(16);
  const nous = ephemere.getPublicKey();
  const eux = octets(p256dh);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), eux, nous]);
  const commun = Buffer.from(
    hkdfSync('sha256', ephemere.computeSecret(eux), octets(auth), info, 32),
  );
  const tirer = (quoi: string, taille: number) =>
    Buffer.from(hkdfSync('sha256', commun, sel, `Content-Encoding: ${quoi}\0`, taille));
  const c = createCipheriv('aes-128-gcm', tirer('aes128gcm', 16), tirer('nonce', 12));
  // L'octet 2 marque la fin du seul morceau.
  const corps = Buffer.concat([c.update(message), c.update(Buffer.of(2)), c.final()]);
  const taille = Buffer.alloc(4);
  taille.writeUInt32BE(4096);
  return Buffer.concat([sel, taille, Buffer.of(nous.length), nous, corps, c.getAuthTag()]);
}

/** L'en-tête qui prouve que l'envoi vient de nous. `site` : à qui le service peut écrire. */
export function signature(
  endpoint: string,
  site: string,
  { publique, privee }: ClesVapid,
  maintenant: number,
): string {
  const point = octets(publique);
  const cle = createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: b64(point.subarray(1, 33)),
      y: b64(point.subarray(33)),
      d: privee,
    },
  });
  const jeton = [
    { typ: 'JWT', alg: 'ES256' },
    {
      aud: new URL(endpoint).origin,
      exp: Math.floor(maintenant / 1000) + SIGNATURE_S,
      sub: site,
    },
  ]
    .map((x) => b64(JSON.stringify(x)))
    .join('.');
  const s = sign('sha256', Buffer.from(jeton), { key: cle, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${jeton}.${b64(s)}, k=${publique}`;
}

export const creerPousser =
  (site: string): Pousser =>
  async ({ endpoint, keys }, message, cles) => {
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: signature(endpoint, site, cles, Date.now()),
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: String(GARDER_S),
          Urgency: 'normal',
        },
        body: new Uint8Array(chiffrer(keys, message)),
        // L'adresse vient du navigateur : on ne la suit pas ailleurs.
        redirect: 'manual',
        signal: AbortSignal.timeout(PATIENCE_MS),
      });
      if (r.ok) return 'ok';
      if (r.status === 404 || r.status === 410) return 'perdu';
      // Jamais l'adresse : elle suffit pour écrire à cet appareil.
      console.error('[api] notification refusée :', new URL(endpoint).hostname, r.status);
      return 'echec';
    } catch (e) {
      console.error('[api] notification :', new URL(endpoint).hostname, (e as Error).name);
      return 'echec';
    }
  };
