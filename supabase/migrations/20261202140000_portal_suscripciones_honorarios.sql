-- Pago automático de honorarios. Solo identificadores de Stripe, estado y
-- la fecha del próximo cobro. Nunca datos de tarjeta.

create table if not exists public.portal_suscripciones_honorarios (
  id bigint generated always as identity primary key,
  cliente_id bigint not null unique,
  stripe_customer_id text not null,
  stripe_subscription_id text,
  estado text not null check (estado in ('activo', 'pausado', 'cancelado')),
  proximo_cobro date,
  cobro_fallido boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists portal_suscripciones_honorarios_estado_idx
  on public.portal_suscripciones_honorarios (estado);

alter table public.portal_suscripciones_honorarios enable row level security;

revoke all on table public.portal_suscripciones_honorarios from anon, authenticated;

comment on table public.portal_suscripciones_honorarios is
  'Suscripción mensual de honorarios. La maneja el backend con service_role. Sin datos de tarjeta.';
