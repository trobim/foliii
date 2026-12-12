-- J4 « Ma ferme partout » : comptes, ferme sur le serveur, avis, invitations.
-- Règles : RLS activée sur chaque nouvelle table, AUCUNE politique (tout interdit pour les clés
-- publiques) ; seule l'API (clé secrète, rôle service_role) lit et écrit.
-- Les fonctions sont `security definer`, `search_path` vide, réservées à service_role.
-- Compatible avec la version en ligne : on ne fait qu'ajouter (colonnes, tables, fonctions).

-- ---------------------------------------------------------------------------
-- joueurs : clé d'unicité du pseudo (minuscules sans accents) et drapeau admin.
-- ---------------------------------------------------------------------------
alter table public.joueurs
  add column if not exists pseudo_cle text,
  add column if not exists admin boolean not null default false;

-- Lignes déjà là (aucune en principe) : clé = pseudo en minuscules.
update public.joueurs set pseudo_cle = lower(pseudo) where pseudo_cle is null;

alter table public.joueurs alter column pseudo_cle set not null;
alter table public.joueurs
  add constraint joueurs_pseudo_cle_key unique (pseudo_cle);

-- ---------------------------------------------------------------------------
-- invitations : seule l'empreinte SHA-256 du code est gardée, jamais le code.
-- ---------------------------------------------------------------------------
create table public.invitations (
  id bigint generated always as identity primary key,
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  -- 4 premiers caractères du code, pour que l'admin les reconnaisse.
  apercu text not null default '' check (char_length(apercu) <= 4),
  cree_par uuid references public.joueurs (id) on delete set null,
  admin boolean not null default false,
  -- Réservée juste avant la création du compte Auth (rendue si elle échoue).
  reserve_le timestamptz,
  -- Posés quand le compte est créé. utilise_le reste posé même si le joueur est supprimé :
  -- un code utilisé ne redevient jamais libre.
  utilise_par uuid references public.joueurs (id) on delete set null,
  utilise_le timestamptz,
  -- null : n'expire jamais (code fondateur).
  expire_le timestamptz,
  cree_le timestamptz not null default now()
);
alter table public.invitations enable row level security;
revoke all on table public.invitations from anon, authenticated;

-- Code fondateur (admin, sans expiration) : seule son empreinte est dans le repo.
insert into public.invitations (code_hash, apercu, admin, expire_le)
values ('dc95f1f1eb6bbbcec03fec1956226ff9d153c1fb710b598caab3cb32eaad8ec0', '', true, null)
on conflict (code_hash) do nothing;

-- ---------------------------------------------------------------------------
-- fermes : instantané JSON de la ferme d'un joueur, avec numéro de révision.
-- ---------------------------------------------------------------------------
create table public.fermes (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  donnees jsonb not null,
  version integer not null,
  revision bigint not null default 1 check (revision >= 1),
  maj_le timestamptz not null default now()
);
alter table public.fermes enable row level security;
revoke all on table public.fermes from anon, authenticated;

