-- Les prochains jeux à niveaux : une seule table pour tous, pour qu'un nouveau jeu n'ait plus besoin
-- de migration. Guard, Tricycle, Steam et Cannon gardent la leur : rien n'est déplacé. Mêmes règles
-- qu'elles : RLS activée sans aucune politique, aucun droit pour anon/authenticated ; seule l'API
-- (service_role) passe, et elle n'écrit que par la fonction ci-dessous. On ne fait qu'ajouter.

create table public.jeux_joueurs (
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  -- L'identifiant du jeu (SAUVEGARDES dans @foliii/protocol), choisi par l'API.
  jeu text not null check (jeu ~ '^[a-z]{1,20}$'),
  progression jsonb,
  revision bigint not null default 0,
  -- Niveaux gagnés, pour les Champions.
  gagnes integer not null default 0 check (gagnes >= 0),
  -- Points du classement entre amis : tous, et ceux gagnés depuis `lundi`.
  points bigint not null default 0 check (points >= 0),
  lundi date,
  points_semaine bigint not null default 0 check (points_semaine >= 0),
  maj_le timestamptz not null default now(),
  primary key (joueur_id, jeu)
);
alter table public.jeux_joueurs enable row level security;
revoke all on table public.jeux_joueurs from anon, authenticated;
grant select on table public.jeux_joueurs to service_role;

-- Enregistre la progression si la révision n'a pas bougé (0 : rien encore). false : à relire.
-- `p_lundi` : le lundi de cette semaine, à l'heure de Zurich (donné par l'API).
create function public.enregistrer_progression_jeu(
  p_jeu text,
  p_joueur uuid,
  p_progression jsonb,
  p_gagnes integer,
  p_points bigint,
  p_revision_attendue bigint,
  p_lundi date
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.jeux_joueurs (joueur_id, jeu) values (p_joueur, p_jeu) on conflict do nothing;
  update public.jeux_joueurs
     set progression = p_progression,
         revision = revision + 1,
         gagnes = greatest(gagnes, p_gagnes),
         points = greatest(points, p_points),
         points_semaine = case when lundi = p_lundi then points_semaine else 0 end
           + greatest(0, p_points - points),
         lundi = p_lundi,
         maj_le = now()
   where joueur_id = p_joueur and jeu = p_jeu and revision = p_revision_attendue;
  return found;
end;
$$;

revoke all on function
  public.enregistrer_progression_jeu(text, uuid, jsonb, integer, bigint, bigint, date)
  from public, anon, authenticated;
grant execute on function
  public.enregistrer_progression_jeu(text, uuid, jsonb, integer, bigint, bigint, date)
  to service_role;
