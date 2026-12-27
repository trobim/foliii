-- Popcorn Cannon : qui est dans le jeu en ce moment, pour les duels en direct. Une ligne par joueur,
-- réécrite tant que le jeu est à l'écran : où il est, avec quel ami, et sa visée en cours. Rien
-- d'historique : seule la dernière présence existe, et elle ne compte plus après quelques secondes.
-- Table « unlogged » : elle se vide si la base redémarre de travers, et se remplit toute seule.
-- RLS activée sans aucune politique, aucun droit pour anon/authenticated : seule l'API
-- (service_role) lit et écrit. Un compte effacé emporte sa ligne.

create unlogged table public.cannon_presents (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  vu_le timestamptz not null,
  ou text not null check (ou in ('menu', 'niveau', 'salle', 'duel')),
  -- L'ami invité, ou celui du duel à l'écran.
  avec uuid,
  -- L'ami à qui il vient de dire « plus tard ».
  refus uuid,
  visee jsonb
);
alter table public.cannon_presents enable row level security;
revoke all on table public.cannon_presents from anon, authenticated;
grant select, insert, update on table public.cannon_presents to service_role;
