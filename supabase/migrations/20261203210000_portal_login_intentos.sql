-- Intentos fallidos del login del portal. Solo el hash del correo.
-- Lo usa el backend con service_role. Sin acceso para el navegador.

create table if not exists public.portal_login_intentos (
  correo_hash text primary key,
  fallos integer not null default 0,
  bloqueado_hasta timestamptz,
  actualizado_en timestamptz not null default now()
);

alter table public.portal_login_intentos enable row level security;

revoke all on table public.portal_login_intentos from anon, authenticated;

comment on table public.portal_login_intentos is
  'Bloqueo de 15 minutos tras 5 intentos fallidos en el login del portal.';
