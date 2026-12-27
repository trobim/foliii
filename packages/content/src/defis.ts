import { nombre, remplir, traduire } from '@foliii/langues';

/**
 * Les défis entre amis : ce que tous les jeux et la page des jeux disent pareil. Les modèles se
 * remplissent avec `remplir`.
 */
export const TEXTES_DEFIS = traduire({
  titre: 'Défis',
  defier: 'Défier un ami',
  attente: 'Les amis arrivent…',
  /** Sous le nom d'un ami. */
  libre: 'Pas de défi en cours',
  la: 'Joue en ce moment',
  aToi: '{score}. À toi !',
  reste: 'Encore {n} {n|jour|jours}',
  repondu: 'A joué ton défi',
  /** Les boutons, d'un mot. */
  jouer: 'Jouer',
  /** Un nouveau défi : on joue d'abord, puis ça part. */
  lancer: 'Lancer',
  envoyer: 'Envoyer',
  voir: 'Voir',
  envoye: 'Envoyé',
  revanche: 'Revanche',
  reessayer: 'Réessayer',
  arreter: 'Arrêter',
  ok: 'OK',
  entre: '{moi} : {lui} entre vous',
  gagne: 'Tu gagnes !',
  perdu: '{pseudo} gagne !',
  egalite: 'Égalité !',
  parti: 'C’est envoyé !',
  partiTexte: '{pseudo} a trois jours pour jouer.',
  /** Le niveau gagné l'a été avec une aide (cadeau du jour, coups en plus). */
  aide: 'Tu avais une aide : rejoue ce niveau sans elle pour l’envoyer.',
  contre: 'Contre {pseudo}',
  but: 'Fais mieux que {pseudo}',
  butTexte: 'À battre : {score}.',
  premier: 'Fais ton meilleur score',
  premierTexte: '{pseudo} jouera le même niveau.',
  seul: 'Ajoute des amis sur la page des jeux, puis défie-les ici.',
  compte: 'Entre dans ton compte sur la page des jeux pour défier tes amis.',
  panne: 'Pas d’Internet. Tes défis t’attendent.',
  panneEnvoi: 'Pas d’Internet. Ton score est gardé ici : réessaie.',
  /** Il m'a défié pendant que je jouais. */
  dAbord: 'Réponds d’abord, puis envoie le tien.',
  tropTard: 'Ce défi est fini',
  tropTardTexte: 'Personne ne perd. Lances-en un autre !',
  /** Nom accessible du point vert, et des deux scores pendant la partie. */
  scores: 'Toi : {moi}. {pseudo} : {lui}.',
  nouveaux: 'Défis : {n}',
  /** Sur la page des jeux. */
  banniere: '{pseudo} te défie !',
  banniereFini: '{pseudo} a joué ton défi !',
  banniereDuel: '{pseudo} t’attend !',
  badge: 'À toi !',
  /** Popcorn Machine : un casse-tête à inventer, puis à résoudre. Pas de score à battre. */
  casseTete: {
    aToi: 'Son défi t’attend',
    lancer: 'Inventer',
    panneEnvoi: 'Pas d’Internet. Rien n’est perdu : réessaie.',
    trouve: 'Bien trouvé !',
    amiTrouve: '{pseudo} a trouvé !',
    amiPerdu: '{pseudo} n’a pas trouvé !',
    revanche: 'En faire un',
  },
  /** Popcorn Steam : qui tient le plus longtemps. */
  siege: {
    but: 'Tiens plus longtemps que {pseudo}',
    premier: 'Tiens le plus longtemps possible',
    premierTexte: '{pseudo} aura la même route et les mêmes légumes.',
    gagne: 'Tu as tenu plus longtemps !',
    perdu: '{pseudo} a tenu plus longtemps !',
  },
  /** Un score, avec son unité. */
  unites: {
    tricycle: '{n} {n|servi|servis}',
    pop: '{n} points',
  },
});

/** Un score tel qu'il se lit : « 4 250 », ou « 2:21 » pour un temps tenu, compté en secondes. */
export const direNombre = (jeu: string, n: number): string =>
  jeu === 'steam'
    ? `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`
    : nombre(n);

/** « 12 servis », « 4 250 points », « 2:21 » ; null pour un jeu sans score. */
export function direScore(jeu: string, n: number): string | null {
  if (jeu === 'steam') return direNombre(jeu, n);
  const unites: Readonly<Record<string, string>> = TEXTES_DEFIS.unites;
  const modele = Object.hasOwn(unites, jeu) ? unites[jeu] : undefined;
  return modele ? remplir(modele, { n: direNombre(jeu, n) }) : null;
}
