-- Le code des parents (décision de Fabio, 27 décembre 2026) : quatre chiffres choisis par le parent
-- qui crée le compte. Il ouvre la page des parents depuis le menu de l'enfant, sans montrer le lien.

alter table public.parents
  -- Empreinte du code, salée avec le jeton : jamais le code lui-même. null : pas de code.
  add column code text check (code ~ '^[0-9a-f]{64}$'),
  add column code_essais smallint not null default 0,
  add column code_bloque timestamptz;

-- À la création du compte seulement : un enfant déjà inscrit ne peut pas se donner des parents, ni
-- remplacer les siens.
create function public.creer_parents_code(
  p_joueur uuid,
  p_jeton text,
  p_code text,
  p_cree_apres timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.parents (joueur_id, jeton, code)
  select j.id, p_jeton, p_code
    from public.joueurs j
   where j.id = p_joueur and j.cree_le > p_cree_apres
  on conflict (joueur_id) do nothing;
  return found;
end;
$$;

-- Un essai. Quelques erreurs de suite, et plus rien ne passe pendant un moment, même le bon code.
-- L'essai est compté avec la ligne verrouillée : en envoyer cent à la fois n'en donne pas plus.
create function public.essayer_code_parents(
  p_joueur uuid,
  p_code text,
  p_essais integer,
  p_pause interval
)
returns table (bon boolean, bloque boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.parents;
  v_rate integer;
begin
  select * into v from public.parents where joueur_id = p_joueur for update;
  if v.code is null then
    return query select false, false;
  elsif v.code_bloque > now() then
    return query select false, true;
  elsif v.code = p_code then
    update public.parents set code_essais = 0, code_bloque = null where joueur_id = p_joueur;
    return query select true, false;
  else
    v_rate := v.code_essais + 1;
    update public.parents
       set code_essais = case when v_rate >= p_essais then 0 else v_rate end,
           code_bloque = case when v_rate >= p_essais then now() + p_pause end
     where joueur_id = p_joueur;
    return query select false, v_rate >= p_essais;
  end if;
end;
$$;

-- Choisi ou changé depuis la page des parents : le secret voyage dans le corps des requêtes.
create function public.changer_code_parents(p_jeton text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.parents
     set code = p_code, code_essais = 0, code_bloque = null
   where jeton = p_jeton;
  return found;
end;
$$;

revoke all on function public.creer_parents_code(uuid, text, text, timestamptz)
  from public, anon, authenticated;
revoke all on function public.essayer_code_parents(uuid, text, integer, interval)
  from public, anon, authenticated;
revoke all on function public.changer_code_parents(text, text) from public, anon, authenticated;
grant execute on function public.creer_parents_code(uuid, text, text, timestamptz) to service_role;
grant execute on function public.essayer_code_parents(uuid, text, integer, interval) to service_role;
grant execute on function public.changer_code_parents(text, text) to service_role;
