-- Popcorn Metal : le meilleur score de chaque joueur sur chaque niveau, pour le classement entre
-- amis. Une table à part : effacer une partie pour recommencer ne fait pas perdre un record.
-- Mêmes règles que les parties : RLS sans politique, seule l'API (service_role) lit ; l'écriture
-- passe par la fonction ci-dessous. Compatible avec la version en ligne : on ne fait qu'ajouter.
create table public.metal_records (
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  niveau text not null check (char_length(niveau) between 1 and 20),
  score integer not null check (score > 0),
  heros text not null check (char_length(heros) between 1 and 20),
  maj_le timestamptz not null default now(),
  primary key (joueur_id, niveau)
);
alter table public.metal_records enable row level security;
revoke all on table public.metal_records from anon, authenticated;
grant select on table public.metal_records to service_role;

-- Même fonction qu'avant (mêmes paramètres, même réponse) : une partie acceptée fait aussi monter
-- les records, dans la même transaction.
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

  if v_revision is not null then
    insert into public.metal_records as r (joueur_id, niveau, score, heros)
    select p_joueur, n.key, (n.value ->> 'score')::integer, p_donnees ->> 'heros'
      from jsonb_each(coalesce(p_donnees -> 'niveaux', '{}'::jsonb)) n
     where (n.value ->> 'score')::integer > 0
     order by n.key
    on conflict (joueur_id, niveau) do update
       set score = excluded.score, heros = excluded.heros, maj_le = now()
     where excluded.score > r.score;
  end if;
  return v_revision;
end;
$$;

revoke all on function public.enregistrer_partie_metal(uuid, smallint, jsonb, bigint)
  from public, anon, authenticated;
grant execute on function public.enregistrer_partie_metal(uuid, smallint, jsonb, bigint)
  to service_role;

-- Les scores déjà faits comptent aussi.
insert into public.metal_records (joueur_id, niveau, score, heros)
select distinct on (p.joueur_id, n.key)
       p.joueur_id, n.key, (n.value ->> 'score')::integer, p.donnees ->> 'heros'
  from public.metal_parties p
 cross join lateral jsonb_each(coalesce(p.donnees -> 'niveaux', '{}'::jsonb)) n
 where (n.value ->> 'score')::integer > 0
   and p.donnees ->> 'heros' is not null
 order by p.joueur_id, n.key, (n.value ->> 'score')::integer desc
on conflict do nothing;
