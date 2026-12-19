import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  NIVEAUX,
  QUETES,
  QUETES_DU_JOUR,
  REGLES_QUETES_DU_JOUR,
  TEXTES,
  TEXTES_COURRIER,
  TEXTES_MARCHE,
} from '@foliii/content';
import {
  niveauDe,
  queteDuJourATerminer,
  queteEnCours,
  queteATerminer,
  quetesDuJourEnCours,
} from '@foliii/game-core';
import { BoutonCourrier, CartePiquou, lignesQuoiDeNeuf, textePastille } from './Piquou';
import { ajouterAuJournal, LIGNES_QUOI_DE_NEUF } from './journal';
import { pourcentXp, ProgressionPiquou } from './QuetesPiquou';
import { fermeDuMarche } from './marcheTest';

const rien = () => {};
const TC = TEXTES_COURRIER.carte;

describe('carte de Piquou : niveau, XP et quête en cours', () => {
  it('départ : niveau 1, barre d’XP vide « 0 / 75 XP », quête « nourrir » à 0/3', () => {
    const f = fermeDuMarche();
    const html = renderToStaticMarkup(
      <ProgressionPiquou niveau={niveauDe(f.xp)} quete={queteEnCours(f)} onRecompense={rien} />,
    );
    expect(html).toContain('Niveau 1');
    expect(html).toContain('0 / 75 XP');
    expect(html).toContain('role="meter"');
    expect(html).toContain(TEXTES_MARCHE.libelles.queteEnCours);
    expect(html).toContain(QUETES[0]!.consigne);
    expect(html).toContain('0/3');
    expect(html).toContain(`+${QUETES[0]!.pieces}`);
    expect(html).not.toContain(TEXTES_MARCHE.libelles.recupererRecompense);
  });

  it('en cours : « 2/3 » et la barre d’XP avance', () => {
    const f = fermeDuMarche({ xp: 30, quete: { index: 0, progres: 2 } });
    const html = renderToStaticMarkup(
      <ProgressionPiquou niveau={niveauDe(f.xp)} quete={queteEnCours(f)} onRecompense={rien} />,
    );
    expect(html).toContain('2/3');
    expect(html).toContain('30 / 75 XP');
    expect(pourcentXp(niveauDe(30))).toBe(40);
    expect((html.match(/point plein/g) ?? []).length).toBe(2);
  });

  it('quête finie : « Quête finie ! » et le bouton de la récompense', () => {
    const f = fermeDuMarche({ quete: { index: 0, progres: 3 } });
    expect(queteATerminer(f)).toBe(true);
    const html = renderToStaticMarkup(
      <ProgressionPiquou niveau={niveauDe(f.xp)} quete={queteEnCours(f)} onRecompense={rien} />,
    );
    expect(html).toContain(TEXTES_MARCHE.libelles.queteFinie);
    expect(html).toContain(TEXTES_MARCHE.libelles.recupererRecompense);
  });

  it('toutes les quêtes faites, dernier niveau : barre pleine', () => {
    const html = renderToStaticMarkup(
      <ProgressionPiquou niveau={niveauDe(99_999)} quete={null} onRecompense={rien} />,
    );
    expect(html).toContain(TEXTES_MARCHE.libelles.toutesQuetesFinies);
    expect(html).toContain(`Niveau ${NIVEAUX[NIVEAUX.length - 1]!.niveau}`);
    expect(pourcentXp(niveauDe(99_999))).toBe(100);
  });

  it('carte de Piquou : conseil, « Quoi de neuf ? » (Prendre sur la quête finie), tuiles Guide et Niveau', () => {
    const f = fermeDuMarche({ quete: { index: 0, progres: 3 } });
    const journal = ajouterAuJournal(
      [],
      [
        { genre: 'naissance', nom: 'Noisette', n: 1 },
        { genre: 'adoption', prenom: 'Inès', nom: 'Caramel', pieces: 30 },
      ],
      1,
    );
    const html = renderToStaticMarkup(
      <CartePiquou
        onFermer={rien}
        onRecompense={rien}
        onGuide={rien}
        niveau={niveauDe(0)}
        quete={queteEnCours(f)}
        journal={journal}
        conseil="Tout va bien !"
      />,
    );
    expect(html).toContain(`aria-label="${TEXTES_MARCHE.libelles.carteCactus}"`);
    expect(html).toContain('Tout va bien !');
    expect(html).toContain(TC.quoiDeNeuf);
    // Trois nouvelles : la quête finie d'abord (avec « Prendre »), puis le plus récent.
    const ordre = [TC.queteFinie, 'Inès a adopté Caramel', 'Bienvenue à Noisette !'].map((t) =>
      html.indexOf(t),
    );
    expect(ordre.every((n) => n > 0)).toBe(true);
    expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
    expect(html.match(new RegExp(`>${TC.prendre}<`, 'g'))).toHaveLength(1);
    expect(html).toContain(`+${QUETES[0]!.pieces}`);
    expect(html).toContain('+30');
    // La quête finie n'est pas répétée dessous, et « Comment jouer ? » a quitté la carte.
    expect(html).not.toContain(TEXTES_MARCHE.libelles.recupererRecompense);
    expect(html).not.toContain(TEXTES.interface.aideTitre);
    expect(html).toContain('Niveau 1');
    expect(html).toContain('0 / 75 XP');
  });

  it('carte de Piquou sans nouvelles : une phrase douce, la quête en cours', () => {
    const f = fermeDuMarche();
    const html = renderToStaticMarkup(
      <CartePiquou
        onFermer={rien}
        onRecompense={rien}
        onGuide={rien}
        niveau={niveauDe(0)}
        quete={queteEnCours(f)}
        journal={[]}
        conseil=""
      />,
    );
    expect(html).toContain(TC.rien);
    expect(html).not.toContain(`>${TC.prendre}<`);
    expect(html).toContain(TEXTES_MARCHE.libelles.queteEnCours);
  });

  it('« Quoi de neuf ? » : récompenses des quêtes du jour d’abord, 5 lignes au plus', () => {
    const f = fermeDuMarche({
      quete: { index: QUETES.length, progres: 0 },
      quetesDuJour: {
        jour: '2026-12-15',
        quetes: [
          { id: 'calins', progres: 3, recue: false },
          { id: 'menage', progres: 1, recue: true },
          { id: 'villageois', progres: 0, recue: false },
        ],
      },
    });
    let journal = ajouterAuJournal([], [], 0);
    for (let i = 0; i < 8; i++)
      journal = ajouterAuJournal(journal, [{ genre: 'page', type: `T${i}` }], i);
    const lignes = lignesQuoiDeNeuf(queteEnCours(f), quetesDuJourEnCours(f), journal);
    expect(lignes).toHaveLength(LIGNES_QUOI_DE_NEUF);
    expect(lignes[0]).toMatchObject({ genre: 'queteDuJour', quete: 'calins' });
    expect(lignes[1]).toMatchObject({ genre: 'journal', entree: { type: 'T7' } });
  });

  it('bouton Courrier : pastille rouge avec le nombre à lire, rien à 0, « 9+ » au-delà', () => {
    const vide = renderToStaticMarkup(
      <BoutonCourrier nombre={0} ouvert={false} onToucher={rien} />,
    );
    expect(vide).toContain(`aria-label="${TEXTES_COURRIER.courrier.nom}"`);
    expect(vide).not.toContain('pastille-courrier');
    const trois = renderToStaticMarkup(
      <BoutonCourrier nombre={3} ouvert={false} onToucher={rien} />,
    );
    expect(trois).toContain('aria-label="Courrier : 3 à lire"');
    expect(trois).toContain('>3</span>');
    expect(textePastille(12)).toBe('9+');
  });

  it('premiers pas finis : les 3 quêtes du jour, « Ma récompense ! » sur la finie, « Reçue », bonus', () => {
    const f = fermeDuMarche({
      quete: { index: QUETES.length, progres: 0 },
      quetesDuJour: {
        jour: '2026-12-15',
        quetes: [
          { id: 'calins', progres: 3, recue: false },
          { id: 'menage', progres: 1, recue: true },
          { id: 'villageois', progres: 1, recue: false },
        ],
      },
    });
    expect(queteDuJourATerminer(f)).toBe(true);
    const html = renderToStaticMarkup(
      <ProgressionPiquou
        niveau={niveauDe(f.xp)}
        quete={queteEnCours(f)}
        onRecompense={rien}
        quetesDuJour={quetesDuJourEnCours(f)}
        onRecompenseDuJour={rien}
      />,
    );
    const d = (id: string) => QUETES_DU_JOUR.find((q) => q.id === id)!;
    expect(html).toContain(TEXTES_MARCHE.libelles.quetesDuJour);
    for (const id of ['calins', 'menage', 'villageois']) expect(html).toContain(d(id).consigne);
    expect(html).not.toContain(TEXTES_MARCHE.libelles.toutesQuetesFinies);
    // Un seul bouton : la quête des câlins, finie et pas encore reçue.
    expect(html.match(new RegExp(TEXTES_MARCHE.libelles.recupererRecompense, 'g'))).toHaveLength(1);
    expect(html).toContain(TEXTES_MARCHE.libelles.recue);
    expect(html).toContain('1/2');
    expect(html).toContain(`+${d('villageois').pieces}`);
    expect(html).toContain(`bonus +${REGLES_QUETES_DU_JOUR.bonus.pieces}`);
  });
});
