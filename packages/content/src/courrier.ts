/* ============================================================================
 * Piquou dans la ferme et le bouton Courrier (rendus COUR-B-icone et COUR-PIQUOU-carte, choisis
 * par Fabio le 19 décembre 2026).
 *
 * - On touche Piquou dans la ferme : sa carte s'ouvre (conseil, « Quoi de neuf ? », quête,
 *   Guide, Niveau). Une petite bulle à icône au-dessus de Piquou dit qu'il y a du neuf.
 * - Le coin bas gauche devient le bouton Courrier (copains, cadeaux, dessins), avec le nombre de
 *   choses à lire.
 *
 * Textes : 10-13 ans, courts, boutons d'UN seul mot, pas d'émoji système. Dans les nouveaux
 * textes, Piquou n'a pas de genre. Jamais le mot « vendre » : un villageois « adopte ».
 * Modèles : {nom} = cochon d'Inde, {prenom} = villageois, {type} = page du carnet, {n} = nombre.
 * ========================================================================== */

export const TEXTES_COURRIER = {
  /** La carte de Piquou. */
  carte: {
    /** Titre de la liste des dernières nouvelles. */
    quoiDeNeuf: 'Quoi de neuf ?',
    /** Liste vide. */
    rien: 'Rien de neuf pour l’instant. Profite !',
    /** Bouton d'une récompense de quête à prendre (un seul mot). */
    prendre: 'Prendre',
    queteFinie: 'Quête finie !',
    queteDuJourFinie: 'Quête du jour finie !',
    /** Un bébé est né (un seul). */
    naissanceUn: 'Bienvenue à {nom} !',
    /** Plusieurs bébés d'un coup. */
    naissancePlusieurs: '{n} bébés à la ferme !',
    /** Un villageois a adopté un cochon d'Inde (les pièces sont montrées à côté). */
    adoption: '{prenom} a adopté {nom}',
    /** Nouvelle page du carnet. */
    page: 'Nouvelle page : {type}',
    /** Nouveauté expliquée par une carte « Nouveau ! » ({titre} = son titre). */
    nouveaute: '{titre}',
    /** Nom accessible des pièces gagnées sur une ligne, ex. « 30 pièces ». */
    pieces: '{n} pièces',
  },
  /** Piquou dans la ferme. */
  piquou: {
    /** Nom accessible du bouton caché (clavier, lecteur d'écran) qui ouvre la carte. */
    clavier: 'Aide de Piquou',
    /** Nom accessible de la bulle à icône au-dessus de Piquou. */
    bulle: {
      etoile: 'Une récompense t’attend',
      bebe: 'Un bébé est arrivé',
      livre: 'Du neuf dans le guide',
    },
  },
  /** Le bouton Courrier, en bas à gauche. */
  courrier: {
    /** Nom accessible, sans rien à lire. */
    nom: 'Courrier',
    /** Nom accessible avec des choses à lire ({n} : cadeaux, demandes, dessins). */
    aLire: 'Courrier : {n} à lire',
    /** Pastille au-delà de 9. */
    plusDeNeuf: '9+',
  },
} as const;
