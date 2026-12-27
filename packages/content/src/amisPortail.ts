/**
 * Les amis sur la page des jeux (choix de Fabio, 27 décembre 2026) : un seul endroit pour tous les
 * jeux. {pseudo} = pseudo d'un ami, {groupe} = nom d'un groupe, {n} = un nombre.
 */
import { traduire } from '@foliii/langues';

export const TEXTES_AMIS_PORTAIL = traduire({
  titre: 'Amis',
  /** Nom accessible du bouton quand des demandes attendent. */
  demandes: 'Amis, {n} {n|demande|demandes}',
  retour: 'Retour',
  chargement: 'Tes amis arrivent…',
  aucun: 'Pas encore d’amis ici. Ajoute quelqu’un que tu connais !',
  /** Sous le pseudo de celui qui demande. */
  veut: 'veut être ton ami',
  oui: 'Oui',
  non: 'Non',
  /** Sous le nom d'un ami à qui on a demandé. */
  attente: 'En attente',
  autres: 'Autres amis',
  ajouter: 'Ajouter un ami',
  /** Ajouter : dire son numéro, ou taper celui de l'autre. */
  dire: 'Dis ce numéro à ton ami',
  duree: 'Il marche {n} minutes.',
  ou: 'ou',
  taper: 'Tape le numéro de ton ami, ou son pseudo',
  champ: 'Numéro ou pseudo',
  valider: 'Ajouter',
  envoyee: 'Demande envoyée à {pseudo} !',
  connais: 'Tu les connais ?',
  amiDe: 'Ami de {pseudo}',
  amiDeDeux: 'Ami de {pseudo} et {autre}',
  ajouterQui: 'Ajouter {pseudo}',
  /** Un nouvel ami. */
  devenus: '{pseudo} et toi, vous êtes amis !',
  devenusAide: 'Vous vous voyez maintenant dans tous les jeux.',
  ok: 'OK',
  retirer: 'Retirer',
  sur: 'Sûr ?',
  /** Première arrivée avec le lien d'un groupe. */
  bienvenue: 'Bienvenue dans {groupe} !',
  dejaAmis: 'Tu as déjà {n} {n|ami|amis} ici.',
  premier: 'Les autres arrivent bientôt.',
  jouer: 'Jouer',
  erreurs: {
    joueurInconnu: 'Personne avec ce numéro ou ce pseudo. Vérifie bien !',
    soiMeme: 'Ça, c’est toi ! Il faut celui de ton ami.',
    dejaAmis: 'Vous êtes déjà amis !',
    tropDAmis: 'Trop d’amis ! Il faut en retirer un avant.',
    tropDeDemandes: 'Assez d’essais pour aujourd’hui. La suite demain !',
    reseau: 'Pas de réseau. Réessaie avec Internet.',
    autre: 'Ça n’a pas marché. Réessaie.',
  },
});
