import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ACHATS,
  AGRANDISSEMENTS_GARDE_MANGER,
  CONSTRUCTIONS,
  POTS_ACHETABLES,
  TEXTES_MARCHE,
  type Achat,
} from '@foliii/content';
import { agir, etatAchat, type Ferme } from '@foliii/game-core';
import {
  achatConstruction,
  CarteConstruction,
  Catalogue,
  idsCatalogue,
  pointsConfort,
  TC,
} from './Construire';
import { aUneIllustration } from './Illustrations';
import { estConstruction, VIGNETTES_CONSTRUCTION } from './constructions';
import { CarteAchat, DESSIN_ACHAT } from './MarcheCartes';
import { fermeDuMarche, T0 } from './marcheTest';
import { TI } from './textes';

const rien = () => {};
const L = TEXTES_MARCHE.libelles;

/** Une ferme de niveau 5 (tout est débloqué), cabane agrandie (la grille aussi), avec ces pièces. */
function niveau5(pieces: number): Ferme {
  const f = fermeDuMarche({ xp: 420, pieces: pieces + 150 });
  const r = agir(f, { type: 'acheter', achat: 'cabane' }, T0);
  expect(r.ok).toBe(true);
  return r.ferme;
}

/** Achète (game-core) et rend la ferme d'après. */
function acheter(f: Ferme, achat: (typeof CONSTRUCTIONS)[number]): Ferme {
  const r = agir(f, { type: 'acheter', achat }, T0);
  expect(r.ok).toBe(true);
  return r.ferme;
}

const catalogue = (f: Ferme) =>
  renderToStaticMarkup(<Catalogue ferme={f} onChoisir={rien} onFermer={rien} />);

/** La carte du catalogue d'une construction (le <li> entier). */
const carte = (html: string, id: string) =>
  html.match(new RegExp(`<li[^>]*data-testid="construction-${id}"[\\s\\S]*?</li>`))?.[0] ?? '';

describe('catalogue « Construire » (J6)', () => {
  it('les 6 constructions, dans l’ordre de CONSTRUCTIONS, chacune avec sa vignette', () => {
    expect(CONSTRUCTIONS).toHaveLength(6);
    const html = catalogue(niveau5(1000));
    const ordre = [...html.matchAll(/data-testid="construction-(\w+)"/g)].map((m) => m[1]);
    // Puis le prochain petit pot (voir plus bas).
    expect(ordre).toEqual([...CONSTRUCTIONS, 'pot3']);
    for (const id of CONSTRUCTIONS) {
      expect(VIGNETTES_CONSTRUCTION[id]).toBeTruthy();
      expect(carte(html, id)).toContain(achatConstruction(id).nom);
      expect(estConstruction(id)).toBe(true);
    }
    expect(estConstruction('mangeoire')).toBe(false);
    expect(html).toContain('role="dialog"');
    expect(html).toContain(`aria-label="${TI.construire}"`);
    expect(html).toContain(`aria-label="${TI.fermer}"`);
  });

  it('chaque construction est un achat « construire » qui donne du confort', () => {
    for (const id of CONSTRUCTIONS) {
      const a: Achat = achatConstruction(id);
      expect(ACHATS.some((x) => x.id === id)).toBe(true);
      expect(a.ou).toBe('construire');
      expect(pointsConfort(a)).toBeGreaterThan(0);
    }
    const html = catalogue(niveau5(1000));
    expect(carte(html, 'aireJeu')).toContain(TC.confort(14));
  });

  it('disponible : prix et Acheter actif ; un seul mot par bouton', () => {
    const html = catalogue(niveau5(1000));
    const c = carte(html, 'cachetteMaison');
    expect(c).toContain('data-etat="disponible"');
    expect(c).toContain(`${achatConstruction('cachetteMaison').prix} pièces`);
    const bouton = c.match(/<button[^>]*>([^<]*)<\/button>/);
    expect(bouton?.[1]).toBe(L.acheter);
    expect(bouton?.[0]).not.toContain('disabled');
    expect(L.acheter.split(' ')).toHaveLength(1);
  });

  it('pas assez de pièces : « Encore N pièces » et Acheter grisé', () => {
    const html = catalogue(niveau5(45));
    const c = carte(html, 'aireJeu');
    expect(c).toContain('data-etat="pasAssez"');
    expect(c).toContain('Encore 75 pièces');
    expect(c).toMatch(/<button[^>]*disabled[^>]*>Acheter<\/button>/);
  });

  it('niveau trop bas : cadenas « Niveau 5 », pas de bouton Acheter', () => {
    const f = fermeDuMarche({ xp: 300, pieces: 1000 });
    expect(etatAchat(f, 'tunnel')).toEqual({ etat: 'niveau', niveau: 5 });
    const c = carte(catalogue(f), 'tunnel');
    expect(c).toContain('Niveau 5');
    expect(c).toContain('avec-cadenas');
    expect(c).not.toContain('<button');
    // Niveau 4 : la cachette est déjà là.
    expect(carte(catalogue(f), 'cachetteMaison')).toContain('data-etat="disponible"');
  });

  it('plus de place (petite ferme pleine) : « Plus de place », pas de bouton', () => {
    let f = fermeDuMarche({ xp: 420, pieces: 1000 });
    let pleine: (typeof CONSTRUCTIONS)[number] | null = null;
    for (const id of CONSTRUCTIONS) {
      const e = etatAchat(f, id).etat;
      if (e === 'disponible') f = acheter(f, id);
      else if (e === 'pasDePlace') pleine ??= id;
    }
    expect(pleine).not.toBeNull();
    const c = carte(catalogue(f), pleine!);
    expect(c).toContain(L.pasDePlace);
    expect(c).not.toContain('<button');
  });

  it('déjà acheté : « Déjà installé », sans prix ni bouton', () => {
    const f = acheter(niveau5(1000), 'jouets');
    const c = carte(catalogue(f), 'jouets');
    expect(c).toContain('data-etat="achete"');
    expect(c).toContain(L.dejaAchete);
    expect(c).not.toContain('<button');
    expect(c).not.toContain('pièces');
  });

  it('la carte d’achat d’une construction montre sa vignette (pas l’icône de la cabane)', () => {
    const f = niveau5(1000);
    const html = renderToStaticMarkup(
      <CarteAchat
        achat={achatConstruction('solDoux')}
        etat={etatAchat(f, 'solDoux')}
        onAcheter={rien}
        onFermer={rien}
      />,
    );
    expect(html).toContain('carte-construction-vignette');
    expect(html).toContain(achatConstruction('solDoux').pitch);
  });
});

