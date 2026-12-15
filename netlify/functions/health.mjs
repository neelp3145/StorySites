import { supabaseConfigured } from "../lib/supabase.mjs";
import { json } from "../lib/supabase.mjs";

export async function handler(event) {
  const origin = event.headers.origin || event.headers.Origin || "";
  if (event.httpMethod === "OPTIONS") return json(204, {}, origin);

  const configured = supabaseConfigured();
  return json(
    configured ? 200 : 503,
    {
      ok: configured,
      supabase: configured,
      message: configured
        ? "Backend is configured."
        : "Backend is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY on this deploy.",
    },
    origin,
  );
}
