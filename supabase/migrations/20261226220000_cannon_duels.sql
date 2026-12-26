-- Popcorn Cannon : les duels entre amis. Une ligne par paire d'amis : leur score, et le duel en
-- cours (sa graine, les deux équipes et la liste des tirs, que l'API rejoue pour vérifier chaque
-- tir). RLS activée sans aucune politique, aucun droit pour anon/authenticated : seule l'API
-- (service_role) lit et écrit. Un compte effacé emporte ses duels.

create table public.cannon_duels (
  joueur_a uuid not null references public.joueurs (id) on delete cascade,
  joueur_b uuid not null references public.joueurs (id) on delete cascade,
  victoires_a integer not null default 0 check (victoires_a >= 0),
  victoires_b integer not null default 0 check (victoires_b >= 0),
  -- Le combientième duel entre eux.
  numero integer not null default 0 check (numero >= 0),
  -- La version des règles : un duel commencé avec d'anciennes règles s'arrête.
  version integer not null,
  donnees jsonb not null,
  -- Qui doit tirer ; vide : aucun duel en cours.
  tour uuid check (tour in (joueur_a, joueur_b)),
  -- Qui n'a pas encore vu la fin.
  a_voir uuid check (a_voir in (joueur_a, joueur_b)),
  dernier text not null check (dernier in ('debut', 'defi', 'touche', 'rate', 'rejoue')),
  -- Le dernier tir : trois jours plus tard, le duel s'arrête.
  change_le timestamptz not null default now(),
  -- La dernière fois que chacun avait ce duel sous les yeux : pas de notification dans ce cas.
  present_a timestamptz,
  present_b timestamptz,
  revision bigint not null default 1,
  primary key (joueur_a, joueur_b),
  check (joueur_a < joueur_b)
);
alter table public.cannon_duels enable row level security;
revoke all on table public.cannon_duels from anon, authenticated;
grant select, insert, update on table public.cannon_duels to service_role;
-- La clé primaire sert les recherches par joueur_a ; celle-ci, par joueur_b.
create index cannon_duels_joueur_b on public.cannon_duels (joueur_b);
