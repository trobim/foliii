-- Les amis sur la page des jeux (choix de Fabio, 27 décembre 2026) : des groupes (famille, judo) où
-- tout le monde est ami, un numéro de dix minutes pour s'ajouter, et « Tu les connais ? ».
-- Compatible avec la version en ligne : des tables, une colonne et des fonctions en plus, et
-- utiliser_invitation qui recopie le groupe sur chaque place.
-- Règles habituelles : RLS sans politique, rien pour les clés publiques, seule l'API lit et écrit.

create table public.groupes (
  id bigint generated always as identity primary key,
  -- Les joueurs du groupe le voient.
  nom text not null check (char_length(nom) between 1 and 24),
  cree_par uuid references public.joueurs (id) on delete set null,
  cree_le timestamptz not null default now()
);
alter table public.groupes enable row level security;
revoke all on table public.groupes from anon, authenticated;

create table public.groupes_membres (
  groupe_id bigint not null references public.groupes (id) on delete cascade,
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  cree_le timestamptz not null default now(),
  primary key (groupe_id, joueur_id)
);
alter table public.groupes_membres enable row level security;
revoke all on table public.groupes_membres from anon, authenticated;
create index groupes_membres_joueur on public.groupes_membres (joueur_id);

-- Qui arrive avec cette invitation entre dans ce groupe.
alter table public.invitations
  add column groupe bigint references public.groupes (id) on delete set null;
create index invitations_groupe on public.invitations (groupe) where groupe is not null;

-- Le numéro qu'un joueur dit à son ami. Un seul par joueur, remplacé quand il a expiré.
create table public.numeros_amis (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  numero text not null unique check (numero ~ '^[0-9]{5}$'),
  expire_le timestamptz not null
);
alter table public.numeros_amis enable row level security;
revoke all on table public.numeros_amis from anon, authenticated;

