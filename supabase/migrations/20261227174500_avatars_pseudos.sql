-- Avatar choisi par le joueur, et changement de pseudo. Tout le reste (amis, invitations,
-- sauvegardes, classements, droit d'admin) tient à l'id du joueur : rien d'autre ne bouge.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques,
-- l'API (service_role) passe par la fonction.

-- null : rien choisi, l'API en donne un tiré de l'id. La liste vit dans packages/protocol.
alter table public.joueurs
  add column avatar text check (char_length(avatar) between 1 and 40);

-- Les anciens pseudos restent à leur joueur : personne d'autre ne peut se faire passer pour lui.
-- Ils redeviennent libres quand le compte est effacé.
create table public.pseudos_anciens (
  pseudo_cle text primary key,
  joueur_id uuid not null references public.joueurs (id) on delete cascade
);
create index pseudos_anciens_joueur on public.pseudos_anciens (joueur_id);
alter table public.pseudos_anciens enable row level security;
revoke all on table public.pseudos_anciens from public, anon, authenticated;

alter table public.limites_jour drop constraint limites_jour_quoi_check;
alter table public.limites_jour add constraint limites_jour_quoi_check
  check (quoi in ('demande', 'emoji', 'recherche', 'pseudo'));

-- Création ou changement : refuse l'ancien pseudo d'un autre, comme un pseudo déjà pris (23505).
-- APRÈS l'écriture : si l'autre changeait de pseudo au même instant, l'index unique a fait
-- attendre la fin de sa transaction, et son ancien pseudo est alors visible ici.
create function public.refuser_pseudo_ancien()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.pseudos_anciens p
   where p.pseudo_cle = new.pseudo_cle and p.joueur_id <> new.id;
  if found then
    raise exception 'pseudo réservé' using errcode = '23505';
  end if;
  return null;
end;
$$;
create trigger joueurs_pseudo_ancien
  after insert or update of pseudo_cle on public.joueurs
  for each row execute function public.refuser_pseudo_ancien();

-- Rend 'ok', 'pseudoPris', 'tropDePseudos' ou 'joueurInconnu'. Chaque essai compte dans la limite du jour, même
-- raté : on ne devine pas les pseudos des autres en rafale.
create function public.changer_pseudo(
  p_joueur uuid,
  p_pseudo text,
  p_pseudo_cle text,
  p_jour date,
  p_max integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avant text;
begin
  select j.pseudo_cle into v_avant from public.joueurs j where j.id = p_joueur for update;
  if not found then
    return 'joueurInconnu';
  end if;
  if not public.compter_envoi(p_joueur, 'pseudo', p_jour, p_max) then
    return 'tropDePseudos';
  end if;
  begin
    update public.joueurs set pseudo = p_pseudo, pseudo_cle = p_pseudo_cle where id = p_joueur;
    if v_avant <> p_pseudo_cle then
      -- Il reprend un de ses anciens pseudos.
      delete from public.pseudos_anciens where pseudo_cle = p_pseudo_cle and joueur_id = p_joueur;
      insert into public.pseudos_anciens (pseudo_cle, joueur_id) values (v_avant, p_joueur);
    end if;
  exception when unique_violation then
    return 'pseudoPris';
  end;
  return 'ok';
end;
$$;

revoke all on function public.refuser_pseudo_ancien() from public, anon, authenticated;
revoke all on function public.changer_pseudo(uuid, text, text, date, integer)
  from public, anon, authenticated;
grant execute on function public.changer_pseudo(uuid, text, text, date, integer) to service_role;
