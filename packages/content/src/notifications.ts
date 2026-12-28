/**
 * Les notifications de Foliii (demande de Fabio, 26 décembre 2026) : ce qui arrive dans les jeux,
 * dit au joueur même quand Foliii est fermé. Des enfants les reçoivent : peu nombreuses, jamais la
 * nuit, et jamais le texte d'un message.
 */
import { traduire } from '@foliii/langues';

/** Les interrupteurs, dans l'ordre de la fenêtre. */
export const GENRES_NOTIFICATIONS = ['amis', 'messages', 'nouveau', 'records', 'cadeau'] as const;
export type GenreNotification = (typeof GENRES_NOTIFICATIONS)[number];

export const NOTIFICATIONS = {
  /** Au plus, par appareil et par jour. */
  parJour: 3,
  /** Rien entre ces deux heures, à l'heure de l'appareil : ce qui arrive la nuit attend le matin. */
  nuit: { debut: 20, fin: 8 },
  /** L'heure du rappel du cadeau du jour, à l'heure de l'appareil. */
  heureCadeau: 17,
  /** Allumés quand le joueur dit oui ; les autres attendent qu'il les choisisse. */
  auDepart: ['amis', 'messages', 'nouveau'] as readonly GenreNotification[],
  /** Au-delà, l'appareil le plus ancien du joueur est oublié. */
  appareilsMax: 10,
} as const;

export const TEXTES_NOTIFICATIONS = traduire({
  titre: 'Notifications',
  /** Proposé une seule fois, à l'ouverture de Foliii depuis l'écran d'accueil. */
  proposer: {
    titre: 'Envie d’être au courant ?',
    texte: 'Un cadeau d’un ami, un nouveau monde : Foliii te le dit, même quand il est fermé.',
    oui: 'Oui',
    plusTard: 'Plus tard',
  },
  appareil: { nom: 'Sur cet appareil', aide: 'Allume ou éteint tout' },
  genres: {
    amis: { nom: 'Amis', aide: 'Cadeaux, dessins, nouveaux amis' },
    messages: { nom: 'Messages', aide: 'Une réponse ou un cadeau de Trobim' },
    nouveau: { nom: 'Nouveautés', aide: 'Nouveaux jeux et nouveaux mondes' },
    records: { nom: 'Records', aide: 'Un ami a battu le tien' },
    cadeau: { nom: 'Cadeau du jour', aide: 'Une fois par jour, à 17 h' },
  },
  limites: 'Trois par jour au plus, jamais la nuit.',
  /** Le joueur (ou l'adulte) a refusé dans la fenêtre de l'appareil : elle ne revient pas. */
  bloquees: 'Ton appareil les bloque. Ouvre ses réglages, puis Foliii, puis Notifications.',
  rate: 'Ça n’a pas marché. Réessaie avec Internet.',
  /** Dans Safari, sur iPhone et iPad. */
  installer: 'Pour les notifications, il faut d’abord Foliii sur l’écran d’accueil.',
  retour: 'Retour',
});

/** Ce qui s'affiche sur l'appareil, traduit par le serveur dans la langue de l'appareil. */
export const MESSAGES_NOTIFICATIONS = traduire({
  cadeauAmi: {
    titre: '{pseudo} t’a offert un cadeau',
    texte: 'Il t’attend dans ta boîte aux lettres.',
  },
  dessin: {
    titre: '{pseudo} t’a envoyé un dessin',
    texte: 'Il t’attend dans ta boîte aux lettres.',
  },
  demande: {
    titre: 'Demande d’ami de {pseudo}',
    texte: 'Tu peux lui répondre sur la page des jeux.',
  },
  accepte: { titre: '{pseudo} a dit oui !', texte: 'Tu peux visiter sa ferme.' },
  reponse: { titre: '{pseudo} t’a répondu', texte: 'Sa réponse est dans tes messages.' },
  cadeauAdmin: { titre: 'Un cadeau de {pseudo}', texte: 'Il est dans tes messages.' },
  nouveau: { titre: 'Du nouveau dans {jeu}', texte: 'Viens voir !' },
  sortie: { titre: 'Nouveau jeu : {jeu}', texte: 'Viens l’essayer !' },
  record: { titre: '{pseudo} a battu ton record', texte: '{jeu}, niveau {n}.' },
  cadeauJour: {
    titre: 'Ton cadeau du jour t’attend',
    texte: 'Ouvre-le sur la page des jeux.',
  },
  defi: { titre: '{pseudo} te défie !', texte: 'Un duel de canons t’attend.' },
  defiJeu: { titre: '{pseudo} te défie !', texte: '{jeu} : à toi de faire mieux.' },
  defiCasseTete: {
    titre: '{pseudo} te défie !',
    texte: '{jeu} : un casse-tête rien que pour toi.',
  },
  defiAttaque: { titre: '{pseudo} te défie !', texte: '{jeu} : ses attaquants arrivent.' },
  defiJoue: { titre: '{pseudo} a joué ton défi', texte: 'Viens voir qui gagne !' },
  tir: { titre: '{pseudo} a tiré', texte: 'À toi de jouer !' },
  /** À l'admin : quelqu'un a créé son compte avec son invitation. */
  arrivee: { titre: '{pseudo} a rejoint Foliii !', texte: 'Avec ton invitation.' },
  arriveeNommee: {
    titre: '{pseudo} a rejoint Foliii !',
    texte: 'Avec ton invitation « {invitation} ».',
  },
  /** À l'admin seulement. `jeu` : son nom, ou Foliii pour la page des jeux. */
  plantage: { titre: '{jeu} a planté', texte: 'Les détails sont dans ton espace admin.' },
  duelFini: { titre: '{pseudo} a fini votre duel', texte: 'Viens voir son dernier tir !' },
});
export type MessageNotification = keyof typeof MESSAGES_NOTIFICATIONS;

/** Où une notification mène : la page des jeux et la ferme ouvrent alors la bonne fenêtre. */
export const ANCRES_NOTIFICATIONS = {
  messages: '#messages',
  champions: '#champions',
  amis: '#amis',
  courrier: '#courrier',
  /** Dans Popcorn Cannon. */
  duels: '#duels',
  /** Dans les autres jeux. */
  defis: '#defis',
  /** L'espace admin. */
  plantages: '#plantages',
} as const;
