-- La page des parents (choix de Fabio, 27 décembre 2026) : le temps de jeu, les limites et le lien
-- privé qui les ouvre. Voir docs/decisions/0022-page-des-parents.md.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques.

-- Le temps joué, par appareil, jour et jeu. L'appareil (un tirage au hasard) envoie toujours son
-- total du jour : le renvoyer ne compte jamais deux fois. Jamais l'heure. Oublié après un mois.
create table public.temps_joue (
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  appareil uuid not null,
  jour date not null,
  jeu text not null check (char_length(jeu) between 1 and 20),
  secondes integer not null check (secondes between 0 and 86400),
  primary key (joueur_id, appareil, jour, jeu)
);
alter table public.temps_joue enable row level security;
revoke all on table public.temps_joue from anon, authenticated;
grant select on table public.temps_joue to service_role;
create index temps_joue_jour on public.temps_joue (jour);

-- Une ligne par enfant dont les parents ont un lien. Couper le lien l'efface, limites comprises :
-- plus personne ne pourrait les enlever.
create table public.parents (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  -- En clair pour que l'admin puisse renvoyer le même lien, comme une invitation. Tiré par le serveur.
  jeton text not null unique check (jeton ~ '^[A-Z0-9]{24}$'),
  cree_le timestamptz not null default now(),
  -- Minutes par jour ; null : sans limite.
  semaine smallint check (semaine between 1 and 1440),
  weekend smallint check (weekend between 1 and 1440),
  -- Heures calmes, à l'heure de l'appareil de l'enfant.
  calme_debut smallint check (calme_debut between 0 and 23),
  calme_fin smallint check (calme_fin between 0 and 23),
  -- « Juste pour aujourd'hui » : des minutes en plus ce jour-là, et le droit de jouer jusqu'à cet instant.
  plus_jour date,
  plus_minutes smallint not null default 0 check (plus_minutes between 0 and 1440),
  plus_jusqua timestamptz,
  -- L'enfant en demande plus.
  demande_le timestamptz,
  constraint parents_calme check ((calme_debut is null) = (calme_fin is null))
);
alter table public.parents enable row level security;
revoke all on table public.parents from anon, authenticated;
grant select, insert, update, delete on table public.parents to service_role;

-- Note le temps d'un appareil et rend, en secondes, ce que le joueur a joué ce jour-là sur les autres.
create function public.noter_temps(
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

-- Des minutes en plus, juste pour ce jour ; répond aussi à la demande de l'enfant.
create function public.donner_plus(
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

-- Le secret voyage dans le corps des requêtes : les journaux de la base gardent les adresses.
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

revoke all on function public.noter_temps(uuid, uuid, date, jsonb, date, integer)
  from public, anon, authenticated;
revoke all on function public.donner_plus(text, date, integer, integer)
  from public, anon, authenticated;
grant execute on function public.noter_temps(uuid, uuid, date, jsonb, date, integer) to service_role;
grant execute on function public.donner_plus(text, date, integer, integer) to service_role;
revoke all on function public.lire_temps(uuid, date) from public, anon, authenticated;
revoke all on function public.parents_par_jeton(text) from public, anon, authenticated;
revoke all on function public.regler_limites(text, smallint, smallint, smallint, smallint)
  from public, anon, authenticated;
grant execute on function public.lire_temps(uuid, date) to service_role;
grant execute on function public.parents_par_jeton(text) to service_role;
grant execute on function public.regler_limites(text, smallint, smallint, smallint, smallint)
  to service_role;
