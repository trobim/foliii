export * from './ferme';
export * from './hasard';
export * from './naissances';
export * from './autocollants';
export * from './carnet';
export * from './noms';
export * from './migration';
export * from './evenements';
export * from './bilan';
export { texteDe } from './textes';
export { coursesPayeesRestantes, etatCourse, finirCourse, jourCourse } from './course';
export type * from './types';
/* J3 : marché du village, achats, envies, quêtes, niveaux (lecture pour la scène et l'interface). */
export {
  actionsCochon,
  chancesCommandes,
  compteurMenu,
  commandeDe,
  commandeRemplie,
  estHeros,
  estTresContent,
  messageCommande,
  peutServir,
  prixDe,
  recompenseCommande,
  villageoisALaBarriere,
  type ActionCochon,
  type PrixConfier,
  type RaisonRefus,
  type VerdictServir,
  type VillageoisALaBarriere,
} from './marche';
export {
  achatsEtats,
  confortFerme,
  aAchete,
  capaciteCabane,
  etatAchat,
  niveauCabane,
  prochaineCabane,
  tailleGrille,
  type EtatAchat,
} from './achats';
export { dureeEnvie, envieDe, enviesEnCours, sorteDisponible, sortesEnvie } from './envies';
export { queteATerminer, queteEnCours, type QueteEnCours } from './quetes';
export {
  cadeauxDonnes,
  donnerCadeauxNiveau,
  infosNiveau,
  niveauDe,
  renommeeDe,
  type NiveauJoueur,
} from './niveaux';
export {
  avancerQuetesDuJour,
  jourDe,
  premiersPasFinis,
  queteDuJourATerminer,
  quetesDuJourEnCours,
  recompenserQueteDuJour,
  renouvelerQuetesDuJour,
  tirerQuetesDuJour,
  type QueteDuJourEnCours,
} from './quetesDuJour';
/* Coin des aventures : place des cristaux et course qui glissent derrière l'enclos. */
export {
  colonnesAventures,
  colonnesValides,
  deplacerAventure,
  type ColonnesAventures,
} from './aventures';
/* v6 : placement libre des objets de la ferme (surbrillance, glisser-poser, achats). */
export {
  aDeLaPlacePour,
  caseApparition,
  casesAcces,
  casesAccesFerme,
  casesAtteignablesAvec,
  casesDe,
  casesPossibles,
  cheminCabane,
  deplacerObjet,
  dispositionDepart,
  dispositionValide,
  estRotation,
  achatsInstalles,
  objetsPresents,
  peutPoser,
  portillonDe,
  porteCabane,
  verifierPose,
  type RaisonPose,
  type VerdictPose,
} from './placement';
/* Appui long sur un objet : bouger, vendre, ranger ; la réserve (objets rangés). */
export {
  estEnReserve,
  gestesObjet,
  prixRevente,
  rangerObjet,
  reserveDe,
  sortirDeReserve,
  vendreObjet,
} from './reserve';
/* Maison en modules : pièces collées à la cabane, étages, tunnels (règles et lecture pour la scène). */
export {
  empriseSol,
  etagesDebloques,
  modulesMaison,
  modulesOfferts,
  noeudsTournes,
  plafondSol,
  posesPossibles,
  poserModule,
  retirerModule,
  verifierModule,
  voisinsMaison,
  type NoeudMaison,
  type PlaceModule,
  type PoseModule,
  type RaisonModule,
  type VerdictModule,
  type VoisinMaison,
} from './maison';
export type { EtageMaison, SorteModule } from '@foliii/content';
/* Extensions : des bandes de terrain sur un côté entier de la ferme (rectangle, panneaux). */
export {
  bandesFerme,
  bandesParCote,
  casesCultures,
  repereParcelle,
  cotesLibres,
  estCoteFerme,
  estExtension,
  extensionsDe,
  rectangleFerme,
  reparerExtensions,
  type BandeFerme,
  type BandesParCote,
  type CaseCulture,
  type ExtensionCultivee,
  type RectangleCases,
} from './extensions';
/* Potager, verger et petits pots : parcelles, arbres, pots (lecture pour la scène et l'interface). */
export {
  aLePot,
  actionArbre,
  actionParcelle,
  actionPot,
  arbresVerger,
  dureeCulture,
  dureePousse,
  etapeArbre,
  etapePotager,
  etatArbre,
  etatParcelle,
  etatPot,
  parcellesPotager,
  potsFerme,
  potsPresents,
  reparerCultures,
  type CultureEnPlace,
  type PotEnPlace,
  type EtatArbre,
  type EtatParcelle,
} from './cultures';
export { etatSerre, type EtatSerre } from './serre';
/* Garde-manger : le stock unique (granulés et récoltes), sa capacité, sa carte, le sac de granulés. */
export {
  capaciteGardeManger,
  conseilStockVide,
  estSorteStock,
  etatSacGranules,
  gardeManger,
  nomSorte,
  panier,
  placesLibres,
  placesUtilisees,
  stockDe,
  type EtatSacGranules,
  type SorteEnStock,
  type VueGardeManger,
} from './gardeManger';
/* Plusieurs nids : le nid de départ et ceux des extensions. */
export { aLeNid, auNid, enSiesteAuNid, estNidId, nidDe, nidsDe, reparerNids } from './nids';
export type { CoteFerme, NidId } from '@foliii/content';
/* J5 : les copains (cadeaux entre fermes, classement entre amis). */
export {
  offrirCadeau,
  peutOffrir,
  recevoirCadeau,
  retenirProgression,
  scoreClassement,
  type Cadeau,
  type CochonCadeau,
  type ContenuCadeau,
  type ErreurOffrir,
  type ErreurRecevoir,
  type ProgressionRetenue,
  type RaisonPasOffrir,
  type ScoreClassement,
} from './amis';
/* J7 : le Mont Givre (monde Neige) : Givre sauvages, adoptions, Poupi. */
export {
  CIBLE_POUPI,
  calculerGeste,
  etatNeige,
  messageGivre,
  messageGrotte,
  messagePorte,
  neigeDepart,
  neigeOuverte,
  tirerGivre,
  type AttenteVue,
  type CibleGeste,
  type VueGivre,
  type VueNeige,
  type VuePoupi,
} from './neige';
/* Les mondes d'après la Neige (Volcan…) : sauvages, adoptions, héros. */
export {
  aSonPouvoir,
  etatMonde,
  messagePortail,
  messageRepaire,
  mondeDe,
  mondeOuvert,
  type ActionMonde,
  type VueMonde,
  type VueSauvage,
} from './mondes';
/* Cache-cache avec Chocolat : déblocage, parties récompensées du jour, cachettes d'une partie. */
export {
  cacheCacheDebloque,
  cachettesCacheCache,
  partiesCacheCacheRestantes,
  type CachetteCacheCache,
  type ObjetCachette,
  type PartieCacheCache,
} from './cacheCache';
export { jourDansFuseau } from './jours';
/* Améliorations par niveau du garde-manger, de l'abreuvoir et de la mangeoire. */
export { ALLURES_MAX, allureObjet, prochaineAmelioration } from './ameliorations';
/* Tutoriel : premiers pas, proposition aux anciennes fermes, cartes « Nouveau ! ». */
export {
  etapeTuto,
  etapeTutoEnAttente,
  etatTuto,
  nouveautesAMontrer,
  nouveauVu,
  perouPossible,
  type ContexteNouveautes,
} from './tuto';

/* Cadeau du jour de la page des jeux. */
export { recevoirCadeauxJour } from './cadeauJour';
export { recevoirLettres, type CadeauFerme } from './lettres';
