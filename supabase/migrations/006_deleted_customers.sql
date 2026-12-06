-- Archive of customers removed from the management portal.
-- Run in Supabase SQL Editor after 005_invoice_stripe_fields.sql

create table if not exists public.deleted_customers (
  id bigint generated always as identity primary key,
  original_customer_id bigint,
  full_name text not null,
  email text not null,
  phone text,
  service_type text,
  status text,
  notes text,
  inquiry_id bigint,
  snapshot jsonb not null default '{}'::jsonb,
  deleted_at timestamptz not null default now()
);

create index if not exists deleted_customers_deleted_at_idx
  on public.deleted_customers (deleted_at desc);
create index if not exists deleted_customers_email_idx
  on public.deleted_customers (email);

alter table public.deleted_customers enable row level security;

-- No public policies: only service-role Netlify admin APIs read/write.
