import {
  ANCRES_NOTIFICATIONS,
  FUSEAU_JOUR,
  JEUX,
  MESSAGES_NOTIFICATIONS,
  NOTIFICATIONS,
  NOUVEAUTES_EN_BREF,
  type GenreNotification,
  type JeuId,
  type MessageNotification,
} from '@foliii/content';
import { jourDansFuseau } from '@foliii/game-core';
import type { Langue } from '@foliii/langues';
import { dansLaLangue } from '@foliii/langues/serveur';
import type { Deps } from './contexte.ts';
import type { AttenteLigne, MessageLigne } from './depot.ts';
import { lireNiveauxGagnes } from './niveaux.ts';
import { nouvellesCles, type ClesVapid } from './pousse.ts';

/**
 * Les notifications de Foliii (docs/decisions/0016-notifications.md). Ce qui arrive est mis en
 * attente pour chaque appareil qui en veut, puis envoyé tout de suite, sauf la nuit : la tournée
 * (toutes les dix minutes) l'envoie le matin. Rien ici ne fait jamais échouer le geste d'un joueur.
 */

/** Sur un aperçu. */
const SANS_LIMITE = 1000;
/** Deux tournées sont espacées d'au moins ce temps, même appelées par n'importe qui. */
const ENTRE_TOURNEES_MS = 4 * 60 * 1000;

const COURRIER = `/farm/${ANCRES_NOTIFICATIONS.courrier}`;
const DUELS = `/cannon/${ANCRES_NOTIFICATIONS.duels}`;
const MESSAGES = `/${ANCRES_NOTIFICATIONS.messages}`;

const GENRE_DE: Readonly<Record<MessageNotification, GenreNotification>> = {
  cadeauAmi: 'amis',
  dessin: 'amis',
  demande: 'amis',
  accepte: 'amis',
  reponse: 'messages',
  cadeauAdmin: 'messages',
  nouveau: 'nouveau',
  sortie: 'nouveau',
  record: 'records',
  cadeauJour: 'cadeau',
  defi: 'amis',
  tir: 'amis',
  duelFini: 'amis',
  arrivee: 'amis',
  arriveeNommee: 'amis',
};
const ADRESSE_DE: Readonly<Partial<Record<MessageNotification, string>>> = {
  cadeauAmi: COURRIER,
  dessin: COURRIER,
  demande: COURRIER,
  accepte: COURRIER,
  reponse: MESSAGES,
  cadeauAdmin: MESSAGES,
  record: `/${ANCRES_NOTIFICATIONS.champions}`,
  cadeauJour: '/',
  defi: DUELS,
  tir: DUELS,
  duelFini: DUELS,
};

export const cles = (deps: Deps) => deps.depot.clesNotifications(nouvellesCles);

/** L'heure qu'il est sur l'appareil. */
function heureLocale(t: number, fuseau: string): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: fuseau,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(t),
  );
}
export function fuseauConnu(fuseau: string): boolean {
  try {
    heureLocale(0, fuseau);
    return true;
  } catch {
    return false;
  }
}
const faitNuit = (heure: number) =>
  heure >= NOTIFICATIONS.nuit.debut || heure < NOTIFICATIONS.nuit.fin;

interface Quoi {
  message: MessageNotification;
  /** Qui, ou quel jeu : la même étiquette remplace celle d'avant au lieu de s'ajouter. */
  de: string;
  valeurs?: Record<string, string | number>;
  jeu?: JeuId;
  /** Remplace la phrase du message. */
  texte?: string | undefined;
  adresse?: string;
}

async function deposer(deps: Deps, joueurs: string[] | null, q: Quoi): Promise<void> {
  const { titre, texte } = MESSAGES_NOTIFICATIONS[q.message];
  await deps.depot.deposerNotification(joueurs, GENRE_DE[q.message], `${q.message}:${q.de}`, {
    titre,
    texte: q.texte ?? texte,
    valeurs: q.valeurs ?? {},
    adresse: q.adresse ?? ADRESSE_DE[q.message] ?? '/',
    ...(q.jeu && { jeu: q.jeu }),
  });
}

export const TOUS = 'tous';

