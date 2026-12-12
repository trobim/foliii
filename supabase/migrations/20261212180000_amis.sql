-- J5 « Les copains » : amitiés, cadeaux, émojis entre amis, classement entre amis.
-- Règles : RLS activée sur chaque nouvelle table, AUCUNE politique (tout interdit pour les clés
-- publiques), aucun droit pour anon/authenticated ; seule l'API (clé secrète, service_role)
-- lit et écrit. Fonctions `security definer`, `search_path` vide, réservées à service_role.
-- Compatible avec la version en ligne (J4) : on ne fait qu'ajouter (tables, fonctions).
-- Les « jours » (limites du jour) sont calculés par l'API à l'heure de Zurich (AMIS.fuseau) et
-- passés en paramètre : aucun fuseau ni chiffre de jeu n'est écrit ici.

-- ---------------------------------------------------------------------------
-- amities : une ligne par paire de joueurs (joueur_a < joueur_b), demande puis amis.
-- ---------------------------------------------------------------------------
create table public.amities (
  joueur_a uuid not null references public.joueurs (id) on delete cascade,
  joueur_b uuid not null references public.joueurs (id) on delete cascade,
  demandeur uuid not null,
  etat text not null check (etat in ('demande', 'amis')),
  cree_le timestamptz not null default now(),
  primary key (joueur_a, joueur_b),
  check (joueur_a < joueur_b),
  check (demandeur = joueur_a or demandeur = joueur_b)
);
alter table public.amities enable row level security;
revoke all on table public.amities from anon, authenticated;
-- La clé primaire sert les recherches par joueur_a ; celle-ci, par joueur_b.
create index amities_joueur_b on public.amities (joueur_b);

-- ---------------------------------------------------------------------------
-- cadeaux : un bébé ou un champignon qui attend dans la boîte aux lettres de `pour`.
-- `jour` : jour de Zurich de l'envoi (limite AMIS.cadeauxParJour par donneur).
-- ---------------------------------------------------------------------------
create table public.cadeaux (
  id bigint generated always as identity primary key,
  -- null si le donneur a été supprimé : le cadeau reste à ouvrir.
  de uuid references public.joueurs (id) on delete set null,
  pour uuid not null references public.joueurs (id) on delete cascade,
  contenu jsonb not null
    check (jsonb_typeof(contenu) = 'object' and octet_length(contenu::text) <= 2048),
  jour date not null,
  ouvert_le timestamptz,
  cree_le timestamptz not null default now()
);
alter table public.cadeaux enable row level security;
revoke all on table public.cadeaux from anon, authenticated;
create index cadeaux_de_jour on public.cadeaux (de, jour);
create index cadeaux_pour_a_ouvrir on public.cadeaux (pour, cree_le) where ouvert_le is null;
create index cadeaux_ouvert_le on public.cadeaux (ouvert_le) where ouvert_le is not null;

-- ---------------------------------------------------------------------------
-- emojis_amis : les 6 émojis dessinés (EMOJIS_AMIS), aucun texte libre.
-- ---------------------------------------------------------------------------
create table public.emojis_amis (
  id bigint generated always as identity primary key,
  de uuid not null references public.joueurs (id) on delete cascade,
  pour uuid not null references public.joueurs (id) on delete cascade,
  emoji text not null
    check (emoji in ('coeur', 'bravo', 'rire', 'waouh', 'cochon', 'champignon')),
  lu boolean not null default false,
  cree_le timestamptz not null default now()
);
alter table public.emojis_amis enable row level security;
revoke all on table public.emojis_amis from anon, authenticated;
create index emojis_amis_pour_non_lus on public.emojis_amis (pour, cree_le) where not lu;
create index emojis_amis_cree_le on public.emojis_amis (cree_le);

-- ---------------------------------------------------------------------------
-- limites_jour : compteurs du jour par joueur : demandes d'ami, émojis, et recherches de
-- pseudo (chaque demande par pseudo, connu ou non : on ne devine pas les pseudos en rafale).
-- Un compteur plutôt qu'un comptage de lignes : une demande refusée (ligne effacée) compte
-- quand même. Lignes de plus de 7 jours effacées au passage.
-- ---------------------------------------------------------------------------
create table public.limites_jour (
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  quoi text not null check (quoi in ('demande', 'emoji', 'recherche')),
  jour date not null,
  nombre integer not null check (nombre >= 0),
  primary key (joueur_id, quoi, jour)
);
alter table public.limites_jour enable row level security;
revoke all on table public.limites_jour from anon, authenticated;

