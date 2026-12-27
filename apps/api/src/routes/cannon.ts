import { duelsCannon, poulsCannon } from './duelsCannon.ts';
import { routesJeu } from './jeu.ts';

/** Popcorn Cannon : en plus de la progression et du classement, les duels entre amis. */
export const cannon = routesJeu('cannon');

cannon.route('/duels', duelsCannon);
cannon.post('/pouls', poulsCannon);
