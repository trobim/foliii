-- Invitations à plusieurs, cadeau de bienvenue et amis dès le départ (demande de Fabio,
-- 27 décembre 2026). Compatible avec la version en ligne : des colonnes en plus, et trois fonctions
-- remplacées qui font la même chose qu'avant pour une invitation d'une seule personne.

alter table public.invitations
  -- Combien de comptes elle peut créer. Au complet, son code reste ici mais n'ouvre plus rien et
  -- l'API ne le montre plus, comme pour une invitation expirée.
  add column places smallint not null default 1 check (places between 1 and 10),
  -- Cadeau de bienvenue, en pièces (null : aucun).
  add column pieces integer check (pieces between 1 and 1000),
  -- Amis dès le départ. Un compte effacé depuis est simplement ignoré.
  add column amis uuid[] not null default '{}' check (cardinality(amis) <= 10),
  -- Une place prise dans une invitation à plusieurs : une ligne à elle, réservée puis utilisée comme
  -- une invitation d'une personne. Effacer le groupe garde ceux qui sont arrivés.
  add column parente bigint references public.invitations (id) on delete set null,
  add constraint invitations_groupe_jamais_admin check (places = 1 or not admin);
create index invitations_parente on public.invitations (parente) where parente is not null;

-- Réserve une invitation libre et non expirée, d'un seul coup (pas de double usage).
-- À plusieurs : réserve une place, sous le verrou du groupe, et rend l'id de cette place.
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
    (code_hash, apercu, nom, cree_par, admin, reserve_le, expire_le, pieces, amis, parente)
  values (
    -- L'empreinte d'un tirage que personne ne voit : cette ligne ne s'ouvre avec aucun code.
    encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
    v.apercu, v.nom, v.cree_par, false, now(), v.expire_le, v.pieces, v.amis, v.id
  )
  returning i.id, i.admin;
end;
$$;

-- Rend une invitation réservée si la création du compte a échoué ; une place de groupe disparaît.
create or replace function public.liberer_invitation(p_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.invitations where id = p_id and parente is not null and utilise_le is null;
  update public.invitations
     set reserve_le = null
   where id = p_id and utilise_le is null;
$$;

-- Efface une invitation dont personne ne s'est servi, jamais le code fondateur (il ne se recrée
-- pas), ou ce qui reste d'un groupe : ceux qui sont arrivés gardent leur ligne. false : fondateur,
-- utilisée, inconnue, ou un compte est en train de se créer avec elle (réservée depuis moins de
-- 10 minutes, comme utiliser_invitation).
create or replace function public.effacer_invitation(p_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Le même verrou que pour réserver : aucune place ne se prend pendant qu'on efface.
  perform 1 from public.invitations i
   where i.id = p_id
     and not i.admin
     and i.utilise_le is null
     and (i.reserve_le is null or i.reserve_le < now() - interval '10 minutes')
     for update;
  if not found or exists (
    select 1 from public.invitations i
     where i.parente = p_id and i.utilise_le is null
       and i.reserve_le >= now() - interval '10 minutes'
  ) then
    return false;
  end if;
  delete from public.invitations i where i.parente = p_id and i.utilise_le is null;
  delete from public.invitations i where i.id = p_id;
  return true;
end;
$$;
