import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MINI_DEFIS, TEXTES } from '@foliii/content';
import { Biberon } from './Biberon';
import { yNiveau } from './Dessins';
import { MiniDefi } from './index';
import { PanneauFin } from './MiniDefi';
import { tirerTrait } from './logique';
import { TriLegumes } from './TriLegumes';

const t = TEXTES.miniDefis;

describe('MiniDefi (premier écran : démonstration)', () => {
  for (const id of ['biberon', 'tri'] as const) {
    it(`${id} : dialogue nommé, consigne, « C'est parti » et « Passer »`, () => {
      const html = renderToStaticMarkup(<MiniDefi id={id} graine={1} onFini={() => {}} />);
      expect(html).toContain('role="dialog"');
      expect(html).toContain(`aria-label="${t[id].titre}"`);
      expect(html).toContain(t[id].consigne);
      expect(html).toContain(t.commencer);
      expect(html).toContain('Passer');
      expect(html).toContain('data-phase="demo"');
    });
  }

  it('la démo du tri montre les trois cibles et un légume pourri', () => {
    const html = renderToStaticMarkup(<MiniDefi id="tri" graine={1} onFini={() => {}} />);
    for (const c of ['gauche', 'centre', 'droite']) expect(html).toContain(`md-demo-bac ${c}`);
    expect(html).toContain('md-demo-legume pourri');
  });

  it('la démo du biberon place le trait de la démo', () => {
    const html = renderToStaticMarkup(<MiniDefi id="biberon" graine={1} onFini={() => {}} />);
    expect(html).toContain(`M22 ${yNiveau(MINI_DEFIS.biberon.trait)}h76`);
  });

  it('coupe les animations en mouvement réduit', () => {
    const html = renderToStaticMarkup(
      <MiniDefi id="tri" graine={1} onFini={() => {}} mouvementReduit />,
    );
    expect(html).toContain('md-calme');
  });
});

describe('écrans de jeu', () => {
  it('tri : trois cibles nommées (carottes, poubelle, salades) et un légume sur le tapis', () => {
    const html = renderToStaticMarkup(
      <TriLegumes graine={1} actif={false} onResultat={() => {}} />,
    );
    for (const c of ['gauche', 'centre', 'droite']) expect(html).toContain(`md-bac ${c}`);
    expect(html).toContain(t.ecran.gauche);
    expect(html).toContain(t.ecran.centre);
    expect(html).toContain(t.ecran.droite);
    expect(html).toMatch(/class="md-legume (carotte|salade)"/);
    expect(html.match(/<li/g)).toHaveLength(MINI_DEFIS.tri.legumes);
  });

  it('biberon : le trait vient de la graine de la partie', () => {
    for (const graine of [1, 2]) {
      const html = renderToStaticMarkup(
        <Biberon graine={graine} actif={false} onResultat={() => {}} />,
      );
      expect(html).toContain(`M22 ${yNiveau(tirerTrait(graine))}h76`);
    }
  });
});

describe('fin de partie (règle de Fabio : raté = on rejoue)', () => {
  const rien = () => {};
  for (const id of ['biberon', 'tri'] as const) {
    it(`${id} raté : message « rate » et un seul gros bouton « Rejouer », rien ne sort`, () => {
      let sorties = 0;
      const html = renderToStaticMarkup(
        <PanneauFin id={id} reussi={false} onContinuer={() => sorties++} onRejouer={rien} />,
      );
      expect(html).toContain(t[id].rate);
      expect(html).toContain('md-fin rate');
      expect(html.match(/<button/g)).toHaveLength(1);
      expect(html).toMatch(/<button[^>]*class="bouton md-rejouer"[^>]*>Rejouer<\/button>/);
      expect(t.rejouer).toBe('Rejouer');
      expect(html).not.toContain(t.ecran.continuer);
      expect(sorties).toBe(0);
    });

    it(`${id} réussi : message « reussi », toucher pour continuer, pas de « Rejouer »`, () => {
      const html = renderToStaticMarkup(
        <PanneauFin id={id} reussi onContinuer={rien} onRejouer={rien} />,
      );
      expect(html).toContain(t[id].reussi);
      expect(html).toContain('md-fin reussi');
      expect(html).toContain(t.ecran.continuer);
      expect(html).not.toContain('md-rejouer');
    });
  }
});
