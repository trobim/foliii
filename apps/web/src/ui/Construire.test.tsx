import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ACHATS,
  AGRANDISSEMENTS_GARDE_MANGER,
  CONSTRUCTIONS,
  EXTENSIONS_ACHETABLES,
  POTS_ACHETABLES,
  TEXTES_MARCHE,
  TEXTES_RESERVE,
  type Achat,
} from '@foliii/content';
import { agir, etatAchat, type Ferme } from '@foliii/game-core';
import {
  achatConstruction,
  Catalogue,
  idsRayon,
  pointsConfort,
  rayonAuDepart,
  rayonDe,
  rayonObjet,
  RAYONS,
  TC,
  type Rayon,
} from './Construire';
import { aUneIllustration } from './Illustrations';
import { estConstruction, VIGNETTES_CONSTRUCTION } from './constructions';
import { avantagesDe, CarteAchat, DESSIN_ACHAT } from './MarcheCartes';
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

const catalogue = (f: Ferme, rayon: Rayon = 'jouets') =>
  renderToStaticMarkup(
    <Catalogue ferme={f} onChoisir={rien} onFermer={rien} rayonDepart={rayon} />,
  );

/** La carte du catalogue d'une construction (le <li> entier). */
const carte = (html: string, id: string) =>
  html.match(new RegExp(`<li[^>]*data-testid="construction-${id}"[\\s\\S]*?</li>`))?.[0] ?? '';

