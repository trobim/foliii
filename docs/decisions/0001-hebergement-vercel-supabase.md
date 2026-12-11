# 0001. Hébergement Vercel + Supabase

- **Date** : 9 décembre 2026. **Décidé par** : Fabio.
- **Décision** : le jeu et l'API sont sur Vercel, les données (Postgres, comptes, temps réel, fichiers) sur Supabase. Remplace le plan Synology + Docker.
- **Pourquoi** : aucun serveur à entretenir, aperçu par pull request, HTTPS automatique.
- **Conséquences** : formule gratuite au départ (pause après 7 jours sans activité, pas de sauvegarde automatique), Supabase Pro à l'arrivée des amis.