-- Comme avant (20261227200000), et chaque place garde le groupe de son invitation.
create or replace function public.utiliser_invitation(p_code_hash text)
returns table (id bigint, admin boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invitations;
begin
  select i.* into v
    from public.invitations i
   where i.code_hash = p_code_hash
     and i.utilise_le is null
     and (i.reserve_le is null or i.reserve_le < now() - interval '10 minutes')
     and (i.expire_le is null or i.expire_le > now())
   for update;
  if not found then
    return;
  end if;

  if v.places = 1 then
    update public.invitations i set reserve_le = now() where i.id = v.id;
    return query select v.id, v.admin;
    return;
  end if;

  -- Les places réservées puis abandonnées redeviennent libres.
  delete from public.invitations i
   where i.parente = v.id and i.utilise_le is null
     and i.reserve_le < now() - interval '10 minutes';
  if (select count(*) from public.invitations i where i.parente = v.id) >= v.places then
    return;
  end if;
  return query
  insert into public.invitations as i
    (code_hash, apercu, nom, cree_par, admin, reserve_le, expire_le, pieces, amis, parente, groupe)
  values (
    -- L'empreinte d'un tirage que personne ne voit : cette ligne ne s'ouvre avec aucun code.
    encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
    v.apercu, v.nom, v.cree_par, false, now(), v.expire_le, v.pieces, v.amis, v.id, v.groupe
  )
  returning i.id, i.admin;
end;
$$;

-- p_joueur entre dans le groupe et devient l'ami de chacun. Un membre qui a déjà p_max_amis amis est
-- laissé de côté. Rend 'ok', 'inconnu' (groupe ou joueur) ou 'plein'.
create function public.rejoindre_groupe(
  p_groupe bigint,
  p_joueur uuid,
  p_max_membres integer,
  p_max_amis integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membre uuid;
begin
  -- Un par un : deux arrivées en même temps se voient l'une l'autre.
  perform 1 from public.groupes g where g.id = p_groupe for update;
  if not found or not exists (select 1 from public.joueurs j where j.id = p_joueur) then
    return 'inconnu';
  end if;
  if exists (
    select 1 from public.groupes_membres m
     where m.groupe_id = p_groupe and m.joueur_id = p_joueur
  ) then
    return 'ok';
  end if;
  if (select count(*) from public.groupes_membres m where m.groupe_id = p_groupe) >= p_max_membres then
    return 'plein';
  end if;
  insert into public.groupes_membres (groupe_id, joueur_id) values (p_groupe, p_joueur);
  -- Tous les verrous d'abord, dans l'ordre de verrouiller_paire : pas d'interblocage.
  for v_membre in
    select m.joueur_id from public.groupes_membres m where m.groupe_id = p_groupe order by m.joueur_id
  loop
    perform pg_advisory_xact_lock(hashtextextended('amis:' || v_membre::text, 0));
  end loop;
  for v_membre in
    select m.joueur_id from public.groupes_membres m
     where m.groupe_id = p_groupe and m.joueur_id <> p_joueur
     order by m.cree_le, m.joueur_id
  loop
    perform public.lier_amis(p_joueur, v_membre, p_max_amis);
  end loop;
  return 'ok';
end;
$$;

-- Crée un groupe (p_id null) ou change son nom, fait entrer p_ajouter et sortir p_retirer. Sortir
-- d'un groupe garde les amis. Rend son id, ou null s'il n'existe plus.
create function public.regler_groupe(
  p_id bigint,
  p_nom text,
  p_auteur uuid,
  p_ajouter uuid[],
  p_retirer uuid[],
  p_max_membres integer,
  p_max_amis integer
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_joueur uuid;
begin
  if p_id is null then
    insert into public.groupes (nom, cree_par) values (p_nom, p_auteur) returning id into v_id;
  else
    update public.groupes g set nom = p_nom where g.id = p_id returning g.id into v_id;
    if v_id is null then
      return null;
    end if;
    -- Le message de ses invitations porte son nom.
    update public.invitations i set nom = p_nom where i.groupe = v_id and i.utilise_le is null;
    delete from public.groupes_membres m
     where m.groupe_id = v_id and m.joueur_id = any (p_retirer);
  end if;
  -- Tous les verrous du groupe et des nouveaux d'abord, dans l'ordre.
  for v_joueur in
    select x.id from (
      select m.joueur_id as id from public.groupes_membres m where m.groupe_id = v_id
      union select unnest(p_ajouter)
    ) x order by x.id
  loop
    perform pg_advisory_xact_lock(hashtextextended('amis:' || v_joueur::text, 0));
  end loop;
  foreach v_joueur in array p_ajouter loop
    perform public.rejoindre_groupe(v_id, v_joueur, p_max_membres, p_max_amis);
  end loop;
  return v_id;
end;
$$;

-- Efface un groupe et ses liens encore ouverts. Ceux qui sont arrivés gardent leur ligne, et tout le
-- monde garde ses amis. false : il n'existe pas.
create function public.effacer_groupe(p_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation bigint;
begin
  for v_invitation in
    select i.id from public.invitations i
     where i.groupe = p_id and i.parente is null and i.utilise_le is null
  loop
    perform public.effacer_invitation(v_invitation);
  end loop;
  delete from public.groupes g where g.id = p_id;
  return found;
end;
$$;

-- Le numéro de p_joueur : le même tant qu'il n'a pas expiré, et de nouveau bon pour p_minutes.
create function public.creer_numero_ami(p_joueur uuid, p_minutes integer)
returns table (numero text, expire_le timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.numeros_amis n where n.expire_le <= now();
  for v_essai in 1..50 loop
    return query
    update public.numeros_amis n
       set expire_le = now() + make_interval(mins => p_minutes)
     where n.joueur_id = p_joueur
    returning n.numero, n.expire_le;
    if found then
      return;
    end if;
    -- Un tirage que personne ne peut prévoir. Déjà pris : on recommence.
    insert into public.numeros_amis (joueur_id, numero, expire_le)
    values (
      p_joueur,
      lpad(
        (('x' || substr(md5(gen_random_uuid()::text), 1, 8))::bit(32)::bigint % 100000)::text, 5, '0'
      ),
      now() + make_interval(mins => p_minutes)
    )
    on conflict do nothing;
  end loop;
  raise exception 'aucun numéro libre';
end;
$$;

-- p_moi tape le numéro que son ami lui dit : amis tout de suite (l'ami l'a donné, il est d'accord).
-- Chaque essai compte dans les recherches du jour. Rend (statut, ami) : 'amis', 'dejaAmis',
-- 'joueurInconnu', 'soiMeme', 'tropDAmis' ou 'tropDeDemandes'.
create function public.ajouter_par_numero(
  p_moi uuid,
  p_numero text,
  p_jour date,
  p_max_amis integer,
  p_max_recherches integer
)
returns table (statut text, ami uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ami uuid;
begin
  if not public.compter_envoi(p_moi, 'recherche', p_jour, p_max_recherches) then
    return query select 'tropDeDemandes'::text, null::uuid;
    return;
  end if;
  select n.joueur_id into v_ami
    from public.numeros_amis n
   where n.numero = p_numero and n.expire_le > now();
  if v_ami is null then
    return query select 'joueurInconnu'::text, null::uuid;
  elsif v_ami = p_moi then
    return query select 'soiMeme'::text, null::uuid;
  elsif exists (
    select 1 from public.amities a
     where a.joueur_a = least(p_moi, v_ami) and a.joueur_b = greatest(p_moi, v_ami)
       and a.etat = 'amis'
  ) then
    return query select 'dejaAmis'::text, v_ami;
  else
    return query select public.lier_amis(p_moi, v_ami, p_max_amis), v_ami;
  end if;
end;
$$;

-- « Tu les connais ? » : les amis de mes amis, ceux qui en partagent le plus d'abord, avec le pseudo
-- de deux amis communs. Un admin est l'ami de presque tout le monde : il ne relie personne, sinon
-- chaque enfant verrait tous les autres. Ni lui, ni un compte en pause, ni une demande en attente.
create function public.suggerer_amis(p_joueur uuid, p_max integer)
returns table (id uuid, par text[])
language sql
stable
security definer
set search_path = ''
as $$
  with liens as (
    select case when a.joueur_a = p_joueur then a.joueur_b else a.joueur_a end as autre, a.etat
      from public.amities a
     where a.joueur_a = p_joueur or a.joueur_b = p_joueur
  ), relais as (
    select j.id, j.pseudo
      from liens l join public.joueurs j on j.id = l.autre
     where l.etat = 'amis' and not j.admin
  ), chemins as (
    select a.joueur_b as autre, r.pseudo
      from relais r join public.amities a on a.joueur_a = r.id and a.etat = 'amis'
    union all
    select a.joueur_a, r.pseudo
      from relais r join public.amities a on a.joueur_b = r.id and a.etat = 'amis'
  )
  select c.autre, (array_agg(c.pseudo order by c.pseudo))[1:2]
    from chemins c join public.joueurs j on j.id = c.autre
   where c.autre <> p_joueur
     and not j.admin
     and not j.pause
     and not exists (select 1 from liens l where l.autre = c.autre)
   group by c.autre
   order by count(*) desc, c.autre
   limit p_max;
$$;

revoke all on function public.rejoindre_groupe(bigint, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.regler_groupe(bigint, text, uuid, uuid[], uuid[], integer, integer) from public, anon, authenticated;
revoke all on function public.effacer_groupe(bigint) from public, anon, authenticated;
revoke all on function public.creer_numero_ami(uuid, integer) from public, anon, authenticated;
revoke all on function public.ajouter_par_numero(uuid, text, date, integer, integer) from public, anon, authenticated;
revoke all on function public.suggerer_amis(uuid, integer) from public, anon, authenticated;
grant execute on function public.rejoindre_groupe(bigint, uuid, integer, integer) to service_role;
grant execute on function public.regler_groupe(bigint, text, uuid, uuid[], uuid[], integer, integer) to service_role;
grant execute on function public.effacer_groupe(bigint) to service_role;
grant execute on function public.creer_numero_ami(uuid, integer) to service_role;
grant execute on function public.ajouter_par_numero(uuid, text, date, integer, integer) to service_role;
grant execute on function public.suggerer_amis(uuid, integer) to service_role;
