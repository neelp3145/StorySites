-- Shared multi-operator journey state for the management portal.
-- Applied to project mvlmryudxtoqimaktayh via Supabase MCP.

alter table public.customers
  add column if not exists portal_state jsonb;

comment on column public.customers.portal_state is
  'StorySites portal journey snapshot (discovery, offers, milestones, events). Source of truth across operator browsers.';

create index if not exists customers_portal_state_updated_idx
  on public.customers ((portal_state->>'updatedAt') desc nulls last);
