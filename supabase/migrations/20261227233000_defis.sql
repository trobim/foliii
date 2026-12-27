-- Les défis entre amis, les mêmes pour tous les jeux (docs/decisions/0020-defis-entre-amis.md). Une
-- ligne par jeu et par paire d'amis : leurs victoires, le défi en cours et le dernier fini. L'API
-- vérifie chaque résultat avec les règles du jeu. Le nom du jeu n'est pas contrôlé ici : un jeu de
-- plus ne demande pas de migration. RLS activée sans aucune politique, aucun droit pour
-- anon/authenticated : seule l'API (service_role) lit et écrit. Un compte effacé emporte ses défis.

create table if not exists public.defis (
  jeu text not null check (char_length(jeu) between 1 and 20),
  joueur_a uuid not null references public.joueurs (id) on delete cascade,
  joueur_b uuid not null references public.joueurs (id) on delete cascade,
  victoires_a integer not null default 0 check (victoires_a >= 0),
  victoires_b integer not null default 0 check (victoires_b >= 0),
  -- Le combientième défi entre eux.
  numero integer not null default 0 check (numero >= 0),
  -- La version des règles du jeu : un défi lancé avec d'anciennes règles s'arrête.
  version integer not null,
  -- Le niveau et le score du défi en cours, puis ceux du dernier fini.
  donnees jsonb not null,
  -- Comment celui qui défie a joué ; à part, car les listes n'en ont pas besoin.
  trace jsonb,
  -- Qui doit répondre ; vide : aucun défi en cours.
  tour uuid check (tour in (joueur_a, joueur_b)),
  -- Qui n'a pas encore vu le résultat du dernier.
  a_voir uuid check (a_voir in (joueur_a, joueur_b)),
  -- Trois jours plus tard, le défi s'arrête.
  change_le timestamptz not null default now(),
  revision bigint not null default 1,
  primary key (joueur_a, joueur_b, jeu),
  check (joueur_a < joueur_b)
);
alter table public.defis enable row level security;
revoke all on table public.defis from anon, authenticated;
grant select, insert, update on table public.defis to service_role;
-- La clé primaire sert les recherches par joueur_a ; celle-ci, par joueur_b.
create index if not exists defis_joueur_b on public.defis (joueur_b);

-- Dans quel jeu est chaque joueur en ce moment : le point vert à côté d'un ami. Une ligne par
-- joueur, réécrite tant qu'il joue : rien d'historique. « unlogged » : elle se vide si la base
-- redémarre de travers, et se remplit toute seule.
create unlogged table if not exists public.defis_presents (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  jeu text not null check (char_length(jeu) between 1 and 20),
  vu_le timestamptz not null
);
alter table public.defis_presents enable row level security;
revoke all on table public.defis_presents from anon, authenticated;
grant select, insert, update on table public.defis_presents to service_role;