describe('carte d’une construction posée (J6)', () => {
  it('vignette, nom, pitch, confort, puis Fermer et Déplacer (un mot chacun)', () => {
    const html = renderToStaticMarkup(
      <CarteConstruction id="tunnel" onDeplacer={rien} onFermer={rien} />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain(achatConstruction('tunnel').nom);
    expect(html).toContain(achatConstruction('tunnel').pitch);
    expect(html).toContain(TC.confort(5));
    expect(html).toContain(`>${TI.fermer}</button>`);
    expect(html).toContain(`>${TC.deplacer}</button>`);
    expect(TC.deplacer.split(' ')).toHaveLength(1);
  });
});

describe('petits pots dans « Construire »', () => {
  it('le prochain pot seulement, après les constructions ; plus rien quand les quatre sont là', () => {
    let f = niveau5(1000);
    expect(idsCatalogue(f)).toEqual([...CONSTRUCTIONS, 'pot3']);
    const html = catalogue(f);
    const ordre = [...html.matchAll(/data-testid="construction-(\w+)"/g)].map((m) => m[1]);
    expect(ordre).toEqual([...CONSTRUCTIONS, 'pot3']);
    const c = carte(html, 'pot3');
    expect(c).toContain(ACHATS.find((a) => a.id === 'pot3')!.nom);
    expect(c).toContain(ACHATS.find((a) => a.id === 'pot3')!.pitch);
    expect(c).toContain('data-etat="disponible"');
    for (const pot of POTS_ACHETABLES) {
      expect(idsCatalogue(f).at(-1)).toBe(pot);
      const r = agir(f, { type: 'acheter', achat: pot }, T0);
      expect(r.ok, pot).toBe(true);
      f = r.ferme;
    }
    expect(idsCatalogue(f)).toEqual([...CONSTRUCTIONS]);
  });

  it('les pots et les agrandissements du garde-manger ont leur dessin sur la carte d’achat', () => {
    for (const id of [...POTS_ACHETABLES, ...AGRANDISSEMENTS_GARDE_MANGER]) {
      expect(aUneIllustration(DESSIN_ACHAT[id]), id).toBe(true);
    }
  });
});
