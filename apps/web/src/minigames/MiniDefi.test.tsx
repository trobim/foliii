import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEXTES } from '@foliii/content';
import { MiniDefi } from './index';

describe('MiniDefi (premier écran : démonstration)', () => {
  for (const id of ['biberon', 'tri'] as const) {
    it(`${id} : dialogue nommé, consigne, « C'est parti » et « Passer »`, () => {
      const html = renderToStaticMarkup(<MiniDefi id={id} graine={1} onFini={() => {}} />);
      const t = TEXTES.miniDefis;
      expect(html).toContain('role="dialog"');
      expect(html).toContain(`aria-label="${t[id].titre}"`);
      expect(html).toContain(t[id].consigne);
      expect(html).toContain(t.commencer);
      expect(html).toContain('Passer');
      expect(html).toContain('data-phase="demo"');
    });
  }

  it('coupe les animations en mouvement réduit', () => {
    const html = renderToStaticMarkup(
      <MiniDefi id="tri" graine={1} onFini={() => {}} mouvementReduit />,
    );
    expect(html).toContain('md-calme');
  });
});
