-- Popcorn Machine : la progression dans le compte et le classement entre amis. Mêmes règles que
-- Popcorn Guard : RLS activée sans aucune politique, aucun droit pour anon/authenticated ; seule
-- l'API (service_role) passe, et elle n'écrit que par la fonction ci-dessous. On ne fait qu'ajouter.

create table public.machine_joueurs (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  -- Niveaux gagnés : tous, et ceux gagnés depuis `lundi`.
  finis integer not null default 0 check (finis >= 0),
  lundi date,
  finis_semaine integer not null default 0 check (finis_semaine >= 0),
  maj_le timestamptz not null default now()
);
alter table public.machine_joueurs enable row level security;
revoke all on table public.machine_joueurs from anon, authenticated;
grant select on table public.machine_joueurs to service_role;

-- Garde le plus grand nombre de niveaux et le rend : deux appareils ne se gênent jamais.
-- `p_lundi` : le lundi de cette semaine, à l'heure de Zurich (donné par l'API).
create function public.enregistrer_progression_machine(
  p_joueur uuid,
  p_finis integer,
  p_lundi date
)
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.machine_joueurs as m (joueur_id, finis, lundi, finis_semaine)
  values (p_joueur, p_finis, p_lundi, p_finis)
  on conflict (joueur_id) do update
     set finis = greatest(m.finis, p_finis),
         finis_semaine = case when m.lundi = p_lundi then m.finis_semaine else 0 end
           + greatest(0, p_finis - m.finis),
         lundi = p_lundi,
         maj_le = now()
  returning m.finis;
$$;

revoke all on function public.enregistrer_progression_machine(uuid, integer, date)
  from public, anon, authenticated;
grant execute on function public.enregistrer_progression_machine(uuid, integer, date)
  to service_role;
