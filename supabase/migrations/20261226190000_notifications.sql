-- Les notifications de Foliii : les appareils qui en veulent, ce qui attend de partir, et ce qui a
-- déjà été annoncé. Une adresse d'appareil est un secret : elle suffit pour lui écrire.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques,
-- seule l'API (service_role) lit et écrit.

-- La paire de clés qui signe nos envois (VAPID), tirée par l'API à la première demande.
create table public.notifications_cles (
  id smallint primary key default 1 check (id = 1),
  publique text not null,
  privee text not null
);

create table public.appareils (
  id bigint generated always as identity primary key,
  joueur_id uuid not null references public.joueurs (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) = 87),
  auth text not null check (char_length(auth) = 22),
  langue text not null check (char_length(langue) = 2),
  fuseau text not null check (char_length(fuseau) between 1 and 60),
  choix text[] not null default '{}',
  -- Combien sont parties ce jour-là (jour de l'appareil).
  jour date,
  envoyees integer not null default 0,
  -- Dernier jour où le rappel du cadeau a été regardé.
  rappel_le date,
  maj_le timestamptz not null default now()
);
create index appareils_joueur_id on public.appareils (joueur_id);

-- Ce qui attend de partir (la nuit, jusqu'au matin). Une étiquette ne sert qu'une fois par
-- appareil : trois dessins du même ami ne font qu'une notification.
create table public.notifications_attente (
  id bigint generated always as identity primary key,
  appareil_id bigint not null references public.appareils (id) on delete cascade,
  etiquette text not null check (char_length(etiquette) between 1 and 80),
  message jsonb not null,
  cree_le timestamptz not null default now(),
  unique (appareil_id, etiquette)
);

-- La nouveauté déjà annoncée de chaque jeu (`nouveau` dans JEUX). Sans ligne : un jeu jamais annoncé.
create table public.notifications_jeux (
  jeu text primary key check (char_length(jeu) between 1 and 20),
  mot text not null
);
insert into public.notifications_jeux (jeu, mot) values
  ('farm', ''),
  ('metal', 'mer-dinosaures'),
  ('pop', ''),
  ('guard', 'gardes-des-mondes'),
  ('tricycle', 'sortie'),
  ('machine', 'sortie'),
  ('steam', 'vue-large');

-- Les niveaux des amis au dernier passage, pour voir qui vient de dépasser le joueur.
create table public.notifications_records (
  joueur_id uuid primary key references public.joueurs (id) on delete cascade,
  niveaux jsonb not null
);

-- La tournée qui envoie ce qui attend : une seule à la fois.
create table public.notifications_tournee (
  id smallint primary key default 1 check (id = 1),
  faite_le timestamptz not null
);
insert into public.notifications_tournee (faite_le) values ('epoch');

do $$
declare
  t text;
begin
  foreach t in array array[
    'notifications_cles', 'appareils', 'notifications_attente', 'notifications_jeux',
    'notifications_records', 'notifications_tournee'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated, service_role', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end;
$$;

-- Inscrit un appareil, ou change ses choix. Il change de joueur quand un autre s'en sert : ce qui
-- attendait pour celui d'avant s'en va. Au-delà de `p_max`, les plus anciens sont oubliés.
create function public.inscrire_appareil(
  p_joueur uuid,
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_langue text,
  p_fuseau text,
  p_choix text[],
  p_max integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications_attente a
   using public.appareils x
   where x.id = a.appareil_id and x.endpoint = p_endpoint and x.joueur_id <> p_joueur;
  insert into public.appareils (joueur_id, endpoint, p256dh, auth, langue, fuseau, choix)
  values (p_joueur, p_endpoint, p_p256dh, p_auth, p_langue, p_fuseau, p_choix)
  on conflict (endpoint) do update
    set joueur_id = excluded.joueur_id, p256dh = excluded.p256dh, auth = excluded.auth,
        langue = excluded.langue, fuseau = excluded.fuseau, choix = excluded.choix,
        maj_le = now();
  delete from public.appareils
   where joueur_id = p_joueur
     and id not in (
       select id from public.appareils
        where joueur_id = p_joueur
        order by maj_le desc, id desc
        limit p_max
     );
end;
$$;

-- Met un message en attente pour les appareils de ces joueurs (null : tous) qui veulent ce genre.
-- Un compte en pause ne reçoit rien.
create function public.deposer_notification(
  p_joueurs uuid[],
  p_genre text,
  p_etiquette text,
  p_message jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications_attente (appareil_id, etiquette, message)
  select a.id, p_etiquette, p_message
    from public.appareils a
    join public.joueurs j on j.id = a.joueur_id
   where (p_joueurs is null or a.joueur_id = any (p_joueurs))
     and p_genre = any (a.choix)
     and not j.pause
  on conflict (appareil_id, etiquette) do update set message = excluded.message;
$$;

-- Compte un envoi de plus ce jour-là ; false si l'appareil a déjà eu les siens.
create function public.compter_notification(p_appareil bigint, p_jour date, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.appareils
     set envoyees = case when jour = p_jour then envoyees + 1 else 1 end,
         jour = p_jour
   where id = p_appareil
     and (jour is distinct from p_jour or envoyees < p_max);
  return found;
end;
$$;

revoke all on function public.inscrire_appareil(uuid, text, text, text, text, text, text[], integer)
  from public, anon, authenticated;
revoke all on function public.deposer_notification(uuid[], text, text, jsonb)
  from public, anon, authenticated;
revoke all on function public.compter_notification(bigint, date, integer)
  from public, anon, authenticated;
grant execute on function
  public.inscrire_appareil(uuid, text, text, text, text, text, text[], integer) to service_role;
grant execute on function public.deposer_notification(uuid[], text, text, jsonb) to service_role;
grant execute on function public.compter_notification(bigint, date, integer) to service_role;
