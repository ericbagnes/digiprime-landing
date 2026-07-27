// Backend for the digiprime.ai lead-capture popup. Everything else on this
// site is static — this Worker only intercepts POST /api/lead and falls
// through to the static assets binding for every other request. See
// README.md ("Lead capture backend") for the full flow.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/lead") {
      if (request.method === "POST") return handleLead(request, env);
      if (request.method === "OPTIONS") return new Response(null, { status: 204 });
      return json({ ok: false, error: "method_not_allowed" }, 405);
    }

    return env.ASSETS.fetch(request);
  },
};

async function handleLead(request, env) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const email = String(body.email || "").trim().toLowerCase();
  const firstName = String(body.name || "").trim().slice(0, 100);
  const honeypot = String(body.hp_verify_x1 || "").trim();

  // Honeypot field: real visitors never see or fill this input (it's
  // visually hidden). A filled value means a bot filled every field
  // blindly — pretend success so it doesn't learn to look for a real error.
  if (honeypot) return json({ ok: true });

  if (!EMAIL_RE.test(email)) {
    return json({ ok: false, error: "invalid_email" }, 400);
  }

  const token = env.HUBSPOT_ACCESS_TOKEN;
  if (!token) {
    return json({ ok: false, error: "server_not_configured" }, 500);
  }
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const properties = { email, lead_source: "website", sequence_step: "0" };
  if (firstName) properties.firstname = firstName;

  const createResp = await fetch("https://api.hubapi.com/crm/v3/objects/contacts", {
    method: "POST",
    headers,
    body: JSON.stringify({ properties }),
  });

  if (createResp.ok) return json({ ok: true });

  if (createResp.status === 409) {
    // Contact already exists (repeat visitor resubmitting the form) —
    // update the name only. Deliberately does NOT touch lead_source or
    // sequence_step, so a lead already partway through the nurture
    // sequence never gets reset back to step 0.
    const patchResp = await fetch(
      `https://api.hubapi.com/crm/v3/objects/contacts/${encodeURIComponent(email)}?idProperty=email`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ properties: firstName ? { firstname: firstName } : {} }),
      }
    );
    if (patchResp.ok) return json({ ok: true });
    return json({ ok: false, error: "hubspot_update_failed" }, 502);
  }

  return json({ ok: false, error: "hubspot_create_failed" }, 502);
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