-- ---------------------------------------------------------------------------
-- classement : XP et pages du carnet « retenues » (plafonnées, retenirProgression de
-- game-core), décimales pour cumuler les petites avances ; l'API arrondit à l'affichage.
-- ---------------------------------------------------------------------------
create table public.classement (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  xp double precision not null default 0 check (xp >= 0),
  carnet double precision not null default 0 check (carnet >= 0),
  niveau integer not null default 1 check (niveau >= 1),
  maj_le timestamptz not null default now()
);
alter table public.classement enable row level security;
revoke all on table public.classement from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Aides internes (pas de droit d'exécution pour personne d'autre que le propriétaire).
-- ---------------------------------------------------------------------------

-- Nombre d'amis (demandes exclues) d'un joueur.
create or replace function public.nombre_amis(p_joueur uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.amities a
   where (a.joueur_a = p_joueur or a.joueur_b = p_joueur) and a.etat = 'amis';
$$;

-- Compte un envoi du jour s'il reste de la place (atomique : verrou de la ligne du compteur).
-- Rend false si p_max est déjà atteint. Fait le ménage des compteurs de plus de 7 jours.
create or replace function public.compter_envoi(
  p_joueur uuid,
  p_quoi text,
  p_jour date,
  p_max integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre integer;
begin
  if p_max < 1 then
    return false;
  end if;
  delete from public.limites_jour l
   where l.joueur_id = p_joueur and l.jour < p_jour - 7;
  insert into public.limites_jour as l (joueur_id, quoi, jour, nombre)
  values (p_joueur, p_quoi, p_jour, 1)
  on conflict (joueur_id, quoi, jour) do update
     set nombre = l.nombre + 1
   where l.nombre < p_max
  returning l.nombre into v_nombre;
  return v_nombre is not null;
end;
$$;

-- Verrous des deux joueurs d'une paire, toujours dans le même ordre (pas d'interblocage) :
-- les nombres d'amis ne changent pas pendant la transaction.
create or replace function public.verrouiller_paire(p_a uuid, p_b uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('amis:' || least(p_a, p_b)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('amis:' || greatest(p_a, p_b)::text, 0));
end;
$$;

-- ---------------------------------------------------------------------------
-- Fonctions appelées par l'API (atomiques, réservées à service_role).
-- ---------------------------------------------------------------------------

-- Demande d'ami de p_de au joueur de pseudo_cle p_pseudo_cle. Toute recherche est d'abord
-- comptée (limite p_max_recherches, pseudo connu ou non) : au-delà, 'tropDeDemandes'. Rend :
--   'joueurInconnu' aucun joueur n'a ce pseudo ;
--   'demande'      demande enregistrée (comptée dans la limite p_max_demandes du jour) ;
--   'amis'         l'autre avait déjà demandé p_de : ils deviennent amis (non compté) ;
--   'dejaDemande'  demande déjà envoyée (rien ne change, non compté) ;
--   'dejaAmis', 'soiMeme', 'tropDAmis', 'tropDeDemandes'.
create or replace function public.demander_ami(
  p_de uuid,
  p_pseudo_cle text,
  p_jour date,
  p_max_amis integer,
  p_max_demandes integer,
  p_max_recherches integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pour uuid;
  v_a uuid;
  v_b uuid;
  v_etat text;
  v_demandeur uuid;
begin
  -- Chaque recherche compte, pseudo connu ou non, avant même de chercher.
  if not public.compter_envoi(p_de, 'recherche', p_jour, p_max_recherches) then
    return 'tropDeDemandes';
  end if;
  select j.id into v_pour from public.joueurs j where j.pseudo_cle = p_pseudo_cle;
  if v_pour is null then
    return 'joueurInconnu';
  end if;
  v_a := least(p_de, v_pour);
  v_b := greatest(p_de, v_pour);
  if p_de = v_pour then
    return 'soiMeme';
  end if;
  perform public.verrouiller_paire(p_de, v_pour);

  select a.etat, a.demandeur into v_etat, v_demandeur
    from public.amities a
   where a.joueur_a = v_a and a.joueur_b = v_b;
  if found then
    if v_etat = 'amis' then
      return 'dejaAmis';
    end if;
    if v_demandeur = p_de then
      return 'dejaDemande';
    end if;
    -- Demande croisée : l'autre m'avait déjà demandé.
    if public.nombre_amis(p_de) >= p_max_amis or public.nombre_amis(v_pour) >= p_max_amis then
      return 'tropDAmis';
    end if;
    update public.amities a
       set etat = 'amis'
     where a.joueur_a = v_a and a.joueur_b = v_b;
    return 'amis';
  end if;

  if public.nombre_amis(p_de) >= p_max_amis then
    return 'tropDAmis';
  end if;
  -- Compté en dernier : un refus ci-dessus ne consomme pas d'envoi.
  if not public.compter_envoi(p_de, 'demande', p_jour, p_max_demandes) then
    return 'tropDeDemandes';
  end if;
  insert into public.amities (joueur_a, joueur_b, demandeur, etat)
  values (v_a, v_b, p_de, 'demande');
  return 'demande';
end;
$$;

-- p_moi accepte la demande de p_de. Rend 'amis', 'pasDeDemande' ou 'tropDAmis'.
create or replace function public.accepter_ami(
  p_moi uuid,
  p_de uuid,
  p_max_amis integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a uuid := least(p_moi, p_de);
  v_b uuid := greatest(p_moi, p_de);
begin
  if p_moi = p_de then
    return 'pasDeDemande';
  end if;
  perform public.verrouiller_paire(p_moi, p_de);
  perform 1 from public.amities a
   where a.joueur_a = v_a and a.joueur_b = v_b and a.etat = 'demande' and a.demandeur = p_de;
  if not found then
    return 'pasDeDemande';
  end if;
  if public.nombre_amis(p_moi) >= p_max_amis or public.nombre_amis(p_de) >= p_max_amis then
    return 'tropDAmis';
  end if;
  update public.amities a
     set etat = 'amis'
   where a.joueur_a = v_a and a.joueur_b = v_b;
  return 'amis';
end;
$$;

-- Émoji de p_de à son ami p_pour. Rend 'ok', 'pasAmis' ou 'tropDEmojis'.
create or replace function public.envoyer_emoji(
  p_de uuid,
  p_pour uuid,
  p_emoji text,
  p_jour date,
  p_max integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.amities a
   where a.joueur_a = least(p_de, p_pour) and a.joueur_b = greatest(p_de, p_pour)
     and a.etat = 'amis';
  if not found then
    return 'pasAmis';
  end if;
  if not public.compter_envoi(p_de, 'emoji', p_jour, p_max) then
    return 'tropDEmojis';
  end if;
  insert into public.emojis_amis (de, pour, emoji) values (p_de, p_pour, p_emoji);
  return 'ok';
end;
$$;

-- Marque lus les émojis de p_joueur dont l'id est donné (ceux des autres ne bougent pas).
-- Ménage (au plus 500 lignes par appel) : émojis lus de plus de 30 jours, et émojis jamais
-- lus de plus de 90 jours.
create or replace function public.marquer_emojis_lus(p_joueur uuid, p_ids bigint[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.emojis_amis e
     set lu = true
   where e.pour = p_joueur and e.id = any (p_ids) and not e.lu;
  delete from public.emojis_amis e
   where e.id in (
     select v.id from public.emojis_amis v
      where v.cree_le < now() - interval '90 days'
         or (v.lu and v.cree_le < now() - interval '30 days')
      limit 500
   );
end;
$$;

-- Offre un cadeau, d'un seul coup : la ferme du donneur (déjà recalculée par l'API avec
-- offrirCadeau de game-core) est enregistrée ET le cadeau créé, ou rien du tout.
-- Vérifie, la ferme du donneur verrouillée : amitié, cadeaux du jour (< p_max), révision.
-- Rend (statut, revision) : 'ok' + nouvelle révision, ou 'pasAmis' | 'cadeauDejaFait' |
-- 'conflit' (révision du serveur différente, ou pas de ferme) avec revision null.
create or replace function public.offrir_cadeau(
  p_donneur uuid,
  p_pour uuid,
  p_donnees jsonb,
  p_version integer,
  p_revision_attendue bigint,
  p_contenu jsonb,
  p_jour date,
  p_max integer
)
returns table (statut text, revision bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_revision bigint;
begin
  -- Verrou de la ferme du donneur : deux cadeaux en même temps passent l'un après l'autre.
  select f.revision into v_revision
    from public.fermes f
   where f.joueur_id = p_donneur
   for update;
  if not found then
    return query select 'conflit'::text, null::bigint;
    return;
  end if;

  perform 1 from public.amities a
   where a.joueur_a = least(p_donneur, p_pour) and a.joueur_b = greatest(p_donneur, p_pour)
     and a.etat = 'amis';
  if not found then
    return query select 'pasAmis'::text, null::bigint;
    return;
  end if;

  if (select count(*) from public.cadeaux c
       where c.de = p_donneur and c.jour = p_jour) >= p_max then
    return query select 'cadeauDejaFait'::text, null::bigint;
    return;
  end if;

  if v_revision <> p_revision_attendue then
    return query select 'conflit'::text, null::bigint;
    return;
  end if;

  update public.fermes f
     set donnees = p_donnees,
         version = p_version,
         revision = f.revision + 1,
         maj_le = now()
   where f.joueur_id = p_donneur
  returning f.revision into v_revision;

  insert into public.cadeaux (de, pour, contenu, jour)
  values (p_donneur, p_pour, p_contenu, p_jour);

  return query select 'ok'::text, v_revision;
end;
$$;

-- Ouvre un cadeau, d'un seul coup : la ferme de p_joueur (déjà recalculée par l'API avec
-- recevoirCadeau de game-core) est enregistrée ET le cadeau marqué ouvert, ou rien du tout.
-- Rend (statut, revision) : 'ok' + nouvelle révision, ou 'introuvable' (pas à lui, déjà
-- ouvert, n'existe pas) | 'conflit' (révision du serveur différente) avec revision null.
-- Ménage : cadeaux ouverts depuis plus de 30 jours (au plus 500 par appel).
create or replace function public.ouvrir_cadeau(
  p_joueur uuid,
  p_cadeau bigint,
  p_donnees jsonb,
  p_version integer,
  p_revision_attendue bigint
)
returns table (statut text, revision bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_revision bigint;
begin
  perform 1 from public.cadeaux c
   where c.id = p_cadeau and c.pour = p_joueur and c.ouvert_le is null
   for update;
  if not found then
    return query select 'introuvable'::text, null::bigint;
    return;
  end if;

  update public.fermes f
     set donnees = p_donnees,
         version = p_version,
         revision = f.revision + 1,
         maj_le = now()
   where f.joueur_id = p_joueur and f.revision = p_revision_attendue
  returning f.revision into v_revision;
  if not found then
    return query select 'conflit'::text, null::bigint;
    return;
  end if;

  update public.cadeaux c set ouvert_le = now() where c.id = p_cadeau;

  delete from public.cadeaux c
   where c.id in (
     select v.id from public.cadeaux v
      where v.ouvert_le < now() - interval '30 days'
      limit 500
   );

  return query select 'ok'::text, v_revision;
end;
$$;

-- ---------------------------------------------------------------------------
-- Droits : rien pour public/anon/authenticated ; l'API (service_role) n'exécute que les
-- fonctions qu'elle appelle. Les aides internes ne sont appelées que par celles-ci
-- (security definer : elles tournent avec les droits du propriétaire).
-- ---------------------------------------------------------------------------
revoke all on function public.nombre_amis(uuid) from public, anon, authenticated, service_role;
revoke all on function public.compter_envoi(uuid, text, date, integer)
  from public, anon, authenticated, service_role;
revoke all on function public.verrouiller_paire(uuid, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.demander_ami(uuid, text, date, integer, integer, integer)
  from public, anon, authenticated;
revoke all on function public.accepter_ami(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.envoyer_emoji(uuid, uuid, text, date, integer)
  from public, anon, authenticated;
revoke all on function public.marquer_emojis_lus(uuid, bigint[]) from public, anon, authenticated;
revoke all on function public.offrir_cadeau(uuid, uuid, jsonb, integer, bigint, jsonb, date, integer)
  from public, anon, authenticated;
revoke all on function public.ouvrir_cadeau(uuid, bigint, jsonb, integer, bigint)
  from public, anon, authenticated;

grant execute on function public.demander_ami(uuid, text, date, integer, integer, integer) to service_role;
grant execute on function public.accepter_ami(uuid, uuid, integer) to service_role;
grant execute on function public.envoyer_emoji(uuid, uuid, text, date, integer) to service_role;
grant execute on function public.marquer_emojis_lus(uuid, bigint[]) to service_role;
grant execute on function public.offrir_cadeau(uuid, uuid, jsonb, integer, bigint, jsonb, date, integer)
  to service_role;
grant execute on function public.ouvrir_cadeau(uuid, bigint, jsonb, integer, bigint)
  to service_role;
