# 0010 : Foliii en cinq langues

- **Date** : 25 décembre 2026
- **Décidé par** : Fabio

## Décision

Toute la plateforme (connexion, page des jeux, Popcorn Farm, Metal, Pop et Guard) se joue en français, anglais, allemand, portugais et turc. La langue se choisit dans une liste déroulante du profil, sur la page des jeux.

## Comment

- `packages/langues` : **la phrase française est la clé**. Le code reste en français ; les traductions vivent dans `src/textes/<langue>/<jeu>.json`. Une phrase sans traduction s'affiche en français.
- Dans le code : `traduire({...})` autour d'une constante de textes, `traduireListe([...])` pour une liste de races ou d'achats (les identifiants ne bougent pas), `t('Encore {n} !', { n })` pour une phrase avec des valeurs. `{n|pièce|pièces}` choisit le pluriel.
- Chaque page démarre par un petit `depart.ts` : il charge le dictionnaire, traduit `index.html`, puis lance le jeu. La langue ne change donc jamais en route : en choisir une autre recharge la page.
- Le choix est gardé sur l'appareil (`foliii.langue`) et vaut pour tous les jeux. Sans choix : la langue de l'appareil, sinon l'anglais.
- Les pages portent `translate="no"` : le navigateur ne traduit plus par-dessus (il écrivait « 14 blows » pour « 14 coups »).
- Mimou, Poupi, Popcorn, Chocolat, Piquou et les noms des jeux ne se traduisent pas.

## Pour un nouveau texte ou un nouveau jeu

Ajouter la phrase dans les quatre fichiers. `pnpm --filter @foliii/langues test` cite ce qui manque et ce qui est en trop. Un nouveau jeu s'ajoute à `JEUX` dans `couverture.test.ts` et démarre par `ouvrirEnLangue`.