/** Prévient ce joueur (ou `TOUS`) de ce qui vient d'arriver. Ne lève jamais, même en le cherchant. */
export async function prevenir(
  deps: Deps,
  qui: string | (() => Promise<string | null | undefined>),
  q: Quoi,
): Promise<void> {
  try {
    const joueur = typeof qui === 'function' ? await qui() : qui;
    if (!joueur) return;
    const joueurs = joueur === TOUS ? null : [joueur];
    await deposer(deps, joueurs, q);
    await envoyerAttente(deps, joueurs);
  } catch (e) {
    console.error('[api] notifications :', (e as Error).message);
  }
}

/** À l'admin qui a créé l'invitation : quelqu'un vient de s'en servir. Ne lève jamais. */
export async function prevenirArrivee(
  deps: Deps,
  invitation: number,
  { id, pseudo }: { id: string; pseudo: string },
): Promise<void> {
  try {
    const auteur = await deps.depot.auteurInvitation(invitation);
    if (!auteur?.joueurId) return;
    await prevenir(deps, auteur.joueurId, {
      message: auteur.nom ? 'arriveeNommee' : 'arrivee',
      de: id,
      valeurs: { pseudo, invitation: auteur.nom },
    });
  } catch (e) {
    console.error('[api] notifications :', (e as Error).message);
  }
}

/**
 * Le message tel que l'appareil le reçoit. C'est la forme « Declarative Web Push » : un iPhone sait
 * l'afficher seul, même si son service worker a été effacé ; ailleurs, sw.js la lit.
 */
export function composer(site: string, langue: Langue, etiquette: string, m: MessageLigne): string {
  return JSON.stringify({
    web_push: 8030,
    mutable: true,
    notification: {
      title: dansLaLangue(langue, m.titre, m.valeurs),
      body: dansLaLangue(langue, m.texte, m.valeurs),
      lang: langue,
      tag: etiquette,
      navigate: `${site}${m.adresse}`,
      icon: `${site}/icones/${m.jeu ? `jeu-${m.jeu}` : 'foliii'}-192.png`,
    },
  });
}

async function envoyerUne(
  deps: Deps,
  paire: ClesVapid,
  { id, etiquette, message, appareil }: AttenteLigne,
) {
  const { depot } = deps;
  // Retirée d'abord : deux tournées au même moment ne l'envoient pas deux fois.
  if (!(await depot.retirerNotification(id))) return;
  const jour = jourDansFuseau(deps.maintenant(), appareil.fuseau);
  const parJour = deps.apercu ? SANS_LIMITE : NOTIFICATIONS.parJour;
  if (!(await depot.compterNotification(appareil.id, jour, parJour))) return;
  const { endpoint, p256dh, auth } = appareil;
  const r = await deps.pousser(
    { endpoint, keys: { p256dh, auth } },
    composer(deps.site, appareil.langue, etiquette, message),
    paire,
  );
  if (r === 'perdu') await depot.oublierAppareil(endpoint);
}

async function envoyerAttente(deps: Deps, joueurs: string[] | null): Promise<void> {
  const t = deps.maintenant();
  const parAppareil = new Map<number, AttenteLigne[]>();
  for (const n of await deps.depot.notificationsEnAttente(joueurs)) {
    if (!deps.apercu && faitNuit(heureLocale(t, n.appareil.fuseau))) continue;
    parAppareil.set(n.appareil.id, [...(parAppareil.get(n.appareil.id) ?? []), n]);
  }
  if (parAppareil.size === 0) return;
  const paire = await cles(deps);
  // Un appareil qui échoue n'empêche jamais les autres.
  const envois = await Promise.allSettled(
    [...parAppareil.values()].map(async (lignes) => {
      for (const n of lignes) await envoyerUne(deps, paire, n);
    }),
  );
  for (const e of envois)
    if (e.status === 'rejected')
      console.error('[api] notifications :', (e.reason as Error).message);
}

