/**
 * L'invitation à partager (demande de Fabio, 26 décembre 2026) : le message que l'admin envoie, la
 * page d'accueil de l'invité, et les gestes pour mettre Foliii sur son téléphone, sa tablette ou son ordinateur.
 */
import { traduire } from '@foliii/langues';

/**
 * Le message, ligne par ligne, en français : l'admin choisit sa langue, qui n'est pas forcément
 * celle de sa page. Chaque ligne est donc traduite au moment de l'envoi (ui/AdminInviter.tsx).
 */
export const MESSAGE_INVITATION = [
  'Viens jouer à Foliii avec nous, sur téléphone, tablette ou ordinateur !',
  '',
  '1. Ouvre ton invitation :',
  '{lien}',
  '2. Choisis un pseudo et un code secret.',
  '3. Suis les étapes pour mettre Foliii sur ton appareil.',
  '',
  'Ton invitation marche une seule fois, jusqu’au {date}.',
] as const;

/** La dernière ligne, quand elle est pour plusieurs. */
export const MESSAGE_INVITATION_GROUPE =
  'Votre invitation marche pour {n} personnes, jusqu’au {date}.';

export const TEXTES_INVITATION = traduire({
  message: MESSAGE_INVITATION,
  messageGroupe: MESSAGE_INVITATION_GROUPE,
  /** Écran de l'admin. */
  nouvelle: 'Nouvelle invitation',
  duree: 'Marche une seule fois, jusqu’au {date}.',
  dureeGroupe: 'Pour {n} personnes, jusqu’au {date}.',
  pourQui: 'Pour qui ?',
  combien: 'Combien de personnes ?',
  tempsVoulu: 'Combien de temps ?',
  jours: '{n} {n|jour|jours}',
  cadeau: 'Cadeau de bienvenue',
  aucun: 'Aucun',
  pieces: '{n} pièces',
  amis: 'Amis dès le départ',
  amisAide: 'Ils auront déjà quelqu’un avec qui jouer.',
  pourQuiAide: 'Un mot que toi seul vois. Pas de vrai nom.',
  creer: 'Créer',
  scanner: 'À côté de toi ? Il suffit de scanner.',
  qr: 'Code à scanner',
  langue: 'Langue du message',
  apercu: 'Message',
  partager: 'Partager',
  copier: 'Copier',
  copie: 'Copié !',
  /** La liste des invitations. */
  attente: 'En attente',
  expirees: 'Expirées',
  arrives: 'Ils ont rejoint Foliii',
  reste: 'Encore {n} {n|jour|jours}',
  arrivesSur: '{n} sur {total} sont là',
  toujours: 'Sans date de fin',
  personne: 'Personne ne s’en est servi.',
  avec: '{date}, avec « {nom} »',
  utilisee: 'Utilisée',
  renvoyer: 'Renvoyer',
  effacer: 'Effacer',
  /** Les groupes : tout le monde y est ami (choix de Fabio, 27 décembre 2026). */
  groupes: {
    joueurs: '{n} {n|joueur|joueurs}',
    personne: 'Personne pour l’instant',
    inviter: 'Inviter',
    changer: 'Changer le groupe {nom}',
    nouveau: 'Nouveau groupe',
    aide: 'Dans un groupe, tout le monde est ami avec tout le monde.',
    nom: 'Nom du groupe',
    nomAide: 'Les joueurs du groupe voient ce nom.',
    qui: 'Qui est dedans ?',
    enregistrer: 'Enregistrer',
    effacer: 'Effacer le groupe',
    effacerAide: 'Son lien s’arrête. Les amis restent amis.',
    sansGroupe: 'Sans groupe',
    envoyer: 'Envoyer le lien',
    choix: 'Autres choix',
    autreLien: 'Faire un autre lien',
  },
  /** Page de l'invité. */
  invite: 'Tu as une invitation !',
  creeTonCompte: 'Crée ton compte pour jouer.',
  dejaLa: 'Ton invitation est déjà là.',
  dejaCompte: 'J’ai déjà un compte',
  /** Le lien ouvert par un joueur connecté. */
  dejaConnecte:
    'Tu joues ici avec {pseudo}. Pour créer un autre compte, déconnecte-toi dans le menu.',
  /** Mettre Foliii sur l'écran d'accueil. */
  installer: {
    iphone: 'Mets Foliii sur ton iPhone',
    ipad: 'Mets Foliii sur ton iPad',
    android: 'Mets Foliii sur ton téléphone',
    tablette: 'Mets Foliii sur ta tablette',
    mac: 'Mets Foliii sur ton Mac',
    ordinateur: 'Mets Foliii sur ton ordinateur',
    favori: 'Garde Foliii sous la main',
  },
  unGeste: 'Un seul geste, et il s’ouvre comme une application.',
  boutonInstaller: 'Installer',
  plusTard: 'Plus tard',
  apple: {
    partager:
      'Touche « Partager » dans Safari. Tu ne le vois pas ? Touche d’abord les trois points.',
    ajouter: 'Choisis « Sur l’écran d’accueil », puis « Ajouter ».',
    ouvrir: 'Ouvre Foliii depuis ton écran d’accueil et entre avec {pseudo} et ton code secret.',
  },
  android: {
    menu: 'Touche les trois points de ton navigateur.',
    ajouter: 'Choisis « Ajouter à l’écran d’accueil », puis « Installer ».',
    ouvrir: 'Ouvre Foliii depuis ton écran d’accueil.',
  },
  mac: {
    partager: 'Clique sur « Partager » dans Safari.',
    ajouter: 'Choisis « Ajouter au Dock », puis « Ajouter ».',
    ouvrir: 'Ouvre Foliii depuis le Dock et entre avec {pseudo} et ton code secret.',
  },
  ordinateur: {
    icone:
      'Clique sur l’icône d’installation, au bout de la barre d’adresse, puis sur « Installer ».',
    ouvrir: 'Ouvre Foliii comme tes autres applications.',
  },
  /** Firefox et les autres : rien à installer. */
  favori: 'Ajoute cette page à tes favoris pour la retrouver d’un clic.',
});
