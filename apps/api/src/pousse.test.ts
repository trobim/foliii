import { createPublicKey, verify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { AbonnementSchema } from '@foliii/protocol';
import { chiffrer, nouvellesCles, signature } from './pousse.ts';

describe('Web Push', () => {
  it('chiffre comme l’exemple de la norme (RFC 8291, annexe A)', () => {
    const corps = chiffrer(
      {
        p256dh:
          'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      'When I grow up, I want to be a watermelon',
      { privee: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', sel: 'DGv6ra1nlYgDCS1FRnbzlw' },
    );
    expect(corps.toString('base64url')).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });

  it('signe pour le service de l’appareil, avec nos clés', () => {
    const cles = nouvellesCles();
    const t = Date.UTC(2026, 11, 26);
    const entete = signature('https://web.push.apple.com/abc', 'https://foliii.test', cles, t);
    const [, haut, corps, sceau, k] = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(
      entete,
    )!;
    expect(k).toBe(cles.publique);
    expect(JSON.parse(Buffer.from(corps!, 'base64url').toString())).toEqual({
      aud: 'https://web.push.apple.com',
      exp: t / 1000 + 12 * 3600,
      sub: 'https://foliii.test',
    });
    const point = Buffer.from(cles.publique, 'base64url');
    const cle = createPublicKey({
      format: 'jwk',
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: point.subarray(1, 33).toString('base64url'),
        y: point.subarray(33).toString('base64url'),
      },
    });
    expect(
      verify(
        'sha256',
        Buffer.from(`${haut}.${corps}`),
        { key: cle, dsaEncoding: 'ieee-p1363' },
        Buffer.from(sceau!, 'base64url'),
      ),
    ).toBe(true);
  });

  it('n’écrit qu’aux services des navigateurs', () => {
    const lire = (endpoint: string) =>
      AbonnementSchema.safeParse({
        endpoint,
        keys: { p256dh: nouvellesCles().publique, auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
      }).success;
    for (const bon of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://web.push.apple.com/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ])
      expect(lire(bon), bon).toBe(true);
    for (const mauvais of [
      'http://fcm.googleapis.com/a',
      'https://fcm.googleapis.com.exemple.ch/a',
      'https://exemple.ch/push.apple.com/a',
      'https://fcm.googleapis.com:8443/a',
      'https://moi@fcm.googleapis.com/a',
      'https://169.254.169.254/latest',
    ])
      expect(lire(mauvais), mauvais).toBe(false);
  });
});