-- ---------------------------------------------------------------------------
-- avis : retours des joueurs, lus seulement par un admin (via l'API).
-- ---------------------------------------------------------------------------
create table public.avis (
  id bigint generated always as identity primary key,
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  humeur text not null check (humeur in ('adore', 'bof', 'bug')),
  texte text not null default '' check (char_length(texte) <= 300),
  ecran text check (char_length(ecran) <= 40),
  version text check (char_length(version) <= 40),
  lu boolean not null default false,
  cree_le timestamptz not null default now()
);
alter table public.avis enable row level security;
revoke all on table public.avis from anon, authenticated;
create index avis_joueur_cree_le on public.avis (joueur_id, cree_le);
create index avis_cree_le on public.avis (cree_le desc);

-- ---------------------------------------------------------------------------
-- tentatives_connexion : connexions ratées, pour limiter les essais par pseudo.
-- ---------------------------------------------------------------------------
create table public.tentatives_connexion (
  id bigint generated always as identity primary key,
  pseudo_cle text not null,
  cree_le timestamptz not null default now()
);
alter table public.tentatives_connexion enable row level security;
revoke all on table public.tentatives_connexion from anon, authenticated;
create index tentatives_connexion_cle_cree_le
  on public.tentatives_connexion (pseudo_cle, cree_le);

-- ---------------------------------------------------------------------------
-- Fonctions (atomiques, réservées à service_role).
-- ---------------------------------------------------------------------------

-- Réserve une invitation libre et non expirée, d'un seul coup (pas de double usage).
-- Une réservation restée orpheline plus de 10 minutes (compte jamais créé) est reprise.
-- Rend l'id et le drapeau admin, ou aucune ligne si le code ne marche pas.
create or replace function public.utiliser_invitation(p_code_hash text)
returns table (id bigint, admin boolean)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  update public.invitations i
     set reserve_le = now()
   where i.code_hash = p_code_hash
     and i.utilise_le is null
     and (i.reserve_le is null or i.reserve_le < now() - interval '10 minutes')
     and (i.expire_le is null or i.expire_le > now())
  returning i.id, i.admin;
end;
$$;

-- Rend une invitation réservée si la création du compte a échoué.
create or replace function public.liberer_invitation(p_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.invitations
     set reserve_le = null
   where id = p_id and utilise_le is null;
$$;

-- Crée le joueur et sa ferme (révision 1) et rattache l'invitation, en une transaction.
-- Le drapeau admin vient de l'invitation, jamais de l'appelant.
-- Pseudo déjà pris : erreur 23505 (unique_violation), rien n'est écrit.
create or replace function public.creer_joueur(
  p_id uuid,
  p_pseudo text,
  p_pseudo_cle text,
  p_invitation bigint,
  p_donnees jsonb,
  p_version integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin boolean;
begin
  select i.admin into v_admin
    from public.invitations i
   where i.id = p_invitation and i.utilise_le is null and i.reserve_le is not null
   for update;
  if not found then
    raise exception 'invitation non réservée' using errcode = 'P0001';
  end if;

  insert into public.joueurs (id, pseudo, pseudo_cle, admin)
  values (p_id, p_pseudo, p_pseudo_cle, v_admin);

  insert into public.fermes (joueur_id, donnees, version, revision)
  values (p_id, p_donnees, p_version, 1);

  update public.invitations
     set utilise_par = p_id, utilise_le = now()
   where id = p_invitation;

  return v_admin;
end;
$$;

-- Enregistre la ferme si la révision du serveur est celle attendue (sinon null : conflit).
-- Sans ferme sur le serveur, la ferme est créée (révision 1) quelle que soit l'attente.
create or replace function public.enregistrer_ferme(
  p_joueur uuid,
  p_donnees jsonb,
  p_version integer,
  p_revision_attendue bigint
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_revision bigint;
begin
  update public.fermes f
     set donnees = p_donnees,
         version = p_version,
         revision = f.revision + 1,
         maj_le = now()
   where f.joueur_id = p_joueur and f.revision = p_revision_attendue
  returning f.revision into v_revision;
  if found then
    return v_revision;
  end if;

  insert into public.fermes (joueur_id, donnees, version, revision)
  values (p_joueur, p_donnees, p_version, 1)
  on conflict (joueur_id) do nothing
  returning revision into v_revision;
  -- null si une ferme existait déjà avec une autre révision : conflit.
  return v_revision;
end;
$$;

-- Ajoute un avis si le joueur en a envoyé moins de p_max sur les dernières 24 heures.
-- Verrou par joueur : deux envois simultanés ne dépassent pas la limite.
create or replace function public.ajouter_avis(
  p_joueur uuid,
  p_humeur text,
  p_texte text,
  p_ecran text,
  p_version text,
  p_max integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('avis:' || p_joueur::text, 0));
  if (select count(*) from public.avis a
       where a.joueur_id = p_joueur and a.cree_le > now() - interval '24 hours') >= p_max then
    return false;
  end if;
  insert into public.avis (joueur_id, humeur, texte, ecran, version)
  values (p_joueur, p_humeur, p_texte, p_ecran, p_version);
  return true;
end;
$$;

-- Note une connexion ratée et oublie celles de plus d'un jour pour ce pseudo.
-- Rend le nombre d'échecs depuis p_depuis (celui-ci compris).
create or replace function public.noter_echec_connexion(p_pseudo_cle text, p_depuis timestamptz)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre integer;
begin
  delete from public.tentatives_connexion t
   where t.pseudo_cle = p_pseudo_cle and t.cree_le < now() - interval '1 day';
  insert into public.tentatives_connexion (pseudo_cle) values (p_pseudo_cle);
  select count(*) into v_nombre from public.tentatives_connexion t
   where t.pseudo_cle = p_pseudo_cle and t.cree_le >= p_depuis;
  return v_nombre;
end;
$$;

revoke all on function public.utiliser_invitation(text) from public, anon, authenticated;
revoke all on function public.liberer_invitation(bigint) from public, anon, authenticated;
revoke all on function public.creer_joueur(uuid, text, text, bigint, jsonb, integer)
  from public, anon, authenticated;
revoke all on function public.enregistrer_ferme(uuid, jsonb, integer, bigint)
  from public, anon, authenticated;
revoke all on function public.ajouter_avis(uuid, text, text, text, text, integer)
  from public, anon, authenticated;
revoke all on function public.noter_echec_connexion(text, timestamptz)
  from public, anon, authenticated;

grant execute on function public.utiliser_invitation(text) to service_role;
grant execute on function public.liberer_invitation(bigint) to service_role;
grant execute on function public.creer_joueur(uuid, text, text, bigint, jsonb, integer)
  to service_role;
grant execute on function public.enregistrer_ferme(uuid, jsonb, integer, bigint) to service_role;
grant execute on function public.ajouter_avis(uuid, text, text, text, text, integer)
  to service_role;
grant execute on function public.noter_echec_connexion(text, timestamptz) to service_role;
