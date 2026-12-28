-- Email signups for the two featured reading plans. Written only by
-- /api/reading-plan-signup, /api/reading-plan-emails, and /api/reading-plan-unsubscribe
-- using the service role. No anon/authenticated policies.

create table if not exists public.reading_plan_subscriptions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  email text not null,
  plan_id text not null check (plan_id in ('bible-year', 'bible-daily')),
  start_date date not null,
  current_day integer not null default 1,
  timezone text not null default 'UTC',
  active boolean not null default true,
  unsubscribe_token text not null unique,
  last_sent_day integer not null default 0,
  last_sent_at timestamptz,
  welcome_sent_at timestamptz,
  unsubscribed_at timestamptz,
  unique (email, plan_id)
);

create index if not exists reading_plan_subscriptions_active_idx
  on public.reading_plan_subscriptions (active)
  where active = true;

alter table public.reading_plan_subscriptions enable row level security;

revoke all on table public.reading_plan_subscriptions from anon, authenticated;
grant select, insert, update, delete on table public.reading_plan_subscriptions to service_role;
