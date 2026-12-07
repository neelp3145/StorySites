import { getSupabaseAdmin, json } from "../lib/supabase.mjs";

function toPortal(row) {
  return {
    id: String(row.id),
    original_customer_id:
      row.original_customer_id != null ? String(row.original_customer_id) : "",
    name: row.full_name || "",
    email: row.email || "",
    phone: row.phone || "",
    service: row.service_type || "",
    status: row.status || "",
    notes: row.notes || "",
    inquiry_id: row.inquiry_id != null ? String(row.inquiry_id) : "",
    snapshot: row.snapshot || {},
    deleted_at: row.deleted_at || "",
  };
}

export async function handler(event) {
  const origin = event.headers.origin || event.headers.Origin || "";

  if (event.httpMethod === "OPTIONS") {
    return json(204, {}, origin);
  }

  try {
    const supabase = getSupabaseAdmin();

    if (event.httpMethod === "GET") {
      const { data, error } = await supabase
        .from("deleted_customers")
        .select("*")
        .order("deleted_at", { ascending: false });

      if (error) {
        console.error("List deleted_customers failed", error);
        return json(500, { ok: false, message: error.message }, origin);
      }

      return json(
        200,
        { ok: true, deleted_customers: (data || []).map(toPortal) },
        origin
      );
    }

    if (event.httpMethod === "DELETE") {
      // Clear the archive table. Filter required by PostgREST.
      const { error, count } = await supabase
        .from("deleted_customers")
        .delete({ count: "exact" })
        .gte("id", 0);

      if (error) {
        console.error("Clear deleted_customers failed", error);
        return json(500, { ok: false, message: error.message }, origin);
      }

      return json(
        200,
        { ok: true, deleted: count == null ? true : count },
        origin
      );
    }

    return json(405, { ok: false, message: "Method not allowed." }, origin);
  } catch (error) {
    const status = error.statusCode || 500;
    console.error("admin-deleted-customers error", error);
    return json(
      status,
      {
        ok: false,
        message:
          status === 503
            ? "Deleted customers API is not configured yet."
            : error.message || "Server error",
      },
      origin
    );
  }
}
