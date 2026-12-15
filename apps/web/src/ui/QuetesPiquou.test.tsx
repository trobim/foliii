import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  NIVEAUX,
  QUETES,
  QUETES_DU_JOUR,
  REGLES_QUETES_DU_JOUR,
  TEXTES,
  TEXTES_MARCHE,
} from '@foliii/content';
import {
  niveauDe,
  queteDuJourATerminer,
  queteEnCours,
  queteATerminer,
  quetesDuJourEnCours,
} from '@foliii/game-core';
import { Piquou } from './Piquou';
import { pourcentXp, ProgressionPiquou } from './QuetesPiquou';
import { fermeDuMarche } from './marcheTest';

const rien = () => {};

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

  it('Piquou : badge quand une récompense attend ; sa carte garde l’aide des gestes', () => {
    const f = fermeDuMarche({ quete: { index: 0, progres: 3 } });
    const commun = {
      onAide: rien,
      onFermerAide: rien,
      onRecompense: rien,
      niveau: niveauDe(0),
      conseil: 'Tout va bien !',
    };
    const ferme = renderToStaticMarkup(
      <Piquou {...commun} aideOuverte={false} quete={queteEnCours(f)} badge />,
    );
    expect(ferme).toContain('data-testid="badge-quete"');
    expect(ferme).toContain('aria-label="Aide de Piquou"');
    const sansBadge = renderToStaticMarkup(
      <Piquou {...commun} aideOuverte={false} quete={queteEnCours(f)} badge={false} />,
    );
    expect(sansBadge).not.toContain('badge-quete');
    const ouverte = renderToStaticMarkup(
      <Piquou {...commun} aideOuverte quete={queteEnCours(f)} badge={false} />,
    );
    expect(ouverte).toContain(`aria-label="${TEXTES_MARCHE.libelles.carteCactus}"`);
    expect(ouverte).toContain('aria-label="Comment jouer ?"');
    expect(ouverte).toContain('Niveau 1');
    // Le conseil du moment est en tête de la carte (Piquou ne le dit plus de lui-même).
    expect(ouverte).toContain('Tout va bien !');
    expect(ferme).not.toContain('Tout va bien !');
    for (const g of TEXTES.aide.gestes) expect(ouverte).toContain(g.texte);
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
