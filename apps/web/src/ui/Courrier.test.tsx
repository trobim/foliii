import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { EMOJIS_AMIS, TEXTES_AMIS, TEXTES_COURRIER } from '@foliii/content';
import { avancerFerme, creerFerme, type Ferme } from '@foliii/game-core';
import { actionsCochon } from '@foliii/game-core';
import { cleAvatar, podium } from './amis';
import { apparenceAvatar, hacher, PELAGES } from './avatar';
import {
  amisAvecDuNeuf,
  CarteSansCompte,
  Courrier,
  texteErreurAmis,
  VUE_LETTRES,
  vueRetour,
  type VueCourrier,
} from './Courrier';
import { AvatarCochon } from './DessinsCourrier';
import { bebe, T0 } from './marcheTest';
import { MenuCochon } from './MenuCochon';
import { bebesAOffrir, Offrir } from './Offrir';
import { stockageEnMemoire } from './sauvegarde';
import { BandeauVisite, chargerVisite } from './Visite';

const TA = TEXTES_AMIS;
const TC = TEXTES_COURRIER;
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

const LISTE = {
  amis: [
    { id: AMI.id, pseudo: 'Lulu', niveau: 4, carnet: 7 },
    { id: '1a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d', pseudo: 'Tom', niveau: 2, carnet: 3 },
  ],
  demandesRecues: [{ id: '2a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d', pseudo: 'Mila' }],
  demandesEnvoyees: [{ id: '3a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d', pseudo: 'Sacha' }],
};
const QUAND = '2026-12-12T10:00:00.000Z';
const NOUVELLES = {
  cadeaux: [
    {
      id: 12,
      dePseudo: 'Lulu',
      cadeau: { type: 'champignon' as const },
      creeLe: QUAND,
    },
  ],
  emojis: [
    { id: 1, dePseudo: 'Tom', emoji: 'bravo' as const, creeLe: QUAND, lu: false },
    {
      id: 2,
      dePseudo: 'Lulu',
      emoji: 'coeur' as const,
      creeLe: '2026-12-11T10:00:00.000Z',
      lu: true,
    },
    { id: 3, dePseudo: 'Lulu', emoji: 'rire' as const, creeLe: QUAND, lu: true },
  ],
  demandes: 1,
  cadeauDuJourFait: false,
};

const rendre = (vue: VueCourrier, extra: Partial<Parameters<typeof Courrier>[0]> = {}) =>
  renderToStaticMarkup(
    <Courrier
      api={api}
      nouvelles={NOUVELLES}
      moi={AMI.id}
      vue={vue}
      onVue={rien}
      onFermer={rien}
      onVisiter={rien}
      onOffrir={rien}
      onOuvrir={async () => null}
      onRelever={rien}
      listeDepart={LISTE}
      {...extra}
    />,
  );

