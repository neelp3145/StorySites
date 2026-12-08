# Shared portal journey state (no schema change required)

The management portal stores each customer's live journey (discovery, offers,
approvals, payment, build/delivery milestones, and event history) inside the
existing `customers.notes` field, after a marker:

```
---STORYSITES_PORTAL_STATE_V1---
{ ...json... }
```

Human-readable notes remain above the marker. Every operator browser loads this
from Supabase and polls for updates, so Person A / B / C stay in sync without
local-only state.

Optional future cleanup: move the JSON into a dedicated `portal_state jsonb`
column. Until then, do not strip the marker text from `customers.notes` in SQL.
