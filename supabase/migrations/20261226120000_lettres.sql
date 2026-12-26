-- Les lettres de l'admin (page des jeux, bouton « Messages ») : sa réponse à un avis, ou un cadeau
-- pour un joueur ou pour tous. Une ligne = une lettre d'un joueur.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques,
-- seule l'API (service_role) lit ; l'envoi passe par les fonctions. On ne fait qu'ajouter.

-- Un avis est nouveau, lu, puis « fait » (plus rien à y faire).
alter table public.avis add column fait boolean not null default false;
-- « Lu » était la fin d'un avis jusqu'ici.
update public.avis set fait = true where lu;

create table public.lettres (
  id bigint generated always as identity primary key,
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  cree_par uuid references public.joueurs (id) on delete set null,
  -- Réponse : l'avis dont elle parle, une seule par avis.
  avis_id bigint unique references public.avis (id) on delete cascade,
  -- Cadeau : une seule des trois colonnes.
  pieces integer check (pieces between 1 and 1000),
  indices integer check (indices between 1 and 10),
  objet text check (char_length(objet) between 1 and 40),
  texte text not null default '' check (char_length(texte) <= 300),
  -- Tiré par l'écran de l'admin : le même envoi, répété après une réponse perdue, ne donne rien de plus.
  envoi uuid,
  cree_le timestamptz not null default now(),
  lue_le timestamptz,
  -- Indices : l'appareil qui les a pris (ils vivent dans son navigateur), un seul par lettre.
  recu_par uuid,
  unique (envoi, joueur_id),
  check (num_nonnulls(avis_id, pieces, indices, objet) = 1)
);
alter table public.lettres enable row level security;
revoke all on table public.lettres from anon, authenticated, service_role;
grant select, update (lue_le, recu_par) on table public.lettres to service_role;
create index lettres_joueur_id on public.lettres (joueur_id, id desc);

-- Répond à un avis (une seule fois) et le marque lu. false : avis absent ou déjà répondu autrement
-- (la même réponse, répétée après une panne, rend true).
create or replace function public.repondre_avis(p_admin uuid, p_avis bigint, p_texte text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.lettres (joueur_id, cree_par, avis_id, texte)
  select a.joueur_id, p_admin, a.id, p_texte from public.avis a where a.id = p_avis
  on conflict (avis_id) do nothing;
  if not found then
    return exists (select 1 from public.lettres l where l.avis_id = p_avis and l.texte = p_texte);
  end if;
  update public.avis set lu = true where id = p_avis;
  return true;
end;
$$;

-- Envoie un cadeau à un joueur, ou à tous (`p_joueur` null). Rend le nombre de joueurs servis par
-- cet envoi (0 : le joueur n'existe pas), le même si l'envoi est répété.
create or replace function public.envoyer_cadeau(
  p_admin uuid,
  p_envoi uuid,
  p_joueur uuid,
  p_texte text,
  p_pieces integer,
  p_indices integer,
  p_objet text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.lettres (joueur_id, cree_par, envoi, texte, pieces, indices, objet)
  select j.id, p_admin, p_envoi, p_texte, p_pieces, p_indices, p_objet
    from public.joueurs j
   where p_joueur is null or j.id = p_joueur
  on conflict (joueur_id, envoi) do nothing;
  return (select count(*)::integer from public.lettres l where l.envoi = p_envoi);
end;
$$;

revoke all on function public.repondre_avis(uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.envoyer_cadeau(uuid, uuid, uuid, text, integer, integer, text)
  from public, anon, authenticated;
grant execute on function public.repondre_avis(uuid, bigint, text) to service_role;
grant execute on function public.envoyer_cadeau(uuid, uuid, uuid, text, integer, integer, text)
  to service_role;
