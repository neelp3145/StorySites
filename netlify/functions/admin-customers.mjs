import {
  customerFromPortalBody,
  customerToPortal,
  getSupabaseAdmin,
  json,
  toDbCustomerStatus,
} from "../lib/supabase.mjs";

function pathId(event) {
  const raw =
    event.path ||
    event.rawUrl ||
    (event.headers && (event.headers["x-forwarded-url"] || "")) ||
    "";
  const match = String(raw).match(/\/api\/admin\/customers\/([^/?#]+)/);
  if (match) return decodeURIComponent(match[1]);
  if (event.queryStringParameters?.id) return event.queryStringParameters.id;
  return null;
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
        .from("customers")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("List customers failed", error);
        return json(500, { ok: false, message: error.message }, origin);
      }

      return json(
        200,
        { ok: true, customers: (data || []).map(customerToPortal) },
        origin
      );
    }

    if (event.httpMethod === "POST") {
      let body = {};
      try {
        body = JSON.parse(event.body || "{}");
      } catch {
        return json(400, { ok: false, message: "Invalid JSON body." }, origin);
      }

      let row;
      try {
        row = customerFromPortalBody(body);
      } catch (err) {
        return json(err.statusCode || 422, { ok: false, message: err.message }, origin);
      }

      const { data, error } = await supabase
        .from("customers")
        .insert(row)
        .select("*")
        .single();

      if (error) {
        console.error("Create customer failed", error);
        return json(500, { ok: false, message: error.message }, origin);
      }

      return json(201, { ok: true, customer: customerToPortal(data) }, origin);
    }

    if (event.httpMethod === "PATCH") {
      const id = pathId(event);
      if (!id) {
        return json(400, { ok: false, message: "Missing customer id." }, origin);
      }

      let body = {};
      try {
        body = JSON.parse(event.body || "{}");
      } catch {
        return json(400, { ok: false, message: "Invalid JSON body." }, origin);
      }

      const patch = { updated_at: new Date().toISOString() };
      if (body.name != null || body.full_name != null) {
        patch.full_name = String(body.name || body.full_name).trim();
      }
      if (body.email != null) patch.email = String(body.email).trim();
      if (body.phone != null) patch.phone = String(body.phone).trim() || null;
      if (body.service != null || body.service_type != null) {
        patch.service_type = String(body.service || body.service_type).trim();
      }
      if (body.status != null) patch.status = toDbCustomerStatus(body.status);
      if (body.notes != null) patch.notes = String(body.notes);
      if (Object.prototype.hasOwnProperty.call(body, "portal_state")) {
        patch.portal_state = body.portal_state;
      }

      const { data, error } = await supabase
        .from("customers")
        .update(patch)
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        console.error("Update customer failed", error);
        return json(500, { ok: false, message: error.message }, origin);
      }

      return json(200, { ok: true, customer: customerToPortal(data) }, origin);
    }

    if (event.httpMethod === "DELETE") {
      const id = pathId(event);
      if (!id) {
        return json(400, { ok: false, message: "Missing customer id." }, origin);
      }

      const { data: customer, error: loadErr } = await supabase
        .from("customers")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (loadErr) {
        console.error("Load customer for delete failed", loadErr);
        return json(500, { ok: false, message: loadErr.message }, origin);
      }
      if (!customer) {
        return json(404, { ok: false, message: "Customer not found." }, origin);
      }

      const email = String(customer.email || "").trim();
      const [{ data: projects }, { data: invoices }, { data: hostingRows }, { data: inquiry }] =
        await Promise.all([
          supabase.from("projects").select("*").eq("customer_id", id),
          supabase.from("invoices").select("*").eq("customer_id", id),
          supabase.from("hosting").select("*").eq("customer_id", id),
          customer.inquiry_id
            ? supabase
                .from("inquiries")
                .select("*")
                .eq("id", customer.inquiry_id)
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ]);

      // Also pull any same-email New inquiries created by the contact form.
      let emailInquiries = [];
      if (email) {
        const { data: byEmail } = await supabase
          .from("inquiries")
          .select("*")
          .ilike("email", email);
        emailInquiries = byEmail || [];
      }

      const inquiryIds = [
        ...new Set(
          [customer.inquiry_id, ...emailInquiries.map((r) => r.id)]
            .filter((v) => v != null)
            .map((v) => Number(v))
        ),
      ];

      const inquiriesSnap = emailInquiries.length
        ? emailInquiries
        : inquiry
          ? [inquiry]
          : [];
      const snapshot = {
        customer,
        projects: projects || [],
        invoices: invoices || [],
        hosting: hostingRows || [],
        inquiries: inquiriesSnap,
      };

      const { error: archiveErr } = await supabase.from("deleted_customers").insert({
        original_customer_id: customer.id,
        full_name: customer.full_name,
        email: customer.email,
        phone: customer.phone,
        service_type: customer.service_type,
        status: customer.status,
        notes: customer.notes,
        inquiry_id: customer.inquiry_id,
        snapshot,
      });
      if (archiveErr) {
        console.error("Archive deleted customer failed", archiveErr);
        return json(
          500,
          {
            ok: false,
            message:
              archiveErr.message ||
              "Could not archive customer. Run migration 006_deleted_customers.sql in Supabase.",
          },
          origin
        );
      }

      // Delete associated records (customer_id FKs are ON DELETE SET NULL).
      const { error: projDelErr } = await supabase
        .from("projects")
        .delete()
        .eq("customer_id", id);
      if (projDelErr) {
        console.error("Delete projects failed", projDelErr);
        return json(500, { ok: false, message: projDelErr.message }, origin);
      }
      const { error: invDelErr } = await supabase
        .from("invoices")
        .delete()
        .eq("customer_id", id);
      if (invDelErr) {
        console.error("Delete invoices failed", invDelErr);
        return json(500, { ok: false, message: invDelErr.message }, origin);
      }
      const { error: hostDelErr } = await supabase
        .from("hosting")
        .delete()
        .eq("customer_id", id);
      if (hostDelErr) {
        console.error("Delete hosting failed", hostDelErr);
        return json(500, { ok: false, message: hostDelErr.message }, origin);
      }
      if (inquiryIds.length) {
        const { error: inqDelErr } = await supabase
          .from("inquiries")
          .delete()
          .in("id", inquiryIds);
        if (inqDelErr) {
          console.error("Delete inquiries failed", inqDelErr);
          return json(500, { ok: false, message: inqDelErr.message }, origin);
        }
      }

      const { error } = await supabase.from("customers").delete().eq("id", id);
      if (error) {
        console.error("Delete customer failed", error);
        return json(500, { ok: false, message: error.message }, origin);
      }
      return json(200, { ok: true, archived: true }, origin);
    }

    return json(405, { ok: false, message: "Method not allowed." }, origin);
  } catch (error) {
    const status = error.statusCode || 500;
    console.error("admin-customers error", error);
    return json(
      status,
      {
        ok: false,
        message:
          status === 503
            ? "Customer admin API is not configured yet."
            : error.message || "Server error",
      },
      origin
    );
  }
}
