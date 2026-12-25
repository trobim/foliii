-- Popcorn Metal : la plus dure difficulté où chaque niveau a été fini (1 facile, 2 moyen,
-- 3 difficile). Tout ce qui est déjà gagné l'a été en moyen. Compatible avec la version en ligne :
-- on ajoute une colonne, et la fonction garde les mêmes paramètres et la même réponse.
alter table public.metal_records
  add column difficulte smallint not null default 2 check (difficulte between 1 and 3);

-- Le score et la difficulté montent chacun de leur côté : ni l'un ni l'autre ne redescend.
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
    insert into public.metal_records as r (joueur_id, niveau, score, heros, difficulte)
    select p_joueur, n.key, (n.value ->> 'score')::integer, p_donnees ->> 'heros',
           case n.value ->> 'difficulte' when 'facile' then 1 when 'difficile' then 3 else 2 end
      from jsonb_each(coalesce(p_donnees -> 'niveaux', '{}'::jsonb)) n
     where (n.value ->> 'score')::integer > 0
     order by n.key
    on conflict (joueur_id, niveau) do update
       set score = greatest(r.score, excluded.score),
           heros = case when excluded.score > r.score then excluded.heros else r.heros end,
           difficulte = greatest(r.difficulte, excluded.difficulte),
           maj_le = now()
     where excluded.score > r.score or excluded.difficulte > r.difficulte;
  end if;
  return v_revision;
end;
$$;

revoke all on function public.enregistrer_partie_metal(uuid, smallint, jsonb, bigint)
  from public, anon, authenticated;
grant execute on function public.enregistrer_partie_metal(uuid, smallint, jsonb, bigint)
  to service_role;