describe('Courrier : les lettres (vue d’accueil)', () => {
  const html = rendre(VUE_LETTRES);

  it('titre « Courrier », croix, pas de flèche retour, « Classement » en bas', () => {
    expect(html).toContain(`>${TC.ecran.titre}</h2>`);
    expect(html).toContain(`aria-label="${TA.boutons.fermer}"`);
    expect(html).not.toContain(`aria-label="${TC.ecran.retour}"`);
    expect(html).toContain(`${TC.ecran.classement}</button>`);
  });

  it('les ronds des amis, la demande en attente grisée, puis « Ajouter »', () => {
    expect(html).toContain('>Lulu</span>');
    expect(html).toContain('>Tom</span>');
    expect(html).toMatch(
      /class="rond-ami en-attente"[^>]*aria-label="Sacha n’a pas encore répondu"/,
    );
    expect(html).toContain(`>${TC.ecran.ajouter}</span>`);
    // Le champ pseudo n'apparaît qu'au toucher du « + ».
    expect(html).not.toContain(TA.amis.champ);
  });

  it('un point sur les amis qui ont envoyé du neuf (cadeau ou dessin pas vu)', () => {
    expect(html.match(/data-testid="point-neuf"/g)).toHaveLength(2);
    expect(amisAvecDuNeuf(NOUVELLES.cadeaux, NOUVELLES.emojis)).toEqual(new Set(['Lulu', 'Tom']));
  });

  it('une lettre par chose reçue : demande (Oui, Non), cadeau (Ouvrir), dessins', () => {
    expect(html.match(/class="lettre lettre-demande"/g)).toHaveLength(1);
    expect(html.match(/class="lettre lettre-cadeau"/g)).toHaveLength(1);
    expect(html.match(/lettre-dessin"|lettre-dessin lettre-nouvelle"/g)).toHaveLength(3);
    expect(html.match(/lettre-nouvelle/g)).toHaveLength(1);
    expect(html).toContain('Mila veut être ton ami');
    expect(html).toContain('Lulu t’offre un champignon !');
    expect(html).toContain('aria-label="Tom t’envoie Bravo"');
  });

  it('« Vider » apparaît quand des dessins déjà vus attendent', () => {
    expect(html).toContain(`>${TA.boutons.vider}</button>`);
  });

  it('tous les boutons tiennent en un seul mot', () => {
    for (const b of boutons(html)) expect(b.trim().split(/\s+/)).toHaveLength(1);
  });

  it('sans lettre : une phrase courte, pas de « Vider »', () => {
    const vide = rendre(VUE_LETTRES, {
      nouvelles: { cadeaux: [], emojis: [], demandes: 0, cadeauDuJourFait: false },
      listeDepart: { ...LISTE, demandesRecues: [] },
    });
    expect(vide).toContain(TC.ecran.vide);
    expect(vide).not.toContain(`>${TA.boutons.vider}</button>`);
  });

  it('les erreurs J5 ont leur texte (jamais le code brut)', () => {
    expect(texteErreurAmis('joueurInconnu')).toBe(TA.erreurs.joueurInconnu);
    expect(texteErreurAmis('cabanePleine')).toBe(TA.erreurs.cabanePleine);
    expect(texteErreurAmis('reseau')).toBe(TA.erreurs.reseau);
  });
});

describe('Courrier : la fiche d’un ami', () => {
  const html = rendre({ vue: 'ami', id: AMI.id });

  it('flèche retour, pseudo en titre, Niv. et pages, 3 gros boutons, « Retirer » discret', () => {
    expect(html).toContain(`aria-label="${TC.ecran.retour}"`);
    expect(html).toContain('>Lulu</h2>');
    expect(html).toContain('Niv. 4');
    expect(html).toContain('7 pages');
    expect(boutons(html)).toEqual([
      TC.fiche.visiter,
      TC.fiche.offrir,
      TC.fiche.dessin,
      TC.fiche.retirer,
    ]);
    // La rangée des dessins reste fermée jusqu'au toucher de « Dessin ».
    expect(html).not.toContain('role="group"');
  });

  it('le dernier dessin reçu de cet ami (le plus récent)', () => {
    expect(html).toContain('Dernier dessin de Lulu');
    expect(html).toMatch(/fiche-dernier-dessin[\s\S]*>Rire</);
  });

  it('pas de « Classement » en bas sur la fiche', () => {
    expect(html).not.toContain(`${TC.ecran.classement}</button>`);
  });
});

describe('Courrier : navigation entre les vues', () => {
  it('la flèche retour ramène aux lettres ; les lettres n’ont pas de retour', () => {
    expect(vueRetour({ vue: 'ami', id: AMI.id })).toEqual(VUE_LETTRES);
    expect(vueRetour({ vue: 'classement' })).toEqual(VUE_LETTRES);
    expect(vueRetour(VUE_LETTRES)).toBeNull();
  });

  it('chaque vue a sa page (data-vue) et un seul titre', () => {
    for (const v of [VUE_LETTRES, { vue: 'ami', id: AMI.id }, { vue: 'classement' }] as const) {
      const html = rendre(v, { classementDepart: { lignes: [] } });
      expect(html).toContain(`data-vue="${v.vue}"`);
      expect(html.match(/<h2/g)).toHaveLength(1);
    }
  });
});