/** Le mot `nouveau` d'un jeu a changé depuis la dernière fois : tout le monde le sait. */
async function annoncerNouveautes(deps: Deps): Promise<void> {
  const acces = await deps.depot.lireAccesJeux();
  for (const { id, nom, adresse, ouvert, nouveau } of JEUX) {
    // Fermé ou réservé aux testeurs : ce sera annoncé le jour où il s'ouvre à tous.
    if (!ouvert || nouveau === undefined || acces[id]) continue;
    if (!(await deps.depot.annoncerJeu(id, nouveau))) continue;
    await deposer(deps, null, {
      message: nouveau === 'sortie' ? 'sortie' : 'nouveau',
      de: id,
      valeurs: { jeu: nom },
      jeu: id,
      texte: NOUVEAUTES_EN_BREF[id],
      adresse,
    });
  }
}

/** Un ami vient de passer devant, dans un jeu où le joueur a déjà gagné. */
async function annoncerRecords(deps: Deps): Promise<void> {
  const { depot } = deps;
  const joueurs = [...new Set((await depot.appareilsPour('records')).map((a) => a.joueurId))];
  await depot.oublierRecordsVus(joueurs);
  if (joueurs.length === 0) return;
  const amis = new Map(
    await Promise.all(
      joueurs.map(
        async (id) =>
          [id, (await depot.listerAmities(id)).filter((l) => l.etat === 'amis')] as const,
      ),
    ),
  );
  const tous = new Set([...joueurs, ...[...amis.values()].flat().map((l) => l.autreId)]);
  const [niveaux, vus] = await Promise.all([
    lireNiveauxGagnes(depot, [...tous]),
    depot.lireRecordsVus(joueurs),
  ]);
  for (const id of joueurs) {
    const moi = niveaux(id);
    const siens = amis.get(id) ?? [];
    const avant = vus.get(id);
    // D'abord noter : si la suite échoue, on préfère se taire que le redire toutes les dix minutes.
    await depot.ecrireRecordsVus(
      id,
      Object.fromEntries(
        siens.map((l) => [
          l.autreId,
          Object.fromEntries(JEUX.map((j) => [j.id, niveaux(l.autreId)[j.id]])),
        ]),
      ),
    );
    for (const ami of siens)
      for (const { id: jeu, nom } of JEUX) {
        // Un ami tout neuf, ou un jeu tout neuf, n'a encore dépassé personne.
        const hier = avant?.[ami.autreId]?.[jeu];
        const la = niveaux(ami.autreId)[jeu];
        if (hier === undefined || moi[jeu] === 0 || hier > moi[jeu] || la <= moi[jeu]) continue;
        await deposer(deps, [id], {
          message: 'record',
          de: jeu,
          // À la ferme, on parle du niveau où l'on est ; ailleurs, de ceux qu'on a gagnés.
          valeurs: { pseudo: ami.autrePseudo, jeu: nom, n: jeu === 'farm' ? la + 1 : la },
          jeu,
        });
      }
  }
}

/** Vers 17 h sur l'appareil, si le cadeau du jour n'est pas encore ouvert. */
async function rappelerCadeau(deps: Deps): Promise<void> {
  const { depot } = deps;
  const t = deps.maintenant();
  for (const a of await depot.appareilsPour('cadeau')) {
    const heure = heureLocale(t, a.fuseau);
    if (heure < NOTIFICATIONS.heureCadeau || faitNuit(heure)) continue;
    const jour = jourDansFuseau(t, a.fuseau);
    if (a.rappelLe === jour || !(await depot.noterRappel(a.id, jour))) continue;
    const lu = await depot.lireCadeauJour(a.joueurId);
    if (lu && lu.jour >= jourDansFuseau(t, FUSEAU_JOUR)) continue;
    await deposer(deps, [a.joueurId], { message: 'cadeauJour', de: jour });
  }
}

/**
 * La tournée. Elle ne fait que ce qui est dû et ne répond rien d'utile : l'appeler sans raison ne
 * change rien, d'où une adresse sans mot de passe. false : une autre vient de passer.
 */
export async function tournee(deps: Deps): Promise<boolean> {
  const t = deps.maintenant();
  if (!(await deps.depot.commencerTournee(new Date(t), new Date(t - ENTRE_TOURNEES_MS)))) {
    return false;
  }
  for (const etape of [annoncerNouveautes, annoncerRecords, rappelerCadeau]) {
    try {
      await etape(deps);
    } catch (e) {
      console.error('[api] tournée :', etape.name, (e as Error).message);
    }
  }
  await envoyerAttente(deps, null);
  return true;
}
