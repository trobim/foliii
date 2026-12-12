import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { EMOJIS_AMIS, TEXTES_AMIS } from '@foliii/content';
import { avancerFerme, creerFerme, type Ferme } from '@foliii/game-core';
import { actionsCochon } from '@foliii/game-core';
import { CarteSansCompte, Copains, texteErreurAmis } from './Copains';
import { bebe, T0 } from './marcheTest';
import { MenuCochon } from './MenuCochon';
import { bebesAOffrir, Offrir } from './Offrir';
import { stockageEnMemoire } from './sauvegarde';
import { BandeauVisite, chargerVisite } from './Visite';

const TA = TEXTES_AMIS;
const rien = () => {};
const AMI = { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Lulu' };
const nonAppele = async () => ({ ok: false as const, erreur: 'reseau' as const });
const api = {
  listeAmis: nonAppele,
  demanderAmi: nonAppele,
  accepterAmi: nonAppele,
  refuserAmi: nonAppele,
  retirerAmi: nonAppele,
  envoyerEmoji: nonAppele,
  emojisLus: nonAppele,
  viderEmojis: nonAppele,
  classement: nonAppele,
};

/** Les libellés visibles des boutons d'un rendu. */
const boutons = (html: string) =>
  [...html.matchAll(/<button[^>]*>(?:<svg.*?<\/svg>)?([^<]*)</g)]
    .map((m) => m[1] ?? '')
    .filter((b) => b !== '');

describe('carte Copains', () => {
  const html = renderToStaticMarkup(
    <Copains
      api={api}
      nouvelles={null}
      onglet="amis"
      onOnglet={rien}
      onFermer={rien}
      onVisiter={rien}
      onOffrir={rien}
      onOuvrir={async () => null}
      onRelever={rien}
    />,
  );

  it('trois onglets d’un mot, un champ pour le pseudo et « Ajouter »', () => {
    for (const o of Object.values(TA.onglets)) expect(html).toContain(`>${o}</button>`);
    expect(html).toContain(`>${TA.amis.champ}<`);
    expect(html).toContain(`>${TA.boutons.ajouter}</button>`);
    expect(html).toContain('role="tablist"');
  });

  it('tous les boutons tiennent en un seul mot', () => {
    for (const b of boutons(html)) expect(b.trim().split(/\s+/)).toHaveLength(1);
  });

  it('les erreurs J5 ont leur texte (jamais le code brut)', () => {
    expect(texteErreurAmis('joueurInconnu')).toBe(TA.erreurs.joueurInconnu);
    expect(texteErreurAmis('cabanePleine')).toBe(TA.erreurs.cabanePleine);
    expect(texteErreurAmis('reseau')).toBe(TA.erreurs.reseau);
  });
});

describe('boîte : dessins des derniers jours', () => {
  const QUAND = '2026-12-12T10:00:00.000Z';
  const html = renderToStaticMarkup(
    <Copains
      api={api}
      nouvelles={{
        cadeaux: [],
        emojis: [
          { id: 1, dePseudo: 'Tom', emoji: 'bravo', creeLe: QUAND, lu: false },
          { id: 2, dePseudo: 'Zoe', emoji: 'coeur', creeLe: QUAND, lu: true },
          { id: 3, dePseudo: 'Zoe', emoji: 'rire', creeLe: QUAND, lu: true },
        ],
        demandes: 0,
        cadeauDuJourFait: false,
      }}
      onglet="boite"
      onOnglet={rien}
      onFermer={rien}
      onVisiter={rien}
      onOffrir={rien}
      onOuvrir={async () => null}
      onRelever={rien}
    />,
  );

  it('les dessins déjà vus restent, seul le nouveau est bordé et compté', () => {
    expect(html.match(/courrier-emoji/g)).toHaveLength(3);
    expect(html.match(/courrier-nouveau/g)).toHaveLength(1);
    expect(html).toMatch(/onglet-pastille[^>]*>1</);
  });

  it('« Vider » apparaît quand des dessins déjà vus attendent', () => {
    expect(html).toContain(`>${TA.boutons.vider}</button>`);
  });
});

describe('sans compte', () => {
  it('petite carte et bouton « Compte »', () => {
    const html = renderToStaticMarkup(<CarteSansCompte onCompte={rien} onFermer={rien} />);
    expect(html).toContain(TA.boiteAuxLettres.sansCompte);
    expect(html).toContain(`>${TA.boutons.compte}</button>`);
  });
});

describe('Offrir', () => {
  const ferme: Ferme = {
    ...creerFerme(T0),
    champignons: 2,
    cochons: [...creerFerme(T0).cochons, bebe('bebe-1', 'Noisette')],
  };

  it('seulement les bébés que game-core laisse partir, et le champignon (jamais un héros)', () => {
    expect(bebesAOffrir(ferme, T0).map((c) => c.nom)).toEqual(['Noisette']);
    const html = renderToStaticMarkup(
      <Offrir
        ami={AMI}
        ferme={ferme}
        maintenant={T0}
        onOffrir={async () => null}
        onRetour={rien}
      />,
    );
    expect(html).toContain(remplirTitre());
    expect(html).toContain('>Noisette<');
    expect(html).toContain(`>${TA.offrir.champignon}<`);
    expect(html).not.toContain('>Popcorn<');
    expect(html).not.toContain('>Chocolat<');
  });

  it('sans bébé ni champignon : il le dit', () => {
    const html = renderToStaticMarkup(
      <Offrir
        ami={AMI}
        ferme={{ ...creerFerme(T0), champignons: 0 }}
        maintenant={T0}
        onOffrir={async () => null}
        onRetour={rien}
      />,
    );
    expect(html).toContain(TA.offrir.aucunBebe);
    expect(html).toContain(TA.offrir.aucunChampignon);
  });
});

const remplirTitre = () => TA.offrir.titre.replace('{pseudo}', 'Lulu');

describe('visite chez un copain (lecture seule)', () => {
  it('le bandeau : « Chez Lulu », « Retour » et les 6 dessins, aucun soin ni achat', () => {
    const html = renderToStaticMarkup(
      <BandeauVisite
        pseudo="Lulu"
        chargement={false}
        onRetour={rien}
        onEmoji={rien}
        envoi={false}
      />,
    );
    expect(html).toContain('>Chez Lulu<');
    expect(html).toContain(`>${TA.boutons.retour}</button>`);
    for (const e of EMOJIS_AMIS) expect(html).toContain(`aria-label="${TA.emojis[e]}"`);
    expect(boutons(html)).toEqual([TA.boutons.retour]);
  });

  it('charger la ferme du copain ne lit que sa route et n’écrit rien sur l’appareil', async () => {
    const stockage = stockageEnMemoire();
    const ecrire = vi.spyOn(stockage, 'setItem');
    const sienne = { ...creerFerme(T0), pieces: 77 };
    const fermeAmi = vi.fn(async () => ({
      ok: true as const,
      donnees: { pseudo: 'Lulu', ferme: JSON.parse(JSON.stringify(sienne)) as Ferme },
    }));
    const r = await chargerVisite({ fermeAmi }, AMI.id, T0);
    expect(fermeAmi).toHaveBeenCalledWith(AMI.id);
    expect(r).toMatchObject({ ok: true, pseudo: 'Lulu', ferme: { pieces: 77 } });
    expect(ecrire).not.toHaveBeenCalled();
  });

  it('les bébés nés chez le copain depuis son dernier envoi sont là pendant la visite', async () => {
    const depart = creerFerme(T0);
    const [a, b] = depart.cochons;
    const HEURE = 3_600_000;
    // Sauvée sur le serveur pendant la sieste au nid : la naissance a eu lieu chez lui depuis.
    const sauvee: Ferme = {
      ...depart,
      nid: {
        etat: 'occupe',
        parents: [a!.id, b!.id],
        debut: T0,
        finPrevue: T0 + HEURE,
        bonusMiniDefi: true,
        tresContents: false,
        graine: 42,
      },
    };
    const fermeAmi = async () => ({
      ok: true as const,
      donnees: { pseudo: 'Lulu', ferme: JSON.parse(JSON.stringify(sauvee)) as Ferme },
    });
    const chezLui = avancerFerme(sauvee, T0 + 2 * HEURE);
    expect(chezLui.cochons.length).toBeGreaterThan(depart.cochons.length);
    const r = await chargerVisite({ fermeAmi }, AMI.id, T0 + 2 * HEURE);
    if (!r.ok) throw new Error('visite refusée');
    expect(r.ferme.cochons.map((c) => c.id)).toEqual(chezLui.cochons.map((c) => c.id));
    expect(r.ferme.nid.etat).not.toBe('occupe');
  });

  it('une ferme illisible ou une erreur : pas de visite', async () => {
    const illisible = await chargerVisite(
      {
        fermeAmi: async () => ({
          ok: true as const,
          donnees: { pseudo: 'Lulu', ferme: { ...creerFerme(T0), cochons: [] } },
        }),
      },
      AMI.id,
      T0,
    );
    expect(illisible).toEqual({ ok: false, erreur: 'interne' });
    expect(
      await chargerVisite({ fermeAmi: async () => ({ ok: false, erreur: 'pasAmis' }) }, AMI.id, T0),
    ).toEqual({ ok: false, erreur: 'pasAmis' });
  });
});

describe('fiche d’un cochon d’Inde reçu en cadeau', () => {
  it('« Cadeau de Lulu » en petite ligne', () => {
    const recu = { ...bebe('bebe-2', 'Noisette'), offertPar: 'Lulu' };
    const f: Ferme = { ...creerFerme(T0), cochons: [...creerFerme(T0).cochons, recu] };
    const html = renderToStaticMarkup(
      <MenuCochon
        ref={null}
        cochon={recu}
        ferme={f}
        bebe
        auNid={false}
        conseille={null}
        onNourrir={rien}
        onEau={rien}
        onCalin={rien}
        actions={actionsCochon(f, 'bebe-2')}
        onGarder={rien}
      />,
    );
    expect(html).toContain('>Cadeau de Lulu<');
  });
});
