import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEXTES } from '@foliii/content';
import { creerFerme } from '@foliii/game-core';
import { sujetAvis } from './Admin';
import { depuisQuand } from './dates';
import { Avis } from './Avis';
import { ChoixFerme, resumeFerme } from './ChoixFerme';
import { Compte, verifierCreer, verifierEntrer } from './Compte';
import { PastilleSauvegarde } from './Reglages';

const T0 = 1_800_000_000_000;
const T = TEXTES.compte;
const rien = () => {};
const api = {
  creer: async () => ({ ok: false as const, erreur: 'reseau' as const }),
  entrer: async () => ({ ok: false as const, erreur: 'reseau' as const }),
  envoyerAvis: async () => ({ ok: false as const, erreur: 'reseau' as const }),
};

describe('carte du compte', () => {
  const html = renderToStaticMarkup(
    <Compte
      api={api}
      fermeLocale={() => creerFerme(T0)}
      onCree={rien}
      onEntre={rien}
      onFermer={rien}
    />,
  );

  it('champs avec libellé visible, autocomplete et sans majuscule automatique', () => {
    for (const l of [
      T.champs.pseudo,
      T.champs.codeSecret,
      T.champs.confirmation,
      T.champs.invitation,
    ]) {
      expect(html).toContain(`>${l}</label>`);
    }
    expect(html).toContain('autoComplete="username"');
    expect(html.match(/autoComplete="new-password"/g)).toHaveLength(2);
    expect(html).not.toContain('autoCapitalize="on"');
    expect(html.match(/autoCapitalize="off"/g)).toHaveLength(4);
    expect(html).toContain(T.aides.pseudo);
    // Les règles du pseudo, sous le champ et lues avec lui.
    expect(html).toContain(T.aides.reglesPseudo);
    expect(html).toMatch(/aria-describedby="[^"]+-0 [^"]+-1"/);
    expect(html).toContain(T.aides.rienPerdu);
    expect(html).toContain(`aria-label="${T.boutons.fermer}"`);
  });

  it('vérifie localement avant d’envoyer', () => {
    const ok = {
      pseudo: 'Zoe-12',
      codeSecret: 'carotte7',
      confirmation: 'carotte7',
      invitation: 'abcd',
    };
    expect(verifierCreer(ok)).toBeNull();
    expect(verifierCreer({ ...ok, pseudo: 'Z' })).toBe('pseudoInvalide');
    expect(verifierCreer({ ...ok, codeSecret: 'abc', confirmation: 'abc' })).toBe(
      'codeSecretCourt',
    );
    expect(verifierCreer({ ...ok, confirmation: 'carotte8' })).toBe('codesDifferents');
    // Un code de CODES_SECRETS_FACILES (en minuscules) est refusé avant l'envoi.
    expect(verifierCreer({ ...ok, codeSecret: 'AZERTY', confirmation: 'AZERTY' })).toBe(
      'codeSecretFacile',
    );
    expect(verifierCreer({ ...ok, invitation: ' ' })).toBe('invitationInvalide');
    expect(verifierEntrer('Zoe', 'abc')).toBe('identifiantsFaux');
    expect(verifierEntrer('Zoe', 'abcdef')).toBeNull();
  });
});

describe('choix de ferme', () => {
  it('deux résumés (cochons, pièces, niveau, dernière visite) et deux boutons d’un mot', () => {
    const serveur = { ...creerFerme(T0), pieces: 120, xp: 80 };
    const locale = { ...creerFerme(T0), pieces: 5, majLe: T0 + 3 * 86_400_000 };
    const html = renderToStaticMarkup(
      <ChoixFerme
        locale={locale}
        serveur={serveur}
        maintenant={T0 + 3 * 86_400_000}
        onChoisir={rien}
      />,
    );
    expect(html).toContain(T.choixFerme.titre);
    expect(resumeFerme(serveur, T0).resume.replace(/\u00a0/g, ' ')).toBe(
      '2 cochons d’Inde, 120 pièces, niveau 2',
    );
    // Un nombre ne quitte jamais son mot en fin de ligne.
    expect(resumeFerme(serveur, T0).resume).toContain('niveau\u00a02');
    expect(html).toContain('Vue il y a 3 jours');
    expect(html).not.toContain('sans toi');
    expect(html).toContain(`>${T.boutons.garderCompte}</button>`);
    expect(html).toContain(`>${T.boutons.garderAppareil}</button>`);
    expect(html).toContain(T.choixFerme.rassure);
  });
});

describe('carte Avis', () => {
  it('trois humeurs dessinées (radios), compteur, avertissement, Envoyer grisé sans humeur', () => {
    const html = renderToStaticMarkup(<Avis api={api} onEnvoye={rien} onFermer={rien} />);
    expect(html.match(/role="radio"/g)).toHaveLength(3);
    expect(html.match(/<svg class="icone-humeur"/g)).toHaveLength(3);
    expect(html).toContain('maxLength="300"');
    expect(html).toContain('0/300');
    expect(html).toContain(T.avis.avertissement);
    expect(html).toMatch(/disabled=""[^>]*>Envoyer<\/button>/);
  });
});

describe('administration : de quoi parle un avis', () => {
  it('le jeu choisi, la ferme (ancien nom compris), ou toute la collection', () => {
    expect(sujetAvis('ferme')).toBe('Popcorn Farm');
    expect(sujetAvis('pop')).toBe('Popcorn Pop');
    expect(sujetAvis('accueil')).toBe('Foliii');
    expect(sujetAvis(null)).toBe('Foliii');
  });
});

describe('pastille de sauvegarde', () => {
  it('un mot et un nom accessible pour chaque état', () => {
    for (const etat of ['sauve', 'enAttente', 'horsLigne'] as const) {
      const html = renderToStaticMarkup(<PastilleSauvegarde etat={etat} />);
      expect(html).toContain(`aria-label="${T.sauvegarde.titre} : ${T.sauvegarde[etat]}"`);
      expect(html).toContain('role="status"');
    }
  });

  it('ferme refusée : la phrase « elle reste sur cet appareil »', () => {
    const html = renderToStaticMarkup(<PastilleSauvegarde etat="refuse" />);
    expect(html).toContain(`aria-label="${T.sauvegarde.titre} : ${T.erreurs.fermeInvalide}"`);
    expect(html).toContain('data-etat="refuse"');
  });
});

describe('dernière partie, dans l’espace admin', () => {
  const maintenant = new Date(2026, 11, 26, 0, 10);
  const quand = (...date: [number, number, number, number]) =>
    depuisQuand(new Date(...date).toISOString(), maintenant);

  it('compte les jours du calendrier, pas les heures', () => {
    expect(quand(2026, 11, 26, 0)).toBe('aujourd’hui');
    expect(quand(2026, 11, 25, 23)).toBe('hier');
    expect(quand(2026, 11, 20, 12)).toBe('il y a 6 jours');
  });

  it('ne tombe jamais dans le futur, et passe le changement d’heure', () => {
    expect(quand(2026, 11, 27, 9)).toBe('aujourd’hui');
    expect(quand(2026, 9, 24, 12)).toBe('il y a 63 jours');
  });
});