describe('Courrier : le classement en podium', () => {
  const ligne = (pseudo: string, niveau: number, carnet: number, moi = false) => ({
    pseudo,
    niveau,
    xp: niveau * 100,
    carnet,
    moi,
  });
  const CINQ = [
    ligne('Lulu', 4, 7),
    ligne('Zoe', 3, 5, true),
    ligne('Tom', 2, 9),
    ligne('Sacha', 2, 1),
    ligne('Mila', 1, 2),
  ];

  it('podium() : 1, 2, 3 joueurs sur les marches, les autres à partir du 4e', () => {
    for (const n of [1, 2, 3, 5]) {
      const { marches, suite } = podium(CINQ.slice(0, n));
      expect(marches.map((m) => m.rang)).toEqual([1, 2, 3].slice(0, Math.min(n, 3)));
      expect(suite.map((m) => m.rang)).toEqual(n === 5 ? [4, 5] : []);
    }
  });

  it('5 joueurs : 3 marches, puis 2 lignes ; « Toi » sur ma marche', () => {
    const html = rendre({ vue: 'classement' }, { classementDepart: { lignes: CINQ } });
    expect(html).toContain('data-places="3"');
    expect(html.match(/class="podium-place( moi)?"/g)).toHaveLength(3);
    expect(html.match(/class="top-ligne( moi)?"/g)).toHaveLength(2);
    expect(html).toMatch(/podium-place moi[^]*?Zoe<span class="top-moi">Toi</);
    expect(html).toContain('<ol class="top-liste" start="4">');
  });

  it('2 joueurs : 2 marches, pas de ligne, pas de trou', () => {
    const html = rendre({ vue: 'classement' }, { classementDepart: { lignes: CINQ.slice(0, 2) } });
    expect(html).toContain('data-places="2"');
    expect(html).not.toContain('top-liste');
  });

  it('seul : une marche et « Ajoute des copains »', () => {
    const html = rendre({ vue: 'classement' }, { classementDepart: { lignes: [CINQ[1]!] } });
    expect(html).toContain('data-places="1"');
    expect(html).toContain(TA.classement.seul);
  });

  it('l’avatar d’une ligne : l’id de l’ami, le mien, sinon le pseudo', () => {
    expect(cleAvatar(CINQ[0]!, LISTE.amis, 'moi-id')).toBe(AMI.id);
    expect(cleAvatar(CINQ[1]!, LISTE.amis, 'moi-id')).toBe('moi-id');
    expect(cleAvatar(CINQ[4]!, LISTE.amis, 'moi-id')).toBe('Mila');
  });
});

describe('avatar en tête de cochon d’Inde', () => {
  it('le même id donne toujours le même avatar', () => {
    expect(apparenceAvatar(AMI.id)).toEqual(apparenceAvatar(AMI.id));
    expect(hacher('Lulu')).toBe(hacher('Lulu'));
    // Valeur figée : un changement du hachage changerait l'avatar de tout le monde.
    expect(hacher('')).toBe(0x811c9dc5);
  });

  it('la tache n’a jamais la couleur du pelage, et les ids différents varient', () => {
    const vus = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const a = apparenceAvatar(`joueur-${i}`);
      expect(PELAGES).toContain(a.pelage);
      expect(a.tache).not.toBe(a.pelage.fond);
      vus.add(`${a.pelage.fond}/${a.forme}/${a.tache}`);
    }
    expect(vus.size).toBeGreaterThan(30);
  });

  it('le dessin est un SVG décoratif, sans image ni texte', () => {
    const html = renderToStaticMarkup(<AvatarCochon cle={AMI.id} />);
    expect(html).toMatch(/^<svg class="avatar-cochon"[^>]*aria-hidden="true"/);
    expect(html).not.toContain('<image');
    expect(html).not.toContain('<text');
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
        onFermer={rien}
      />,
    );
    expect(html).toContain(remplirTitre());
    expect(html).toContain('>Noisette<');
    // Sa vraie robe, la flèche (retour à la fiche) et la croix (ferme tout).
    expect(html).toContain('class="vignette"');
    expect(html).toContain(`aria-label="${TA.boutons.retour}"`);
    expect(html).toContain('aria-label="Fermer"');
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
        onFermer={rien}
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
    expect(html).toContain(`aria-label="${TA.boutons.retour}"`);
    expect(html).toContain(`>${TA.visite.dessins}<`);
    for (const e of EMOJIS_AMIS) expect(html).toContain(`aria-label="${TA.emojis[e]}"`);
    // Rien d'autre à toucher : la flèche et les 6 dessins.
    expect(html.match(/<button/g)).toHaveLength(1 + EMOJIS_AMIS.length);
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
