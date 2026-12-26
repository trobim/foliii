-- La page des jeux, vue par l'admin : une nouvelle à afficher, les jeux fermés ou réservés aux
-- testeurs, et des amis reliés à la demande de leurs parents.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques,
-- l'API (service_role) lit les tables et passe par les fonctions.

-- Voit les jeux « Testeurs » (l'admin les voit toujours).
alter table public.joueurs add column testeur boolean not null default false;

-- Une seule nouvelle à la fois : la suivante remplace celle d'avant.
create table public.annonces (
  id bigint generated always as identity primary key,
  texte text not null check (char_length(texte) between 1 and 300),
  finit_le timestamptz not null
);
alter table public.annonces enable row level security;
revoke all on table public.annonces from anon, authenticated;

-- Sans ligne, un jeu est ouvert à tous.
create table public.jeux_acces (
  jeu text primary key check (char_length(jeu) between 1 and 20),
  acces text not null check (acces in ('testeurs', 'ferme'))
);
alter table public.jeux_acces enable row level security;
revoke all on table public.jeux_acces from anon, authenticated;

create function public.publier_annonce(p_texte text, p_finit_le timestamptz)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  -- Deux publications en même temps : la deuxième efface bien la première.
  lock table public.annonces in share row exclusive mode;
  delete from public.annonces where true;
  insert into public.annonces (texte, finit_le) values (p_texte, p_finit_le) returning id into v_id;
  return v_id;
end;
$$;

-- Relie deux joueurs, qu'une demande attende ou non. Rend 'amis', 'joueurInconnu' ou 'tropDAmis'.
create function public.lier_amis(p_a uuid, p_b uuid, p_max_amis integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a uuid := least(p_a, p_b);
  v_b uuid := greatest(p_a, p_b);
begin
  if p_a = p_b or (select count(*) from public.joueurs where id in (p_a, p_b)) <> 2 then
    return 'joueurInconnu';
  end if;
  perform public.verrouiller_paire(p_a, p_b);
  perform 1 from public.amities
   where joueur_a = v_a and joueur_b = v_b and etat = 'amis';
  if found then
    return 'amis';
  end if;
  if public.nombre_amis(p_a) >= p_max_amis or public.nombre_amis(p_b) >= p_max_amis then
    return 'tropDAmis';
  end if;
  insert into public.amities (joueur_a, joueur_b, demandeur, etat)
  values (v_a, v_b, v_a, 'amis')
  on conflict (joueur_a, joueur_b) do update set etat = 'amis';
  return 'amis';
end;
$$;

revoke all on function public.publier_annonce(text, timestamptz) from public, anon, authenticated;
revoke all on function public.lier_amis(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.publier_annonce(text, timestamptz) to service_role;
grant execute on function public.lier_amis(uuid, uuid, integer) to service_role;
