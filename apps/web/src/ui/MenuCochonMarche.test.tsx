import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEXTES_MARCHE } from '@foliii/content';
import { actionsCochon, type Ferme } from '@foliii/game-core';
import {
  actionsCabane,
  descriptionEvolution,
  evolutionCabane,
  evolutionVerrouillee,
  MenuCabane,
  nomAgrandir,
} from './MenuCabane';
import { dispositionMenu, MenuCochon } from './MenuCochon';
import { fermeDuMarche, T0 } from './marcheTest';
import { TI } from './textes';

const rien = () => {};

function menu(f: Ferme, id: string) {
  const cochon = f.cochons.find((c) => c.id === id)!;
  return renderToStaticMarkup(
    <MenuCochon
      ref={null}
      cochon={cochon}
      ferme={f}
      bebe={false}
      auNid={false}
      conseille={null}
      onNourrir={rien}
      onEau={rien}
      onCalin={rien}
      actions={actionsCochon(f, id)}
      onGarder={rien}
    />,
  );
}

/** Les libellés écrits sous les disques du cercle. */
const libelles = (html: string) => [...html.matchAll(/rond-texte">([^<]+)</g)].map((m) => m[1]);

describe('menu du cochon d’Inde filtré par actionsCochon (J3)', () => {
  it('sans achat : les cinq soins (plus de Légumes), et Garder dans la fiche d’un bébé né à la ferme', () => {
    const html = menu(fermeDuMarche(), 'bebe-1');
    expect(libelles(html)).toEqual(['Foin', 'Granulés', 'Champignons', 'Câlin', 'Eau']);
    expect(html).toContain(`>${TEXTES_MARCHE.libelles.garder}<`);
    expect(html).toContain('aria-pressed="false"');
  });

  it('après la mangeoire : plus de Foin ; Granulés (comptés) restent ; chacun garde sa place', () => {
    const f = fermeDuMarche({ achats: ['mangeoire'] });
    const html = menu(f, 'bebe-1');
    expect(libelles(html)).toEqual(['Granulés', 'Champignons', 'Câlin', 'Eau']);
    const avant = Object.fromEntries(dispositionMenu().map((d) => [d.bouton, d.angle]));
    for (const d of dispositionMenu(actionsCochon(f, 'bebe-1'))) {
      expect(d.angle).toBe(avant[d.bouton]);
    }
  });

  it('après la mangeoire et l’abreuvoir, avec une envie de foin : Foin revient, pas d’Eau', () => {
    const f = fermeDuMarche({
      achats: ['mangeoire', 'abreuvoir'],
      envie: { cochonId: 'bebe-1', nourriture: 'foin', debut: T0, fin: T0 + 90_000 },
    });
    expect(libelles(menu(f, 'bebe-1'))).toEqual(['Foin', 'Granulés', 'Champignons', 'Câlin']);
  });

  it('gardé : « Ne plus garder », bouton enfoncé ; un héros n’a pas ce bouton', () => {
    const base = fermeDuMarche();
    const f = {
      ...base,
      cochons: base.cochons.map((c) => (c.id === 'bebe-1' ? { ...c, garde: true } : c)),
    };
    const html = menu(f, 'bebe-1');
    expect(html).toContain(`>${TEXTES_MARCHE.libelles.nePlusGarder}<`);
    expect(html).toContain('aria-pressed="true"');
    const heros = menu(base, 'popcorn');
    expect(heros).not.toContain(TEXTES_MARCHE.libelles.garder);
    expect(heros).not.toContain('carte-garder');
  });
});

describe('menu de la cabane', () => {
  function menuCabane(f: Ferme) {
    const e = evolutionCabane(f);
    return renderToStaticMarkup(
      <MenuCabane
        ref={null}
        actions={actionsCabane(e)}
        agrandir={e}
        nettoyerConseille={false}
        onAction={rien}
      />,
    );
  }

  it('niveau 1 : Agrandir le terrain, 150 pièces, cadenas tant que le niveau 3 n’est pas atteint', () => {
    const f = fermeDuMarche();
    const e = evolutionCabane(f);
    expect(e?.achat.id).toBe('cabane');
    expect(actionsCabane(e)).toEqual(['nettoyer', 'construire', 'agrandir']);
    const html = menuCabane(f);
    expect(html).toContain(`aria-label="${TI.cabane}"`);
    expect(html).toContain(`>${TI.nettoyer}<`);
    expect(html).toContain(`>${TEXTES_MARCHE.libelles.agrandir}<`);
    expect(html).toContain(`>${descriptionEvolution(e!.achat)}<`);
    expect(nomAgrandir(e!.achat)).toBe('Agrandir, Agrandir le terrain, 150 pièces');
    expect(html).toContain('>150</span>');
    expect(html).toContain('rond-cadenas');
  });

  it('terrain agrandi : propose le terrain encore plus grand (300 pièces), disponible sans cadenas', () => {
    const f = fermeDuMarche({ achats: ['cabane'], xp: 1000, pieces: 1000 });
    const e = evolutionCabane(f);
    expect(e?.achat.id).toBe('cabaneEtage');
    expect(e?.etat.etat).toBe('disponible');
    const html = menuCabane(f);
    expect(html).toContain('>300</span>');
    expect(html).not.toContain('rond-cadenas');
  });

  it('terrain encore plus grand : propose le terrain géant ; au plus grand : Nettoyer et Construire', () => {
    expect(evolutionCabane(fermeDuMarche({ achats: ['cabane', 'cabaneEtage'] }))?.achat.id).toBe(
      'cabaneManoir',
    );
    const max = fermeDuMarche({ achats: ['cabane', 'cabaneEtage', 'cabaneManoir'] });
    expect(evolutionCabane(max)).toBeNull();
    expect(actionsCabane(evolutionCabane(max))).toEqual(['nettoyer', 'construire']);
    expect(menuCabane(max)).not.toContain('agrandir-cabane');
  });

  it('verrouillé aussi quand l’étape d’avant manque (requiert)', () => {
    expect(evolutionVerrouillee({ etat: 'requiert', achat: 'cabane' })).toBe(true);
    expect(evolutionVerrouillee({ etat: 'pasAssez', manque: 3 })).toBe(false);
  });
});
