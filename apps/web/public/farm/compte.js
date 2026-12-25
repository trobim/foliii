/*
 * Lu AVANT l'image de chargement de la ferme (farm/index.html) : sans compte sur l'appareil, on va
 * droit à la connexion, sans montrer le chargement d'une ferme qui ne s'ouvrira pas (demande de
 * Fabio, 25 décembre 2026). Script classique et tout petit : il doit passer avant l'affichage.
 * Mêmes clés que src/ui/compte.ts (vérifié par src/ui/compteAvantFerme.test.ts), même adresse que
 * ADRESSE_PORTAIL. Un compte abîmé est laissé au jeu (Ecran.tsx), qui fait le même renvoi.
 */
(function () {
  try {
    if (localStorage.getItem('foliii.compte.v1')) return;
    if (localStorage.getItem('foliii.essai.sans-compte') === '1') return;
  } catch {
    return; // Stockage refusé : le jeu décide.
  }
  // La page finit de se lire pendant le départ : elle reste vide, couleur du ciel.
  document.documentElement.style.background = '#a9ddeb';
  document.documentElement.style.visibility = 'hidden';
  location.replace('/');
})();
