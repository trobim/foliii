-- J4, correctifs de sécurité des comptes (relecture securite et relecteur de la PR #58).
-- Migration séparée : 20261212150000_comptes.sql est déjà appliquée sur la base test, et
-- `supabase db push` ne rejoue jamais une version déjà notée (une modification y serait
-- ignorée en silence). Règles inchangées : RLS activée, aucune politique, fonctions
-- `security definer` à `search_path` vide, réservées à service_role.
-- Compatible avec la version en ligne (avant J4) : ajouts seulement, sauf la fonction
-- noter_echec_connexion, que seule la version J4 (pas encore en ligne) appelait.

-- ---------------------------------------------------------------------------
-- Tables d'avant J4 : aucun droit pour les clés publiques (en plus de la RLS sans politique).
-- ---------------------------------------------------------------------------
revoke all on table public.joueurs, public.erreurs from anon, authenticated;

-- ---------------------------------------------------------------------------
-- joueurs.sessions_depuis : les jetons d'accès émis avant sont refusés par l'API
-- (code secret redonné par l'admin). null : aucun refus.
-- ---------------------------------------------------------------------------
alter table public.joueurs add column if not exists sessions_depuis timestamptz;

-- ---------------------------------------------------------------------------
-- tentatives_connexion : comptées aussi par adresse IP. L'IP n'est jamais gardée en clair :
-- ip_cle est un HMAC-SHA-256 calculé par l'API. Lignes effacées au bout d'un jour.
-- ---------------------------------------------------------------------------
alter table public.tentatives_connexion
  add column if not exists ip_cle text check (ip_cle ~ '^[0-9a-f]{64}$');
create index if not exists tentatives_connexion_ip_cree_le
  on public.tentatives_connexion (ip_cle, cree_le) where ip_cle is not null;
create index if not exists tentatives_connexion_cree_le
  on public.tentatives_connexion (cree_le);

-- Remplacée par noter_tentative_connexion (notée avant l'appel à Auth, par pseudo et IP).
drop function if exists public.noter_echec_connexion(text, timestamptz);

-- Note une tentative de connexion AVANT l'appel à Auth et rend son id et le nombre de
-- tentatives depuis p_depuis (celle-ci comprise) pour ce pseudo et pour cette IP.
-- Verrous par pseudo puis par IP (toujours dans cet ordre) : deux essais simultanés ne
-- passent pas sous la limite. Ménage global : au plus 500 lignes de plus d'un jour par appel.
create or replace function public.noter_tentative_connexion(
  p_pseudo_cle text,
  p_ip_cle text,
  p_depuis timestamptz
)
returns table (id bigint, echecs_pseudo integer, echecs_ip integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_pseudo integer;
  v_ip integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended('connexion:pseudo:' || p_pseudo_cle, 0));
  if p_ip_cle is not null then
    perform pg_advisory_xact_lock(hashtextextended('connexion:ip:' || p_ip_cle, 0));
  end if;

  delete from public.tentatives_connexion t
   where t.id in (
     select v.id from public.tentatives_connexion v
      where v.cree_le < now() - interval '1 day'
      limit 500
   );

  insert into public.tentatives_connexion (pseudo_cle, ip_cle)
  values (p_pseudo_cle, p_ip_cle)
  returning tentatives_connexion.id into v_id;

  select count(*) into v_pseudo from public.tentatives_connexion t
   where t.pseudo_cle = p_pseudo_cle and t.cree_le >= p_depuis;
  if p_ip_cle is not null then
    select count(*) into v_ip from public.tentatives_connexion t
     where t.ip_cle = p_ip_cle and t.cree_le >= p_depuis;
  end if;

  return query select v_id, v_pseudo, v_ip;
end;
$$;

-- Refuse les jetons d'accès du joueur émis avant maintenant (heure de la base).
create or replace function public.refuser_jetons_anciens(p_joueur uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.joueurs set sessions_depuis = now() where id = p_joueur;
$$;

revoke all on function public.noter_tentative_connexion(text, text, timestamptz)
  from public, anon, authenticated;
revoke all on function public.refuser_jetons_anciens(uuid) from public, anon, authenticated;
grant execute on function public.noter_tentative_connexion(text, text, timestamptz)
  to service_role;
grant execute on function public.refuser_jetons_anciens(uuid) to service_role;
