-- Popcorn Metal : les parties sauvegardées dans le compte du joueur (trois emplacements).
-- Mêmes règles que J4 et J5 : RLS activée sans aucune politique (tout interdit pour les clés
-- publiques), aucun droit pour anon/authenticated ; seule l'API (clé secrète, service_role) lit
-- et écrit. Fonction `security definer`, `search_path` vide, réservée à service_role.
-- Compatible avec la version en ligne : on ne fait qu'ajouter.

-- Une révision ne sert jamais deux fois : un appareil resté sur une partie effacée ne peut pas
-- écraser celle qui l'a remplacée.
create sequence public.metal_revisions as bigint;
revoke all on sequence public.metal_revisions from public, anon, authenticated;

create table public.metal_parties (
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  emplacement smallint not null check (emplacement between 1 and 3),
  donnees jsonb not null,
  revision bigint not null check (revision >= 1),
  maj_le timestamptz not null default now(),
  primary key (joueur_id, emplacement)
);
alter table public.metal_parties enable row level security;
revoke all on table public.metal_parties from anon, authenticated;
-- L'API lit et efface directement ; elle écrit par la fonction ci-dessous.
grant select, delete on table public.metal_parties to service_role;

-- Enregistre la partie si l'emplacement est toujours à la révision attendue (0 : vide).
-- Rend la nouvelle révision, ou null en cas de conflit. Atomique : une seule écriture.
create or replace function public.enregistrer_partie_metal(
  p_joueur uuid,
  p_emplacement smallint,
  p_donnees jsonb,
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
  if p_revision_attendue = 0 then
    insert into public.metal_parties (joueur_id, emplacement, donnees, revision)
    values (p_joueur, p_emplacement, p_donnees, nextval('public.metal_revisions'))
    on conflict (joueur_id, emplacement) do nothing
    returning revision into v_revision;
  else
    update public.metal_parties p
       set donnees = p_donnees,
           revision = nextval('public.metal_revisions'),
           maj_le = now()
     where p.joueur_id = p_joueur
       and p.emplacement = p_emplacement
       and p.revision = p_revision_attendue
    returning p.revision into v_revision;
  end if;
  return v_revision;
end;
$$;

revoke all on function public.enregistrer_partie_metal(uuid, smallint, jsonb, bigint)
  from public, anon, authenticated;
grant execute on function public.enregistrer_partie_metal(uuid, smallint, jsonb, bigint)
  to service_role;
