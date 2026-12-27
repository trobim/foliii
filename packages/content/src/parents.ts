/** La page des parents et les limites de temps (choix de Fabio, 27 décembre 2026). */
import { traduire } from '@foliii/langues';

export const PARENTS = {
  /** Minutes par jour au choix, en plus de « sans limite ». */
  semaine: [30, 45, 60, 90],
  weekend: [60, 90, 120, 180],
  /** Heures calmes : les heures au choix, et celles proposées d'abord. */
  calmeDebuts: [17, 18, 19, 20, 21, 22, 23],
  calmeFins: [5, 6, 7, 8, 9, 10],
  calme: { debut: 20, fin: 7 },
  /** Minutes en plus, juste pour aujourd'hui ; la première répond à la demande de l'enfant. */
  plus: [15, 30],
  plusMaxParJour: 480,
  /** Jours montrés. */
  jours: 7,
  /** Le temps d'un jour est oublié après ce nombre de jours. */
  garderJours: 31,
  /** Lignes de temps gardées au plus par joueur. */
  lignesMax: 3000,
  /** L'enfant est prévenu quand il reste ce temps. */
  prevenirMinutes: 5,
  /** On laisse finir le niveau commencé, au plus ce temps. */
  finirMinutes: 15,
  /** Sans toucher l'écran pendant ce temps, on ne joue plus. */
  inactifMinutes: 3,
  code: {
    chiffres: 4,
    /** Autant d'erreurs de suite, puis plus rien ne passe pendant la pause. */
    essais: 5,
    pauseMinutes: 15,
    /** Après la création du compte, le parent a ce temps pour choisir son code. */
    creerMinutes: 60,
    /** Page ouverte avec le code puis laissée de côté : elle se referme, l'enfant est sur son appareil. */
    quitterMinutes: 1,
  },
} as const;

export const TEXTES_TEMPS = traduire({
  bientot: 'Encore {n} {n|minute|minutes}',
  finirNiveau: 'Tu peux finir ton niveau.',
  titre: 'C’est fini pour aujourd’hui !',
  garde: 'Tout est bien gardé. À demain !',
  titreCalme: 'Les jeux dorment',
  gardeCalme: 'Tout est bien gardé. Rendez-vous à {heure} !',
  ok: 'OK',
  demander: 'Demander plus',
  demande: 'C’est demandé ! La réponse arrive ici.',
  refus: 'Pas cette fois. À demain !',
  internet: 'Il faut Internet pour demander.',
});

/** L'écran de l'admin (le message part dans sa langue), puis la page des parents. */
export const TEXTES_PARENTS = traduire({
  parents: 'Parents',
  /** Le parent vient de créer le compte (rendu choisi par Fabio, 27 décembre 2026). */
  pret: 'Le compte de {pseudo} est prêt !',
  parentDe: 'Vous êtes le parent de {pseudo} ?',
  parentAide: 'Vous voyez à quoi joue {pseudo}, et vous mettez des limites.',
  enfant: 'Non, je suis {pseudo}',
  code: 'Code des parents',
  codeChoisir: 'Choisissez un code secret',
  codeOuvre: 'Il ouvre « Parents » dans le menu de {pseudo}.',
  codeTaper: 'Tapez votre code',
  codeOublie: 'Oublié ? Changez-le depuis votre lien.',
  codeFaux: 'Ce n’est pas ce code.',
  codeBloque: 'Trop d’essais. Réessayez dans {n} minutes.',
  codeChanger: 'Changer',
  codeAucun: 'Choisir',
  codeGarde: 'C’est enregistré.',
  effacer: 'Effacer',
  retour: 'Retour',
  telephone: 'Aussi sur votre téléphone',
  telephoneScanner: 'Scannez-le avec votre téléphone.',
  telephoneEnvoyer: 'M’envoyer le lien',
  telephoneAide: '{pseudo} ne voit jamais ce lien. Pas de code à taper.',
  fini: 'Terminé',
  retourJeux: 'Retour aux jeux',
  lien: 'Lien des parents',
  lienTitre: 'Parents de {pseudo}',
  lienAide:
    'Il ne montre que {pseudo}. Pour un frère ou une sœur, envoie aussi son lien : tout sera sur la même page.',
  scanner: 'À côté de vous ? Ils scannent ce code.',
  creer: 'Créer le lien',
  creerAide:
    'Les parents voient le temps de jeu, les jeux et les amis. Ils peuvent mettre des limites.',
  message: 'La page de {pseudo} sur Foliii, pour ses parents : {lien}',
  couper: 'Couper le lien',
  couperAide: 'Le lien ne marchera plus et les limites s’enlèvent.',
  /** La page des parents. */
  page: 'La page de {pseudo}',
  voir: 'Voyez quand {pseudo} joue, à quels jeux et avec quels amis.',
  rien: 'Rien à installer, pas de compte.',
  ouvrir: 'Ouvrir',
  semaine: 'Joué en 7 jours',
  aujourdhui: 'Auj.',
  jeux: 'Jeux',
  pasJoue: 'Pas encore joué ces jours-ci.',
  amis: 'Amis',
  pasDAmis: 'Pas encore d’amis.',
  amisAide: 'Entre amis : des émojis et des cadeaux. Il n’y a pas de messagerie.',
  temps: 'Temps par jour',
  ecole: 'Lundi à vendredi',
  weekend: 'Week-end',
  sansLimite: 'Sans limite',
  calme: 'Heures calmes',
  pasDeJeux: 'Pas de jeux de',
  a: 'à',
  finNiveau: 'Votre enfant est prévenu 5 minutes avant, et peut finir son niveau.',
  justeAujourdhui: 'Juste pour aujourd’hui',
  plus: '+{n} min',
  donne: '{n} min de plus aujourd’hui',
  demande: '{pseudo} demande {n} minutes de plus',
  oui: 'Oui',
  non: 'Non',
  minutes: '{n} min',
  heures: '{h} h',
  heuresMinutes: '{h} h {m}',
  appareil: '{pseudo} joue sur cet appareil ?',
  appareilAide: 'Retirez cette page : sinon, {pseudo} peut changer les limites.',
  retirer: 'Retirer',
  coupe: 'Ce lien ne marche plus',
  coupeAide: 'Demandez-en un nouveau à la personne qui vous a invités.',
  panne: 'Pas de connexion. On réessaie…',
  pasEnregistre: 'Pas enregistré. Vérifiez la connexion et réessayez.',
});
