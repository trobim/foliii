export * from './ferme';
export * from './hasard';
export * from './naissances';
export * from './carnet';
export * from './noms';
export * from './migration';
export * from './evenements';
export * from './bilan';
export { texteDe } from './textes';
export type * from './types';
/* J3 : marché du village, achats, envies, quêtes, niveaux (lecture pour la scène et l'interface). */
export {
  actionsCochon,
  chancesCommandes,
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
  aAchete,
  capaciteCabane,
  etatAchat,
  niveauCabane,
  prochaineCabane,
  tailleGrille,
  type EtatAchat,
} from './achats';
export { envieDe, enviesEnCours, nourritureEnvie } from './envies';
export { queteATerminer, queteEnCours, type QueteEnCours } from './quetes';
export { niveauDe, type NiveauJoueur } from './niveaux';
/* v6 : placement libre des objets de la ferme (surbrillance, glisser-poser, achats). */
export {
  caseApparition,
  casesAcces,
  casesDe,
  casesPossibles,
  deplacerObjet,
  dispositionDepart,
  dispositionValide,
  estRotation,
  objetsPresents,
  peutPoser,
  verifierPose,
  type RaisonPose,
  type VerdictPose,
} from './placement';
