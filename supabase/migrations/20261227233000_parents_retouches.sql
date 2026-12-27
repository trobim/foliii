-- Page des parents, retours de la relecture (docs/decisions/0020-page-des-parents.md) : le secret du
-- lien ne passe plus dans l'adresse d'une requête (les journaux la gardent), « juste pour
-- aujourd'hui » reste borné, et une table pleine n'arrête plus le compte du temps.

create or replace function public.noter_temps(
  p_joueur uuid,
  p_appareil uuid,
  p_jour date,
  p_lignes jsonb,
  p_oublier_avant date,
  p_max integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reste integer;
begin
  delete from public.temps_joue where jour < p_oublier_avant;
  -- Deux envois en même temps passent l'un après l'autre : le plafond tient.
  perform 1 from public.joueurs where id = p_joueur for update;
  select p_max - count(*) into v_reste from public.temps_joue where joueur_id = p_joueur;
  insert into public.temps_joue as t (joueur_id, appareil, jour, jeu, secondes)
  select p_joueur, p_appareil, n.jour, n.jeu, n.secondes
    from (
      select l.jour, l.jeu, max(l.secondes) as secondes, d.jeu is not null as connue,
             -- Seules les lignes nouvelles comptent dans le plafond.
             row_number() over (partition by d.jeu is not null order by l.jour desc, l.jeu) as rang
        from jsonb_to_recordset(p_lignes) as l(jour date, jeu text, secondes integer)
        left join public.temps_joue d
          on d.joueur_id = p_joueur and d.appareil = p_appareil
         and d.jour = l.jour and d.jeu = l.jeu
       where l.jour >= p_oublier_avant
       group by l.jour, l.jeu, d.jeu
    ) n
   where n.connue or n.rang <= v_reste
  on conflict (joueur_id, appareil, jour, jeu)
    do update set secondes = greatest(t.secondes, excluded.secondes);
  return (
    select coalesce(sum(secondes), 0)::integer from public.temps_joue
     where joueur_id = p_joueur and jour = p_jour and appareil <> p_appareil
  );
end;
$$;

create or replace function public.donner_plus(
  p_jeton text,
  p_jour date,
  p_minutes integer,
  p_max integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.parents
     set demande_le = null,
         plus_minutes = least(
           p_max, (case when plus_jour = p_jour then plus_minutes else 0 end) + p_minutes
         ),
         plus_jour = p_jour,
         plus_jusqua = least(
           now() + make_interval(mins => p_max),
           greatest(now(), coalesce(plus_jusqua, now())) + make_interval(mins => p_minutes)
         )
   where jeton = p_jeton;
  return found;
end;
$$;

-- Le temps d'un joueur, tous appareils ensemble.
create function public.lire_temps(p_joueur uuid, p_depuis date)
returns table (jour date, jeu text, secondes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select t.jour, t.jeu, sum(t.secondes)
    from public.temps_joue t
   where t.joueur_id = p_joueur and t.jour >= p_depuis
   group by t.jour, t.jeu;
$$;

create function public.parents_par_jeton(p_jeton text)
returns setof public.parents
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.parents where jeton = p_jeton;
$$;

create function public.regler_limites(
  p_jeton text,
  p_semaine smallint,
  p_weekend smallint,
  p_calme_debut smallint,
  p_calme_fin smallint
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.parents
     set semaine = p_semaine,
         weekend = p_weekend,
         calme_debut = p_calme_debut,
         calme_fin = p_calme_fin
   where jeton = p_jeton;
  return found;
end;
$$;

revoke all on function public.lire_temps(uuid, date) from public, anon, authenticated;
revoke all on function public.parents_par_jeton(text) from public, anon, authenticated;
revoke all on function public.regler_limites(text, smallint, smallint, smallint, smallint)
  from public, anon, authenticated;
grant execute on function public.lire_temps(uuid, date) to service_role;
grant execute on function public.parents_par_jeton(text) to service_role;
grant execute on function public.regler_limites(text, smallint, smallint, smallint, smallint)
  to service_role;
