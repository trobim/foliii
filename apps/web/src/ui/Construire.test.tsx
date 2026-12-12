import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ACHATS, CONSTRUCTIONS, TEXTES_MARCHE, type Achat } from '@foliii/content';
import { actionsCochon, agir, copainsEnclos, etatAchat, type Ferme } from '@foliii/game-core';
import { achatConstruction, CarteConstruction, Catalogue, pointsConfort, TC } from './Construire';
import { estConstruction, VIGNETTES_CONSTRUCTION } from './constructions';
import { CarteAchat } from './MarcheCartes';
import { MenuCochon } from './MenuCochon';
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
  it('les 7 constructions, dans l’ordre de CONSTRUCTIONS, chacune avec sa vignette', () => {
    expect(CONSTRUCTIONS).toHaveLength(7);
    const html = catalogue(niveau5(1000));
    const ordre = [...html.matchAll(/data-testid="construction-([a-zA-Z]+)"/g)].map((m) => m[1]);
    expect(ordre).toEqual([...CONSTRUCTIONS]);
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
    expect(carte(html, 'aireJeu')).toContain(TC.confort(10));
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
    const c = carte(html, 'enclos');
    expect(c).toContain('data-etat="pasAssez"');
    expect(c).toContain('Encore 155 pièces');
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

  it('plus de place (petite ferme, enclos 3 × 3) : « Plus de place », pas de bouton', () => {
    const f = fermeDuMarche({ xp: 420, pieces: 1000 });
    expect(etatAchat(f, 'enclos').etat).toBe('pasDePlace');
    const c = carte(catalogue(f), 'enclos');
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
      <CarteConstruction id="tunnel" copains={[]} onDeplacer={rien} onFermer={rien} />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain(achatConstruction('tunnel').nom);
    expect(html).toContain(achatConstruction('tunnel').pitch);
    expect(html).toContain(TC.confort(5));
    expect(html).toContain(`>${TI.fermer}</button>`);
    expect(html).toContain(`>${TC.deplacer}</button>`);
    expect(TC.deplacer.split(' ')).toHaveLength(1);
    expect(html).not.toContain('enclos-copains');
  });

  it('2e enclos vide : deux places libres', () => {
    const f = acheter(niveau5(1000), 'enclos');
    const html = renderToStaticMarkup(
      <CarteConstruction
        id="enclos"
        copains={copainsEnclos(f)}
        onDeplacer={rien}
        onFermer={rien}
      />,
    );
    expect(html).toContain('enclos-copains');
    expect(html.match(/enclos-place vide/g)).toHaveLength(2);
    if (TC.personne) expect(html).toContain(TC.personne);
  });

  it('2e enclos avec un copain : son nom et une place libre', () => {
    let f = acheter(niveau5(1000), 'enclos');
    const r = agir(f, { type: 'enclos', cochonId: 'bebe-1', dedans: true }, T0);
    expect(r.ok).toBe(true);
    f = r.ferme;
    const html = renderToStaticMarkup(
      <CarteConstruction
        id="enclos"
        copains={copainsEnclos(f)}
        onDeplacer={rien}
        onFermer={rien}
      />,
    );
    expect(html).toContain('enclos-place pleine">Biscotte<');
    expect(html.match(/enclos-place vide/g)).toHaveLength(1);
  });
});

describe('fiche du cochon d’Inde : Enclos / Sortir (J6)', () => {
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
        onEnclos={rien}
      />,
    );
  }

  it('sans 2e enclos : pas de bouton', () => {
    expect(menu(niveau5(1000), 'bebe-1')).not.toContain('fiche-enclos');
  });

  it('2e enclos acheté : « Enclos », puis « Sortir » une fois dedans', () => {
    const f = acheter(niveau5(1000), 'enclos');
    const avant = menu(f, 'bebe-1');
    expect(avant).toContain('data-testid="fiche-enclos"');
    expect(avant).toMatch(new RegExp(`fiche-enclos"[\\s\\S]*?${L.enclos}</button>`));
    // Les six places du cercle ne bougent pas : le bouton est dans la fiche, comme Garder.
    expect(avant).toContain(`>${L.garder}<`);
    const r = agir(f, { type: 'enclos', cochonId: 'bebe-1', dedans: true }, T0);
    const apres = menu(r.ferme, 'bebe-1');
    expect(apres).toMatch(new RegExp(`fiche-enclos"[\\s\\S]*?${L.sortirEnclos}</button>`));
  });

  it('un héros (pas de Garder) a aussi le bouton Enclos', () => {
    const f = acheter(niveau5(1000), 'enclos');
    const html = menu(f, 'popcorn');
    expect(html).toContain('fiche-enclos');
  });
});
