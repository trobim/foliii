import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ACHATS, TEXTES_MARCHE, type AchatId, NIVEAUX } from '@foliii/content';
import { etatAchat, messageCommande, prixDe, recompenseCommande, texteDe } from '@foliii/game-core';
import {
  avantagesDe,
  BandeauCommande,
  CarteAchat,
  CarteConfier,
  ligneEtatAchat,
} from './MarcheCartes';
import { fermeDuMarche } from './marcheTest';
import { TI } from './textes';

const achat = (id: AchatId) => ACHATS.find((a) => a.id === id)!;
const rien = () => {};
/** Le bouton Acheter, avec ses attributs (désactivé ou non). */
const boutonAcheter = (html: string) =>
  html.match(/<button[^>]*carte-achat-acheter[^>]*>/)?.[0] ?? null;

describe('carte d’achat (états de etatAchat, game-core)', () => {
  it('disponible : nom, ce que ça apporte, un seul bouton Acheter avec le prix, et la croix', () => {
    const f = fermeDuMarche({ pieces: 80 });
    expect(etatAchat(f, 'mangeoire').etat).toBe('disponible');
    const html = renderToStaticMarkup(
      <CarteAchat
        achat={achat('mangeoire')}
        etat={etatAchat(f, 'mangeoire')}
        onAcheter={rien}
        onFermer={rien}
      />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('Mangeoire');
    expect(html).toContain(avantagesDe(achat('mangeoire'))[0]!.texte);
    expect(html).toContain('60 pièces');
    expect(html).toContain(`aria-label="${TI.fermer}"`);
    expect(html).not.toContain(`aria-label="${TI.retourPages}"`);
    expect(boutonAcheter(html)).not.toBeNull();
    expect(boutonAcheter(html)).not.toContain('disabled');
    expect(html).not.toContain('data-testid="etat-achat"');
  });

  it('pas assez de pièces : Acheter grisé et « Encore 12 pièces »', () => {
    const f = fermeDuMarche({ pieces: 48 });
    const html = renderToStaticMarkup(
      <CarteAchat
        achat={achat('mangeoire')}
        etat={etatAchat(f, 'mangeoire')}
        onAcheter={rien}
        onFermer={rien}
      />,
    );
    expect(html).toContain('Encore 12 pièces');
    expect(boutonAcheter(html)).toContain('disabled');
  });

  it('niveau trop bas : cadenas et « Niveau 2 », Acheter grisé', () => {
    const f = fermeDuMarche({ pieces: 500 });
    const e = etatAchat(f, 'abreuvoir');
    expect(e).toEqual({ etat: 'niveau', niveau: 2 });
    const html = renderToStaticMarkup(
      <CarteAchat achat={achat('abreuvoir')} etat={e} onAcheter={rien} onFermer={rien} />,
    );
    expect(html).toContain('Niveau 2');
    expect(html).toContain('avec-cadenas');
    expect(boutonAcheter(html)).toContain('disabled');
    expect(ligneEtatAchat(e)).toEqual({ texte: 'Niveau 2', cadenas: true });
  });

  it('déjà acheté : « Déjà installé », pas de bouton Acheter ni de prix', () => {
    const f = fermeDuMarche({ achats: ['mangeoire'] });
    const html = renderToStaticMarkup(
      <CarteAchat
        achat={achat('mangeoire')}
        etat={etatAchat(f, 'mangeoire')}
        onAcheter={rien}
        onFermer={rien}
      />,
    );
    expect(html).toContain(TEXTES_MARCHE.libelles.dejaAchete);
    expect(boutonAcheter(html)).toBeNull();
    expect(html).not.toContain('60 pièces');
  });

  it('agrandir la cabane : 150 pièces, cadenas au niveau 3', () => {
    const f = fermeDuMarche({ pieces: 200 });
    const html = renderToStaticMarkup(
      <CarteAchat
        achat={achat('cabane')}
        etat={etatAchat(f, 'cabane')}
        onAcheter={rien}
        onFermer={rien}
      />,
    );
    expect(html).toContain('150 pièces');
    expect(html).toContain('Niveau 3');
  });
});

describe('carte de confirmation « Confier … ? »', () => {
  it('nom, prix, bonus de la commande, Oui / Non (le focus part sur Non)', () => {
    const f = fermeDuMarche();
    const prix = prixDe(f, 'ines', 'bebe-1');
    expect(prix.commandeRemplie).toBe(true);
    const html = renderToStaticMarkup(
      <CarteConfier nom="Biscotte" prenom="Inès" prix={prix} onOui={rien} onNon={rien} />,
    );
    expect(html).toContain('Confier Biscotte à Inès ?');
    expect(html).toContain(`${prix.prix} pièces`);
    expect(html).toContain('Commande remplie +50 %');
    expect(html).not.toContain(TEXTES_MARCHE.confier.pasLaCommande.slice(0, 20));
    expect(html).toMatch(/data-focus-depart=""[^>]*>Non</);
    expect(html).toContain('>Oui<');
    // Jamais « vendre » : on confie.
    expect(html).not.toMatch(/vend/i);
  });

  it('renommée : une ligne de plus dès le premier palier, rien avant', () => {
    const f = fermeDuMarche();
    const carte = (xp: number) =>
      renderToStaticMarkup(
        <CarteConfier
          nom="Biscotte"
          prenom="Inès"
          prix={prixDe({ ...f, xp }, 'ines', 'bebe-1')}
          onOui={rien}
          onNon={rien}
        />,
      );
    expect(carte(NIVEAUX.find((n) => n.niveau === 20)!.xp)).toContain('Renommée +10 %');
    expect(carte(0)).not.toContain('Renommée');
  });

  it('hors commande : prix de base et un mot gentil du villageois', () => {
    const f = fermeDuMarche({
      villageois: [{ id: 'tao', arriveLe: 0, commande: { type: 'rarete', rarete: 'legendaire' } }],
    });
    const prix = prixDe(f, 'tao', 'bebe-1');
    expect(prix.commandeRemplie).toBe(false);
    const html = renderToStaticMarkup(
      <CarteConfier nom="Biscotte" prenom="Tao" prix={prix} onOui={rien} onNon={rien} />,
    );
    expect(html).toContain('Pas tout à fait la commande, mais Tao dit merci quand même.');
    expect(html).not.toContain('Commande remplie');
  });

  it('le prénom du villageois ne se coupe jamais en deux lignes (« Mamie Rose »)', () => {
    const f = fermeDuMarche();
    const prix = prixDe(f, 'ines', 'bebe-1');
    const html = renderToStaticMarkup(
      <CarteConfier nom="Biscotte" prenom="Mamie Rose" prix={prix} onOui={rien} onNon={rien} />,
    );
    expect(html).toContain('Confier Biscotte à Mamie\u00a0Rose ?');
  });
});

describe('bandeau du mode confier', () => {
  it('la commande, la récompense promise et la consigne, avec une croix pour annuler', () => {
    const f = fermeDuMarche();
    const html = renderToStaticMarkup(
      <BandeauCommande
        prenom="Inès"
        commande={texteDe(messageCommande(f, 'ines')!)}
        recompense={recompenseCommande(f, 'ines')}
        onAnnuler={rien}
      />,
    );
    expect(html).toContain('Inès');
    expect(html).toContain('Un bébé tout neuf, s’il te plaît !');
    expect(html).toContain(`Je te donne ${recompenseCommande(f, 'ines')} pièces`);
    expect(html).toContain(TEXTES_MARCHE.commandes.aide);
    expect(html).toContain('aria-label="Annuler"');
    // À l'œil : la pièce et le nombre ; la phrase entière reste pour le lecteur d'écran.
    expect(html).toContain(`<span aria-hidden="true">${recompenseCommande(f, 'ines')}</span>`);
  });
});
