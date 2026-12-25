import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ACHATS,
  AGRANDISSEMENTS_GARDE_MANGER,
  CONSTRUCTIONS,
  POTS_ACHETABLES,
  TEXTES_MARCHE,
  TEXTES_RESERVE,
  type Achat,
} from '@foliii/content';
import { agir, etatAchat, type Ferme } from '@foliii/game-core';
import { achatConstruction, Catalogue, idsCatalogue, pointsConfort, TC } from './Construire';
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
  it('les 9 constructions, dans l’ordre de CONSTRUCTIONS, chacune avec sa vignette', () => {
    expect(CONSTRUCTIONS).toHaveLength(9);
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

  it('chaque construction est un achat « construire » ; toutes donnent du confort, sauf la serre', () => {
    for (const id of CONSTRUCTIONS) {
      const a: Achat = achatConstruction(id);
      expect(ACHATS.some((x) => x.id === id)).toBe(true);
      expect(a.ou).toBe('construire');
      if (id === 'serre') expect(pointsConfort(a)).toBe(0);
      else expect(pointsConfort(a)).toBeGreaterThan(0);
    }
    const html = catalogue(niveau5(1000));
    expect(carte(html, 'aireJeu')).toContain(TC.confort(14));
    // La serre dit ce qu'elle fait, pas « +0 confort ».
    expect(carte(html, 'serre')).toContain(achatConstruction('serre').pitch);
    expect(carte(html, 'serre')).not.toContain('confort</p>');
  });

  it('confort déjà au maximum : la carte dit ce que fait l’objet, pas « +14 confort »', () => {
    const f = niveau5(1000);
    const achats = CONSTRUCTIONS.slice(0, 6);
    const html = catalogue({ ...f, achats: [...f.achats, ...achats] });
    expect(carte(html, 'fontaine')).toContain(achatConstruction('fontaine').pitch);
    expect(carte(html, 'fontaine')).not.toContain(TC.confort(14));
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

describe('la réserve dans « Construire » (appui long → Ranger)', () => {
  const avecSortir = (f: Ferme) =>
    renderToStaticMarkup(<Catalogue ferme={f} onChoisir={rien} onSortir={rien} onFermer={rien} />);
  const ranger = (f: Ferme, objet: 'tunnel' | 'jouets' | 'fleur1'): Ferme => {
    const r = agir(f, { type: 'rangerObjet', objet }, T0);
    expect(r.ok).toBe(true);
    return r.ferme;
  };

  it('cachée tant qu’elle est vide', () => {
    const html = avecSortir(acheter(niveau5(1000), 'tunnel'));
    expect(html).not.toContain('data-testid="reserve"');
  });

  it('les objets rangés, dessin et nom, chacun avec « Sortir » (un mot), avant les achats', () => {
    let f = acheter(acheter(niveau5(1000), 'tunnel'), 'jouets');
    f = ranger(ranger(f, 'tunnel'), 'jouets');
    const html = avecSortir(f);
    expect(html).toContain(`>${TEXTES_RESERVE.titre}</h3>`.replace('</h3>', ''));
    expect(html).toContain('data-testid="reserve-tunnel"');
    expect(html).toContain('data-testid="reserve-jouets"');
    expect(html).toContain('data-testid="sortir-tunnel"');
    expect(html).toContain(`>${TEXTES_RESERVE.boutons.sortir}</button>`);
    expect(TEXTES_RESERVE.boutons.sortir.split(' ')).toHaveLength(1);
    expect(html).toContain(VIGNETTES_CONSTRUCTION.tunnel);
    expect(html.indexOf('data-testid="reserve"')).toBeLessThan(
      html.indexOf('data-testid="construction-'),
    );
  });

  it('une petite plante rangée a son dessin (pas d’émoji système)', () => {
    const html = avecSortir(ranger(niveau5(1000), 'fleur1'));
    const li = html.match(/<li[^>]*data-testid="reserve-fleur1"[\s\S]*?<\/li>/)?.[0] ?? '';
    expect(li).toContain('<svg');
    expect(li).not.toContain('illustration-emoji');
  });

  it('sans « Sortir » branché (Mont Givre, visite) : pas de réserve', () => {
    const f = ranger(acheter(niveau5(1000), 'tunnel'), 'tunnel');
    expect(catalogue(f)).not.toContain('data-testid="reserve"');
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
