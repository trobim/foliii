-- Popcorn Tricycle : la progression dans le compte et le classement entre amis. Mêmes règles que
-- Popcorn Guard : RLS activée sans aucune politique, aucun droit pour anon/authenticated ; seule
-- l'API (service_role) passe, et elle n'écrit que par la fonction ci-dessous. On ne fait qu'ajouter.

create table public.tricycle_joueurs (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  progression jsonb,
  revision bigint not null default 0,
  -- Niveaux gagnés, pour les Champions.
  gagnes integer not null default 0 check (gagnes >= 0),
  -- Étoiles : toutes, et celles gagnées depuis `lundi`.
  points bigint not null default 0 check (points >= 0),
  lundi date,
  points_semaine bigint not null default 0 check (points_semaine >= 0),
  maj_le timestamptz not null default now()
);
alter table public.tricycle_joueurs enable row level security;
revoke all on table public.tricycle_joueurs from anon, authenticated;
grant select on table public.tricycle_joueurs to service_role;

-- Enregistre la progression si la révision n'a pas bougé (0 : rien encore). false : à relire.
-- `p_lundi` : le lundi de cette semaine, à l'heure de Zurich (donné par l'API).
create function public.enregistrer_progression_tricycle(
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
  insert into public.tricycle_joueurs (joueur_id) values (p_joueur) on conflict do nothing;
  update public.tricycle_joueurs
     set progression = p_progression,
         revision = revision + 1,
         gagnes = greatest(gagnes, p_gagnes),
         points = greatest(points, p_points),
         points_semaine = case when lundi = p_lundi then points_semaine else 0 end
           + greatest(0, p_points - points),
         lundi = p_lundi,
         maj_le = now()
   where joueur_id = p_joueur and revision = p_revision_attendue;
  return found;
end;
$$;

revoke all on function
  public.enregistrer_progression_tricycle(uuid, jsonb, integer, bigint, bigint, date)
  from public, anon, authenticated;
grant execute on function
  public.enregistrer_progression_tricycle(uuid, jsonb, integer, bigint, bigint, date)
  to service_role;
