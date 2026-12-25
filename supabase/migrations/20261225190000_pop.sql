-- Popcorn Pop : la progression dans le compte, le loto du jour, le puzzle du jour et le classement
-- entre amis. Mêmes règles que Popcorn Metal : RLS activée sans aucune politique, aucun droit pour
-- anon/authenticated ; seule l'API (service_role) passe, et elle n'écrit que par les fonctions
-- ci-dessous (`security definer`, `search_path` vide). On ne fait qu'ajouter.

create table public.pop_joueurs (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  progression jsonb,
  revision bigint not null default 0,
  -- Les points des niveaux suivent la progression ; le bonus vient du loto et des puzzles.
  points_niveaux bigint not null default 0 check (points_niveaux >= 0),
  points_bonus bigint not null default 0 check (points_bonus >= 0),
  gouters integer not null default 0 check (gouters >= 0),
  fleurs integer not null default 0 check (fleurs >= 0),
  maj_le timestamptz not null default now()
);
alter table public.pop_joueurs enable row level security;
revoke all on table public.pop_joueurs from anon, authenticated;
grant select on table public.pop_joueurs to service_role;

-- Un jour de jeu (heure de Zurich, donnée par l'API).
create table public.pop_jours (
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  jour date not null,
  points bigint not null default 0 check (points >= 0),
  lot text check (char_length(lot) between 1 and 20),
  bouquet boolean not null default false,
  puzzle integer not null default 0 check (puzzle >= 0),
  primary key (joueur_id, jour)
);
alter table public.pop_jours enable row level security;
revoke all on table public.pop_jours from anon, authenticated;
grant select on table public.pop_jours to service_role;

-- Ajoute des points au jour (et crée sa ligne). Interne aux fonctions ci-dessous.
create function public.crediter_jour_pop(p_joueur uuid, p_jour date, p_points bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.pop_jours as j (joueur_id, jour, points)
  values (p_joueur, p_jour, p_points)
  on conflict (joueur_id, jour) do update set points = j.points + excluded.points;
$$;

-- Enregistre la progression si la révision n'a pas bougé (0 : rien encore). false : à relire.
create function public.enregistrer_progression_pop(
  p_joueur uuid,
  p_progression jsonb,
  p_points bigint,
  p_revision_attendue bigint,
  p_jour date
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avant public.pop_joueurs;
begin
  insert into public.pop_joueurs (joueur_id) values (p_joueur) on conflict do nothing;
  select * into v_avant from public.pop_joueurs where joueur_id = p_joueur for update;
  if v_avant.revision <> p_revision_attendue then
    return false;
  end if;
  update public.pop_joueurs
     set progression = p_progression,
         revision = revision + 1,
         points_niveaux = greatest(points_niveaux, p_points),
         maj_le = now()
   where joueur_id = p_joueur;
  if p_points > v_avant.points_niveaux then
    perform public.crediter_jour_pop(p_joueur, p_jour, p_points - v_avant.points_niveaux);
  end if;
  return true;
end;
$$;

-- Ouvre le loto du jour, une seule fois : false s'il l'était déjà. Chaque loto fait pousser une
-- fleur ; toutes les `p_palier` fleurs, le bouquet s'ajoute.
create function public.ouvrir_loto_pop(
  p_joueur uuid,
  p_jour date,
  p_lot text,
  p_points integer,
  p_gouters integer,
  p_palier integer,
  p_bouquet_points integer,
  p_bouquet_gouters integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fleurs integer;
  v_bouquet boolean;
  v_points integer;
begin
  insert into public.pop_joueurs (joueur_id) values (p_joueur) on conflict do nothing;
  select fleurs + 1 into v_fleurs
    from public.pop_joueurs where joueur_id = p_joueur for update;
  v_bouquet := v_fleurs % p_palier = 0;
  v_points := p_points + case when v_bouquet then p_bouquet_points else 0 end;
  insert into public.pop_jours (joueur_id, jour) values (p_joueur, p_jour) on conflict do nothing;
  update public.pop_jours
     set lot = p_lot, bouquet = v_bouquet, points = points + v_points
   where joueur_id = p_joueur and jour = p_jour and lot is null;
  if not found then
    return false;
  end if;
  update public.pop_joueurs
     set fleurs = v_fleurs,
         points_bonus = points_bonus + v_points,
         gouters = gouters + p_gouters + case when v_bouquet then p_bouquet_gouters else 0 end,
         maj_le = now()
   where joueur_id = p_joueur;
  return true;
end;
$$;

-- Garde le meilleur score au puzzle d'un jour ; seule la différence rapporte des points.
create function public.noter_puzzle_pop(p_joueur uuid, p_jour date, p_score integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gain integer;
begin
  insert into public.pop_joueurs (joueur_id) values (p_joueur) on conflict do nothing;
  perform 1 from public.pop_joueurs where joueur_id = p_joueur for update;
  insert into public.pop_jours (joueur_id, jour) values (p_joueur, p_jour) on conflict do nothing;
  select p_score - puzzle into v_gain
    from public.pop_jours where joueur_id = p_joueur and jour = p_jour;
  if v_gain <= 0 then
    return;
  end if;
  update public.pop_jours
     set puzzle = p_score, points = points + v_gain
   where joueur_id = p_joueur and jour = p_jour;
  update public.pop_joueurs
     set points_bonus = points_bonus + v_gain, maj_le = now()
   where joueur_id = p_joueur;
end;
$$;

-- Mange un goûter ; false s'il n'y en a plus.
create function public.manger_gouter_pop(p_joueur uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.pop_joueurs
     set gouters = gouters - 1, maj_le = now()
   where joueur_id = p_joueur and gouters > 0;
  return found;
end;
$$;

-- Les points de ces joueurs : depuis lundi, depuis toujours, et au puzzle du jour.
create function public.classement_pop(p_ids uuid[], p_lundi date, p_jour date)
returns table (joueur_id uuid, semaine bigint, toujours bigint, puzzle integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.joueur_id,
         coalesce(sum(j.points), 0)::bigint,
         p.points_niveaux + p.points_bonus,
         coalesce(max(j.puzzle) filter (where j.jour = p_jour), 0)
    from public.pop_joueurs p
    left join public.pop_jours j
      on j.joueur_id = p.joueur_id and j.jour between p_lundi and p_jour
   where p.joueur_id = any (p_ids)
   group by p.joueur_id;
$$;

revoke all on function public.crediter_jour_pop(uuid, date, bigint)
  from public, anon, authenticated;
revoke all on function public.enregistrer_progression_pop(uuid, jsonb, bigint, bigint, date)
  from public, anon, authenticated;
revoke all on function public.ouvrir_loto_pop(uuid, date, text, integer, integer, integer, integer, integer)
  from public, anon, authenticated;
revoke all on function public.noter_puzzle_pop(uuid, date, integer)
  from public, anon, authenticated;
revoke all on function public.manger_gouter_pop(uuid) from public, anon, authenticated;
revoke all on function public.classement_pop(uuid[], date, date) from public, anon, authenticated;
grant execute on function public.enregistrer_progression_pop(uuid, jsonb, bigint, bigint, date)
  to service_role;
grant execute on function public.ouvrir_loto_pop(uuid, date, text, integer, integer, integer, integer, integer)
  to service_role;
grant execute on function public.noter_puzzle_pop(uuid, date, integer) to service_role;
grant execute on function public.manger_gouter_pop(uuid) to service_role;
grant execute on function public.classement_pop(uuid[], date, date) to service_role;
