-- Schéma initial de Guinea Pig Foliii.
-- Règle : RLS activée partout, sans aucune politique = tout interdit pour les clés publiques.
-- Seule l'API (côté serveur) lit et écrit la base.
-- Appliquée par GitHub Actions : base test sur pull request, base prod au merge.

create table if not exists public.joueurs (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null unique check (char_length(pseudo) between 2 and 20),
  cree_le timestamptz not null default now()
);
alter table public.joueurs enable row level security;

create table if not exists public.erreurs (
  id bigint generated always as identity primary key,
  source text not null check (source in ('web', 'api')),
  message text not null,
  details jsonb,
  version text,
  cree_le timestamptz not null default now()
);
alter table public.erreurs enable row level security;
