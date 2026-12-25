-- Cadeau du jour (page des jeux) : combien de cadeaux chaque joueur a ouverts, et le jour du dernier.
-- Le contenu (pièces, arme, aliments) vient de packages/content ; chaque jeu retient ce qu'il a reçu.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques,
-- seule l'API (service_role) lit ; l'écriture passe par la fonction. On ne fait qu'ajouter.
create table public.cadeaux_jour (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  numero integer not null check (numero >= 1),
  jour date not null
);
alter table public.cadeaux_jour enable row level security;
revoke all on table public.cadeaux_jour from anon, authenticated;
grant select on table public.cadeaux_jour to service_role;

-- Ouvre le cadeau de `p_jour` (jour de Zurich, calculé par l'API) et rend le nombre de cadeaux
-- ouverts. Une seule fois par jour, même si deux appareils l'ouvrent en même temps : le second ne
-- change rien et reçoit le même numéro.
create or replace function public.ouvrir_cadeau_jour(p_joueur uuid, p_jour date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_numero integer;
begin
  insert into public.cadeaux_jour as c (joueur_id, numero, jour)
  values (p_joueur, 1, p_jour)
  on conflict (joueur_id) do update
     set numero = c.numero + 1, jour = excluded.jour
   where c.jour < excluded.jour;
  select c.numero into v_numero from public.cadeaux_jour c where c.joueur_id = p_joueur;
  return v_numero;
end;
$$;

revoke all on function public.ouvrir_cadeau_jour(uuid, date) from public, anon, authenticated;
grant execute on function public.ouvrir_cadeau_jour(uuid, date) to service_role;
