import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { VILLAGEOIS } from '@foliii/content';
import { MODELES } from './Modele';
import { MODELE_VILLAGEOIS } from './Villageois';

const publicDir = fileURLToPath(new URL('../../public', import.meta.url));

describe('villageois en vrais modèles 3D', () => {
  it('chaque villageois a son modèle Meshy, et le fichier existe', () => {
    for (const v of VILLAGEOIS) {
      const nom = MODELE_VILLAGEOIS[v.id];
      expect(nom, v.id).toBeDefined();
      expect(existsSync(publicDir + MODELES[nom]), MODELES[nom]).toBe(true);
      // Ils bougent : ombre en direct par leur silhouette allégée.
      const ombre = MODELES[nom].replace('.glb', '-ombre.glb');
      expect(existsSync(publicDir + ombre), ombre).toBe(true);
    }
  });

  it('chaque villageois a un modèle différent', () => {
    const noms = VILLAGEOIS.map((v) => MODELE_VILLAGEOIS[v.id]);
    expect(new Set(noms).size).toBe(VILLAGEOIS.length);
  });
});
