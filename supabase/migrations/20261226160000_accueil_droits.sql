-- L'API (service_role) lit et règle ces deux tables directement : ses droits sont écrits ici, sans
-- compter sur ceux que le projet donne par défaut.
grant select, delete on table public.annonces to service_role;
grant select, insert, update, delete on table public.jeux_acces to service_role;
