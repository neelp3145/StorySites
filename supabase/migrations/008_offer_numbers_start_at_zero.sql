-- Offer display / proposal versions start at 0 in the portal journey state.
-- Internal Supabase table primary keys (projects.id, inquiries.id, etc.) stay
-- as identity sequences and are not customer-facing offer numbers.

comment on column public.customers.portal_state is
  'StorySites portal journey snapshot (discovery, offers, milestones, events). New offer proposal versions start at 0. Customer-facing project display numbers also start at 0.';