describe('catalogue « Construire » (J6)', () => {
  it('les 9 constructions, dans l’ordre de CONSTRUCTIONS, chacune avec sa vignette', () => {
    expect(CONSTRUCTIONS).toHaveLength(9);
    const html = catalogue(niveau5(1000));
    const utile = catalogue(niveau5(1000), 'utile');
    const ordre = [...html.matchAll(/data-testid="construction-(\w+)"/g)].map((m) => m[1]);
    expect(ordre).toEqual(CONSTRUCTIONS.filter((id) => id !== 'serre'));
    for (const id of CONSTRUCTIONS) {
      expect(VIGNETTES_CONSTRUCTION[id]).toBeTruthy();
      // La serre fait pousser des champignons : elle est dans « Utile ».
      expect(carte(id === 'serre' ? utile : html, id)).toContain(achatConstruction(id).nom);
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
    const serre = carte(catalogue(niveau5(1000), 'utile'), 'serre');
    expect(serre).toContain(TEXTES_MARCHE.constructions.avantages.serre);
    expect(serre).not.toContain('confort</p>');
  });

  it('confort déjà au maximum : la carte dit « Pour s’amuser », pas « +14 confort »', () => {
    const f = niveau5(1000);
    const achats = CONSTRUCTIONS.slice(0, 6);
    const html = catalogue({ ...f, achats: [...f.achats, ...achats] });
    expect(carte(html, 'fontaine')).toContain(TEXTES_MARCHE.constructions.avantages.amuser);
    expect(carte(html, 'fontaine')).not.toContain(TC.confort(14));
    expect(html).toContain('data-testid="deja-aireJeu"');
  });

  it('potager et verger disent ce qu’on y plante', () => {
    const A = TEXTES_MARCHE.constructions.avantages;
    const textes = (id: string) =>
      avantagesDe(ACHATS.find((a) => a.id === id)!).map((v) => v.texte);
    expect(textes('potager')[0]).toBe(A.potager);
    expect(textes('verger')[0]).toBe(A.verger);
    expect(textes('enclos')).not.toContain(A.potager);
  });

  it('un objet rangé dans « Utile » : la fenêtre s’ouvre sur cet onglet', () => {
    const f = niveau5(1000);
    expect(rayonAuDepart(f)).toBe('jouets');
    expect(rayonAuDepart({ ...f, reserve: ['abreuvoir'] })).toBe('utile');
    expect(rayonAuDepart({ ...f, reserve: ['abreuvoir', 'jouets'] })).toBe('jouets');
  });

  it('disponible : le prix est sur le bouton, actif', () => {
    const html = catalogue(niveau5(1000));
    const c = carte(html, 'cachetteMaison');
    expect(c).toContain('data-etat="disponible"');
    const bouton = c.match(/<button[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
    expect(bouton).toContain(`>${achatConstruction('cachetteMaison').prix}<`);
    expect(bouton).toContain(`${L.acheter}, ${achatConstruction('cachetteMaison').prix} pièces`);
    expect(bouton).not.toContain('disabled');
  });

  it('pas assez de pièces : « Encore N pièces » et bouton grisé', () => {
    const html = catalogue(niveau5(45));
    const c = carte(html, 'aireJeu');
    expect(c).toContain('data-etat="pasAssez"');
    expect(c).toContain('Encore 75 pièces');
    expect(c).toMatch(/<button[^>]*disabled/);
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

  it('déjà acheté : en bas, dans « Déjà dans ta ferme », sans prix ni bouton', () => {
    const html = catalogue(acheter(niveau5(1000), 'jouets'));
    expect(carte(html, 'jouets')).toBe('');
    const deja = html.match(/<li data-testid="deja-jouets">[\s\S]*?<\/li>/)?.[0] ?? '';
    expect(deja).toContain(achatConstruction('jouets').nom);
    expect(deja).not.toContain('<button');
    expect(html.indexOf('deja-jouets')).toBeGreaterThan(html.lastIndexOf('construction-aireJeu'));
    expect(html).toContain(TEXTES_MARCHE.constructions.dejaLa);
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
    expect(html).toContain(TC.confort(pointsConfort(achatConstruction('solDoux'))));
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

describe('les onglets de « Construire »', () => {
  it('chaque achat du jeu est dans un onglet, avec un dessin et ce qu’il apporte', () => {
    for (const a of ACHATS) {
      expect(RAYONS).toContain(rayonDe(a));
      expect(aUneIllustration(DESSIN_ACHAT[a.id]), a.id).toBe(true);
      expect(avantagesDe(a).length, a.id).toBeGreaterThan(0);
      for (const v of avantagesDe(a)) {
        expect(aUneIllustration(v.emoji), v.texte).toBe(true);
        expect(v.texte).not.toContain('{');
      }
    }
    expect(rayonDe(achatConstruction('tunnel'))).toBe('jouets');
    expect(rayonDe(ACHATS.find((a) => a.id === 'mangeoire')!)).toBe('utile');
    expect(rayonDe(ACHATS.find((a) => a.id === 'enclos')!)).toBe('terrain');
  });

  it('achats à étages : seulement le prochain à acheter, et le dernier déjà acheté', () => {
    let f = niveau5(1000);
    const pots = (l: readonly string[]) =>
      l.filter((id) => (POTS_ACHETABLES as readonly string[]).includes(id));
    expect(pots(idsRayon(f, 'utile').aAcheter)).toEqual(['pot3']);
    expect(pots(idsRayon(f, 'utile').deja)).toEqual([]);
    for (const [i, pot] of POTS_ACHETABLES.entries()) {
      const r = agir(f, { type: 'acheter', achat: pot }, T0);
      expect(r.ok, pot).toBe(true);
      f = r.ferme;
      expect(pots(idsRayon(f, 'utile').deja)).toEqual([pot]);
      expect(pots(idsRayon(f, 'utile').aAcheter)).toEqual(POTS_ACHETABLES.slice(i + 1, i + 2));
    }
    // Le terrain : « cabane » achetée, la taille d'après attend son niveau.
    expect(idsRayon(f, 'terrain').deja).toEqual(['cabane']);
    expect(carte(catalogue(f, 'terrain'), 'cabaneEtage')).toContain('avec-cadenas');
    expect(carte(catalogue(f, 'terrain'), 'cabaneManoir')).toBe('');
  });

  it('un seul terrain à la fois, dans l’ordre du panneau « À vendre »', () => {
    let f = fermeDuMarche({ xp: 100000, pieces: 100000 });
    const extensions = EXTENSIONS_ACHETABLES.map((e) => e.id);
    for (const id of extensions) {
      const proposes = idsRayon(f, 'terrain').aAcheter.filter((a) =>
        (extensions as readonly string[]).includes(a),
      );
      expect(proposes).toEqual([id]);
      const r = agir(f, { type: 'acheter', achat: id }, T0);
      expect(r.ok, id).toBe(true);
      f = r.ferme;
    }
  });

  it('un objet rangé est dans la réserve de son onglet, plus dans « Déjà dans ta ferme »', () => {
    const f = acheter(niveau5(1000), 'tunnel');
    expect(idsRayon(f, 'jouets').deja).toContain('tunnel');
    const r = agir(f, { type: 'rangerObjet', objet: 'tunnel' }, T0);
    expect(idsRayon(r.ferme, 'jouets').deja).not.toContain('tunnel');
    expect(idsRayon(r.ferme, 'jouets').aAcheter).not.toContain('tunnel');
    expect(rayonObjet('mangeoire')).toBe('utile');
    expect(rayonObjet('fleur1')).toBe('jouets');
  });

  it('les pots et les agrandissements du garde-manger ont leur dessin sur la carte d’achat', () => {
    for (const id of [...POTS_ACHETABLES, ...AGRANDISSEMENTS_GARDE_MANGER]) {
      expect(aUneIllustration(DESSIN_ACHAT[id]), id).toBe(true);
    }
  });
});
