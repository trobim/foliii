import { describe, expect, it, vi } from 'vitest';

describe('Zod sans compilation à la volée (CSP sans unsafe-eval)', () => {
  it('ne crée jamais de fonction avec `new Function` en relisant une ferme', async () => {
    vi.resetModules();
    await import('@foliii/navigateur/zodSansJit');
    const espion = vi.spyOn(globalThis, 'Function');
    const { FermeSchema } = await import('@foliii/protocol');
    const { creerFerme } = await import('@foliii/game-core');
    expect(FermeSchema.safeParse(creerFerme(0)).success).toBe(true);
    expect(espion).not.toHaveBeenCalled();
    expect(
      (globalThis as { __zod_globalConfig?: { jitless?: boolean } }).__zod_globalConfig,
    ).toMatchObject({ jitless: true });
    espion.mockRestore();
  });
});
