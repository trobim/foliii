-- Gérer ses invitations (demande de Fabio, 27 décembre 2026) : leur donner un nom, les renvoyer,
-- effacer celles dont personne ne s'est servi.
-- Compatible avec la version en ligne : on ne fait qu'ajouter (colonnes, fonctions, déclencheur).

alter table public.invitations
  -- Pour qui : un mot de l'admin, que lui seul relit.
  add column nom text not null default '' check (char_length(nom) <= 24),
  -- Le code en clair, pour le renvoyer. Effacé dès qu'il sert ; expiré, il reste ici mais n'ouvre
  -- plus rien et l'API ne le montre plus. Seule l'API le lit (RLS sans
  -- politique) et seul un admin le reçoit. null : invitation d'avant, code fondateur, ou déjà utilisée.
  add column code text check (char_length(code) between 4 and 40);

-- Une invitation utilisée ne se renvoie plus : son code en clair disparaît avec l'usage, quelle que
-- soit la fonction qui la marque.
create function public.oublier_code_invitation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.code := null;
  return new;
end;
$$;
revoke all on function public.oublier_code_invitation() from public, anon, authenticated;

create trigger invitations_oublier_code
  before update on public.invitations
  for each row
  when (new.utilise_le is not null and new.code is not null)
  execute function public.oublier_code_invitation();

-- Efface une invitation dont personne ne s'est servi, jamais le code fondateur (il ne se recrée
-- pas). false : fondateur, utilisée, inconnue, ou un compte est en train de se créer avec elle (réservée depuis moins de 10 minutes, comme utiliser_invitation).
create function public.effacer_invitation(p_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.invitations i
   where i.id = p_id
     and not i.admin
     and i.utilise_le is null
     and (i.reserve_le is null or i.reserve_le < now() - interval '10 minutes');
  return found;
end;
$$;
revoke all on function public.effacer_invitation(bigint) from public, anon, authenticated;
grant execute on function public.effacer_invitation(bigint) to service_role;
