import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { AUTOCOLLANTS, COURONNE, imageAutocollant, JEUX } from '@foliii/content';
import { expect, it } from 'vitest';

it('chaque autocollant, chaque page, la couronne et l’album ont leur image', () => {
  const ids = [...AUTOCOLLANTS.map((a) => a.id), ...JEUX.map(({ id }) => `fond-${id}`)];
  for (const id of [...ids, COURONNE, 'album'])
    expect(existsSync(join('public', imageAutocollant(id))), id).toBe(true);
});
