import { existsSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { adresseAvatar } from '@foliii/navigateur';
import { AVATARS } from '@foliii/protocol';
import { ChoisirAvatar } from './ChoisirAvatar';

describe('les avatars', () => {
  it('chacun a son image', () => {
    for (const a of AVATARS) {
      const image = new URL(`../../public${adresseAvatar(a)}`, import.meta.url);
      expect(existsSync(image), a).toBe(true);
    }
  });

  it('s’ouvre sur le style de l’avatar choisi, un seul avatar enfoncé', () => {
    const html = renderToStaticMarkup(<ChoisirAvatar choisi="dessin-rock" onChoisir={() => {}} />);
    expect(html).toMatch(/aria-pressed="true">Dessin</);
    expect(html.match(/<img[^>]*src="\/avatars\/dessin-/g)).toHaveLength(16);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
  });
});
