-- L'admin peut revenir en arrière dans la ferme d'un joueur, lui rendre une partie de Popcorn Metal
-- effacée, et mettre son compte en pause. Les autres jeux gardent toujours le plus loin : rien ne
-- s'y perd, rien n'est gardé ici.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques.

alter table public.joueurs add column pause boolean not null default false;

create table public.sauvegardes (
  id bigint generated always as identity primary key,
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  jeu text not null check (jeu in ('farm', 'metal')),
  donnees jsonb not null,
  version integer not null,
  -- Dernière fois que le joueur a joué cette partie-là.
  faite_le timestamptz not null
);
alter table public.sauvegardes enable row level security;
revoke all on table public.sauvegardes from anon, authenticated;
grant select on table public.sauvegardes to service_role;
create unique index sauvegardes_joueur on public.sauvegardes (joueur_id, jeu, faite_le);

-- Garde une copie, et oublie les plus vieilles au-delà de 14 par joueur et par jeu. Interne.
create function public.garder_sauvegarde(
  p_joueur uuid,
  p_jeu text,
  p_donnees jsonb,
  p_version integer,
  p_faite_le timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Compte en train d'être effacé : ses parties partent avec lui, sans copie.
  perform 1 from public.joueurs where id = p_joueur;
  if not found then
    return;
  end if;
  insert into public.sauvegardes (joueur_id, jeu, donnees, version, faite_le)
  values (p_joueur, p_jeu, p_donnees, p_version, p_faite_le)
  on conflict (joueur_id, jeu, faite_le) do nothing;
  delete from public.sauvegardes
   where joueur_id = p_joueur and jeu = p_jeu
     and id not in (
       select id from public.sauvegardes
        where joueur_id = p_joueur and jeu = p_jeu
        order by faite_le desc
        limit 14
     );
end;
$$;

-- La première sauvegarde d'un nouveau jour (Zurich) garde la ferme telle qu'elle était laissée.
create function public.garder_ferme_de_la_veille()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (old.maj_le at time zone 'Europe/Zurich')::date
     < (now() at time zone 'Europe/Zurich')::date then
    begin
      perform public.garder_sauvegarde(
        old.joueur_id, 'farm', old.donnees, old.version, old.maj_le
      );
    exception when others then
      -- Une copie ratée ne fait jamais perdre la partie du joueur.
      raise warning 'sauvegarde de la ferme : %', sqlstate;
    end;
  end if;
  return new;
end;
$$;
create trigger fermes_garder before update of donnees on public.fermes
  for each row execute function public.garder_ferme_de_la_veille();

-- Une partie de Popcorn Metal effacée, ou remplacée par une autre à la même place.
create function public.garder_partie_metal_effacee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or old.donnees ->> 'id' is distinct from new.donnees ->> 'id' then
    begin
      perform public.garder_sauvegarde(old.joueur_id, 'metal', old.donnees, 0, old.maj_le);
    exception when others then
      raise warning 'sauvegarde de Popcorn Metal : %', sqlstate;
    end;
  end if;
  return null;
end;
$$;
create trigger metal_parties_garder after delete or update of donnees on public.metal_parties
  for each row execute function public.garder_partie_metal_effacee();

-- La ferme redevient `p_donnees` (une copie relue et vérifiée par l'API). Celle d'aujourd'hui est
-- gardée d'abord, pour pouvoir changer d'avis. La révision monte : les appareils l'adoptent.
create function public.revenir_ferme(p_joueur uuid, p_donnees jsonb, p_version integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ferme public.fermes;
begin
  select * into v_ferme from public.fermes where joueur_id = p_joueur for update;
  if not found then
    insert into public.fermes (joueur_id, donnees, version) values (p_joueur, p_donnees, p_version);
    return;
  end if;
  perform public.garder_sauvegarde(
    p_joueur, 'farm', v_ferme.donnees, v_ferme.version, v_ferme.maj_le
  );
  update public.fermes
     set donnees = p_donnees, version = p_version, revision = revision + 1, maj_le = now()
   where joueur_id = p_joueur;
end;
$$;

-- Rend une partie de Popcorn Metal à la première place libre. Rend 'ok', 'inconnue' ou 'plein'.
create function public.rendre_partie_metal(p_joueur uuid, p_sauvegarde bigint, p_places integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_donnees jsonb;
  v_place smallint;
begin
  -- Deux appuis à la fois : la partie ne revient qu'une fois.
  select donnees into v_donnees from public.sauvegardes
   where id = p_sauvegarde and joueur_id = p_joueur and jeu = 'metal' for update;
  if not found then
    return 'inconnue';
  end if;
  select s into v_place from generate_series(1, p_places) s
   where not exists (
     select 1 from public.metal_parties where joueur_id = p_joueur and emplacement = s
   )
   order by s limit 1;
  if v_place is null then
    return 'plein';
  end if;
  insert into public.metal_parties (joueur_id, emplacement, donnees, revision)
  values (p_joueur, v_place, v_donnees, nextval('public.metal_revisions'))
  on conflict (joueur_id, emplacement) do nothing;
  if not found then
    return 'plein';
  end if;
  delete from public.sauvegardes where id = p_sauvegarde;
  return 'ok';
end;
$$;

revoke all on function public.garder_sauvegarde(uuid, text, jsonb, integer, timestamptz)
  from public, anon, authenticated;
revoke all on function public.garder_ferme_de_la_veille() from public, anon, authenticated;
revoke all on function public.garder_partie_metal_effacee() from public, anon, authenticated;
revoke all on function public.revenir_ferme(uuid, jsonb, integer) from public, anon, authenticated;
revoke all on function public.rendre_partie_metal(uuid, bigint, integer)
  from public, anon, authenticated;
grant execute on function public.revenir_ferme(uuid, jsonb, integer) to service_role;
grant execute on function public.rendre_partie_metal(uuid, bigint, integer) to service_role;
