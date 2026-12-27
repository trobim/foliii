-- Les plantages des jeux, pour l'admin : une ligne par plantage, avec combien de fois il est arrivé.
-- Les joueurs sont des enfants : ni joueur, ni appareil reconnaissable, rien qui y mène.
-- Mêmes règles que les autres tables : RLS sans politique, aucun droit pour les clés publiques,
-- l'API (service_role) passe par la fonction, lit la table et y note seulement « réparé ».

create table public.plantages (
  id bigint generated always as identity primary key,
  -- L'id du jeu, ou « accueil » pour la page des jeux.
  jeu text not null check (char_length(jeu) between 1 and 20),
  -- En s'ouvrant, ou en pleine partie.
  moment text not null check (moment in ('ouverture', 'partie')),
  message text not null check (char_length(message) between 1 and 300),
  -- Le dernier vu : où dans le code, et la version du site.
  trace text not null check (char_length(trace) <= 600),
  version text not null check (char_length(version) <= 20),
  fois integer not null default 1,
  appareils integer not null default 0,
  -- « iphone safari » → combien de fois.
  sur jsonb not null default '{}',
  -- Le jour seulement (à midi) : avec l'heure, on retrouverait qui jouait à ce moment-là.
  premier_le timestamptz not null,
  dernier_le timestamptz not null,
  repare_le timestamptz,
  -- Réparé, puis arrivé encore.
  revenu boolean not null default false,
  unique (jeu, moment, message)
);
alter table public.plantages enable row level security;
revoke all on table public.plantages from anon, authenticated, service_role;
grant select on table public.plantages to service_role;
grant update (repare_le, revenu) on table public.plantages to service_role;

-- Compte un plantage. Rend vrai s'il faut le dire à l'admin : jamais vu, ou revenu après réparation.
-- `p_neuf` : l'appareil ne l'avait encore jamais eu (lui seul le sait, il ne dit pas qui il est).
create function public.noter_plantage(
  p_jeu text,
  p_moment text,
  p_message text,
  p_trace text,
  p_version text,
  p_sur text,
  p_neuf boolean,
  p_le timestamptz,
  p_oublier_avant timestamptz,
  p_max integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.plantages;
  v_revient boolean;
  v_jour timestamptz := date_trunc('day', p_le, 'UTC') + interval '12 hours';
begin
  -- Un à la fois : deux appareils au même moment ne font qu'une ligne et une seule alerte.
  lock table public.plantages in share row exclusive mode;
  delete from public.plantages where dernier_le < p_oublier_avant;
  select * into v from public.plantages
   where jeu = p_jeu and moment = p_moment and message = p_message;
  if not found then
    -- Plein : un plantage réparé laisse sa place, sinon le plus vieux.
    delete from public.plantages where id in (
      select id from public.plantages
       order by repare_le is not null, dernier_le desc, id desc
      offset p_max - 1
    );
    insert into public.plantages
      (jeu, moment, message, trace, version, appareils, sur, premier_le, dernier_le)
    values
      (p_jeu, p_moment, p_message, p_trace, p_version, 1,
       jsonb_build_object(p_sur, 1), v_jour, v_jour);
    return true;
  end if;
  -- Un appareil resté hors ligne raconte parfois un plantage d'avant la réparation.
  v_revient := v.repare_le is not null and p_le > v.repare_le;
  update public.plantages
     set fois = fois + 1,
         appareils = appareils + p_neuf::integer,
         sur = sur || jsonb_build_object(p_sur, coalesce((sur ->> p_sur)::integer, 0) + 1),
         trace = p_trace,
         version = p_version,
         premier_le = least(premier_le, v_jour),
         dernier_le = greatest(dernier_le, v_jour),
         repare_le = case when v_revient then null else repare_le end,
         revenu = revenu or v_revient
   where id = v.id;
  return v_revient;
end;
$$;

revoke all on function public.noter_plantage(
  text, text, text, text, text, text, boolean, timestamptz, timestamptz, integer
) from public, anon, authenticated;
grant execute on function public.noter_plantage(
  text, text, text, text, text, text, boolean, timestamptz, timestamptz, integer
) to service_role;

-- La table prévue pour ça au tout début n'a jamais servi. Au moindre doute, elle reste.
do $$
begin
  if not exists (select 1 from public.erreurs) then
    drop table public.erreurs;
  end if;
end;
$$;
