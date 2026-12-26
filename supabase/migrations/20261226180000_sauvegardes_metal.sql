-- Les copies de Popcorn Metal se gardent dans l'ordre où les parties ont été effacées : une vieille
-- partie effacée aujourd'hui passe avant une partie récente effacée hier. Une partie sans aucun
-- niveau fini ne manque à personne : pas de copie. (La migration précédente, déjà appliquée à la
-- base de test, est figée.)

create or replace function public.garder_sauvegarde(
  p_joueur uuid,
  p_jeu text,
  p_donnees jsonb,
  p_version integer,
  p_faite_le timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Compte en train d'être effacé : ses parties partent avec lui, sans copie.
  perform 1 from public.joueurs where id = p_joueur;
  if not found then
    return;
  end if;
  if p_jeu = 'metal' and coalesce(p_donnees -> 'niveaux', '{}'::jsonb) = '{}'::jsonb then
    return;
  end if;
  insert into public.sauvegardes (joueur_id, jeu, donnees, version, faite_le)
  values (p_joueur, p_jeu, p_donnees, p_version, p_faite_le)
  on conflict (joueur_id, jeu, faite_le) do nothing;
  delete from public.sauvegardes
   where joueur_id = p_joueur and jeu = p_jeu
     and id not in (
       select id from public.sauvegardes
        where joueur_id = p_joueur and jeu = p_jeu
        order by case when p_jeu = 'farm' then faite_le end desc, id desc
        limit 14
     );
end;
$$;
