-- Statistiques de l'admin : où les joueurs bloquent. Chaque jeu note ses parties finies : le jeu, le
-- niveau, gagné ou raté, et le jour (jamais l'heure). Rien d'autre ; oublié après un mois.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques,
-- l'API (service_role) passe par les deux fonctions.

create table public.parties_finies (
  id uuid primary key,
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  jeu text not null check (jeu in ('metal', 'pop', 'guard', 'tricycle', 'machine')),
  niveau text not null check (char_length(niveau) between 1 and 20),
  gagne boolean not null,
  jour date not null
);
alter table public.parties_finies enable row level security;
revoke all on table public.parties_finies from anon, authenticated, service_role;
create index parties_finies_joueur_id on public.parties_finies (joueur_id);
create index parties_finies_jour on public.parties_finies (jour);

-- Ajoute des parties (une déjà connue ne compte pas deux fois) et oublie les trop vieilles, de tous.
create function public.noter_parties(
  p_joueur uuid,
  p_parties jsonb,
  p_oublier_avant date,
  p_max integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reste integer;
begin
  delete from public.parties_finies where jour < p_oublier_avant;
  -- Deux envois en même temps passent l'un après l'autre : le plafond tient.
  perform 1 from public.joueurs where id = p_joueur for update;
  select p_max - count(*) into v_reste from public.parties_finies where joueur_id = p_joueur;
  insert into public.parties_finies (id, joueur_id, jeu, niveau, gagne, jour)
  select p.id, p_joueur, p.jeu, p.niveau, p.gagne, p.jour
    from jsonb_to_recordset(p_parties)
      as p(id uuid, jeu text, niveau text, gagne boolean, jour date)
   where p.jour >= p_oublier_avant
   limit greatest(0, v_reste)
  on conflict (id) do nothing;
end;
$$;

-- Oublie les trop vieilles aussi, si plus personne ne joue. Des nombres seulement, depuis `p_depuis` (`p_instant` : le début de ce jour-là).
-- `p_echecs` : à partir de combien d'échecs on est bloqué, par jeu.
create function public.statistiques(
  p_depuis date,
  p_instant timestamptz,
  p_echecs jsonb,
  p_max integer,
  p_oublier_avant date
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  delete from public.parties_finies where jour < p_oublier_avant;
  with venus as (
    select joueur_id, 'farm' as jeu from public.fermes where maj_le >= p_instant
    union select joueur_id, 'metal' from public.metal_parties where maj_le >= p_instant
    union select joueur_id, 'pop' from public.pop_joueurs where maj_le >= p_instant
    union select joueur_id, 'guard' from public.guard_joueurs where maj_le >= p_instant
    union select joueur_id, 'tricycle' from public.tricycle_joueurs where maj_le >= p_instant
    union select joueur_id, 'machine' from public.machine_joueurs where maj_le >= p_instant
    union select joueur_id, jeu from public.parties_finies where jour >= p_depuis
  ),
  essais as (
    select joueur_id, jeu, niveau,
           count(*) filter (where not gagne) >= (p_echecs ->> jeu)::integer as bloque,
           bool_or(gagne) as gagne
      from public.parties_finies
     where jour >= p_depuis
     group by joueur_id, jeu, niveau
  ),
  niveaux as (
    select jeu, niveau,
           count(*) as joueurs,
           count(*) filter (where bloque) as bloques,
           count(*) filter (where not gagne) as pas_gagne
      from essais
     group by jeu, niveau
    having bool_or(bloque)
     order by bloques desc, pas_gagne desc, joueurs, jeu, niveau
     limit p_max
  )
  select jsonb_build_object(
    'joueurs', (select count(distinct joueur_id) from venus),
    'gagnes', (select count(*) from essais where gagne),
    'jeux', (
      select coalesce(jsonb_object_agg(jeu, n), '{}'::jsonb)
        from (select jeu, count(*) as n from venus group by jeu) j
    ),
    'bloques', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'jeu', jeu, 'niveau', niveau, 'joueurs', joueurs,
            'bloques', bloques, 'pasGagne', pas_gagne
          )
          order by bloques desc, pas_gagne desc, joueurs, jeu, niveau
        ),
        '[]'::jsonb
      )
      from niveaux
    )
  );
$$;

revoke all on function public.noter_parties(uuid, jsonb, date, integer)
  from public, anon, authenticated;
revoke all on function public.statistiques(date, timestamptz, jsonb, integer, date)
  from public, anon, authenticated;
grant execute on function public.noter_parties(uuid, jsonb, date, integer) to service_role;
grant execute on function public.statistiques(date, timestamptz, jsonb, integer, date) to service_role;
