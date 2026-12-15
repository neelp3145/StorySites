/**
 * Option 2: stable /contact form via Netlify Function.
 * Independent of Drop marketing HTML at /.
 * Submits to POST /api/inquiries → Supabase → management portal.
 */
const TERMS_VERSION = "draft-2026-11-11-v2";

function pageHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#111317" />
  <title>StorySites — Contact</title>
  <style>
    :root {
      --ink: #111317;
      --mid: #555a62;
      --orange: #ef6543;
      --paper: #f7f6f2;
      --line: #dddcd7;
      --font: Arial, Helvetica, sans-serif;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: var(--font);
      background: var(--paper);
      color: var(--ink);
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; }
    .wrap {
      width: min(640px, calc(100% - 40px));
      margin: 48px auto 72px;
    }
    .brand {
      font-weight: 900;
      font-size: 22px;
      letter-spacing: -1px;
      margin-bottom: 28px;
    }
    .brand span { color: var(--orange); }
    h1 {
      font-size: clamp(36px, 7vw, 52px);
      letter-spacing: -0.06em;
      line-height: 1.05;
      margin: 0 0 12px;
    }
    .lede {
      color: var(--mid);
      line-height: 1.65;
      margin: 0 0 28px;
      font-size: 15px;
    }
    .panel {
      background: #fff;
      border: 1px solid var(--line);
      padding: 28px;
      box-shadow: 0 18px 50px #15181c0a;
    }
    .field { display: flex; flex-direction: column; gap: 7px; margin-bottom: 14px; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    label {
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-weight: 800;
    }
    input, select, textarea {
      width: 100%;
      border: 1px solid #d8d9d6;
      background: #f7f7f5;
      border-radius: 2px;
      padding: 13px;
      font: inherit;
      color: var(--ink);
      outline: none;
    }
    input:focus, select:focus, textarea:focus {
      border-color: var(--orange);
      box-shadow: 0 0 0 2px #ef654320;
    }
    textarea { min-height: 110px; resize: vertical; }
    .check {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      margin-bottom: 12px;
      font-size: 13px;
      line-height: 1.5;
      color: #575d62;
      font-weight: 500;
    }
    .check input { width: 17px; margin-top: 2px; flex: none; }
    .hp { position: absolute; left: -9999px; height: 0; overflow: hidden; }
    button[type="submit"] {
      width: 100%;
      border: 0;
      background: var(--orange);
      color: #fff;
      padding: 16px;
      font-weight: 800;
      font-size: 13px;
      letter-spacing: 0.03em;
      cursor: pointer;
    }
    button[type="submit"]:hover { background: #d75434; }
    button[type="submit"]:disabled { opacity: 0.65; cursor: wait; }
    .feedback {
      display: none;
      margin-top: 12px;
      padding: 12px 14px;
      font-size: 13px;
      line-height: 1.55;
    }
    .feedback.show { display: block; }
    .feedback.good { background: #e4f5e9; color: #166b40; }
    .feedback.bad { background: #fff0e7; color: #94471d; }
    .note {
      margin-top: 14px;
      font-size: 12px;
      color: #70737a;
      line-height: 1.5;
    }
    .home {
      display: inline-block;
      margin-top: 22px;
      font-size: 12px;
      font-weight: 700;
      color: var(--mid);
    }
    .home:hover { color: var(--orange); }
    @media (max-width: 560px) {
      .row { grid-template-columns: 1fr; }
      .wrap { margin-top: 28px; }
      .panel { padding: 20px; }
    }
  </style>
</head>
<body>
  <main class="wrap">
    <div class="brand">STORY<span>.</span>SITES™</div>
    <h1>Start your StorySite.</h1>
    <p class="lede">
      Submit an inquiry or project request. We will review it and follow up
      personally — no payment is required to send this form.
    </p>
    <div class="panel">
      <form id="contact-form" novalidate>
        <p class="hp" aria-hidden="true">
          <label>Do not fill this field <input name="bot-field" tabindex="-1" autocomplete="off" /></label>
        </p>
        <div class="row">
          <div class="field">
            <label for="full_name">Your name *</label>
            <input id="full_name" name="full_name" autocomplete="name" maxlength="150" required placeholder="Your full name" />
          </div>
          <div class="field">
            <label for="email">Email address *</label>
            <input id="email" name="email" type="email" autocomplete="email" maxlength="200" required placeholder="name@example.com" />
          </div>
        </div>
        <div class="row">
          <div class="field">
            <label for="phone">Phone (optional)</label>
            <input id="phone" name="phone" type="tel" autocomplete="tel" maxlength="35" placeholder="Your phone number" />
          </div>
          <div class="field">
            <label for="request_type">I'm interested in *</label>
            <select id="request_type" name="request_type" required>
              <option value="">Select one</option>
              <option value="General inquiry">Learning more / inquiry</option>
              <option value="Request a StorySite">Requesting a StorySite</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="service_type">StorySite type *</label>
          <select id="service_type" name="service_type" required>
            <option value="">Select a category</option>
            <option value="Personal StorySite">Personal StorySite</option>
            <option value="Business StorySite">Business StorySite</option>
          </select>
        </div>
        <div class="field">
          <label for="hosting_preference">Hosting preference</label>
          <select id="hosting_preference" name="hosting_preference">
            <option value="Not sure yet">Not sure yet</option>
            <option value="StorySites managed hosting">StorySites managed hosting</option>
            <option value="Self-hosting / HTML delivery">Self-hosting / HTML delivery</option>
          </select>
        </div>
        <div class="field">
          <label for="project_details">What would you like us to know? *</label>
          <textarea id="project_details" name="project_details" maxlength="4000" required placeholder="Tell us about your story, goals, timeline, or what you would like your site to accomplish."></textarea>
        </div>
        <input type="hidden" name="terms_version" value="${TERMS_VERSION}" />
        <label class="check">
          <input id="contact_consent" name="contact_consent" type="checkbox" value="yes" required />
          <span>I agree to be contacted about my inquiry. *</span>
        </label>
        <label class="check">
          <input id="terms_acknowledged" name="terms_acknowledged" type="checkbox" value="yes" required />
          <span>I understand this form is a request only. No purchase is authorized until I approve a final order. *</span>
        </label>
        <button type="submit" id="submit-btn">Send my request ↗</button>
        <div id="feedback" class="feedback" role="status" aria-live="polite"></div>
        <p class="note">
          This form is served by a Netlify Function at <code>/contact</code>.
          It does not depend on the Drop marketing homepage. Submissions go to
          the StorySites management portal via Supabase.
        </p>
      </form>
    </div>
    <a class="home" href="/">← Back to StorySites</a>
  </main>
  <script>
    (function () {
      var form = document.getElementById("contact-form");
      var feedback = document.getElementById("feedback");
      var btn = document.getElementById("submit-btn");

      function show(ok, message) {
        feedback.className = "feedback show " + (ok ? "good" : "bad");
        feedback.textContent = message;
      }

      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        feedback.className = "feedback";
        feedback.textContent = "";
        if (!form.reportValidity()) return;

        var data = new FormData(form);
        var payload = {
          full_name: String(data.get("full_name") || "").trim(),
          email: String(data.get("email") || "").trim(),
          phone: String(data.get("phone") || "").trim() || null,
          request_type: String(data.get("request_type") || "").trim(),
          service_type: String(data.get("service_type") || "").trim(),
          hosting_preference: String(data.get("hosting_preference") || "").trim() || null,
          project_details: String(data.get("project_details") || "").trim(),
          contact_consent: data.get("contact_consent") === "yes",
          terms_acknowledged: data.get("terms_acknowledged") === "yes",
          terms_version: String(data.get("terms_version") || ""),
          "bot-field": String(data.get("bot-field") || "")
        };

        btn.disabled = true;
        try {
          var bases = ["https://portal-experiment.netlify.app", ""];
          var saved = false;
          var lastMessage = "";
          for (var i = 0; i < bases.length; i++) {
            try {
              var res = await fetch(bases[i] + "/api/inquiries", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify(payload)
              });
              var body = await res.json().catch(function () { return {}; });
              if (res.ok && body.ok !== false) {
                saved = true;
                break;
              }
              lastMessage = body.message || ("Could not submit (HTTP " + res.status + ").");
            } catch (err) {
              lastMessage = "Network error — please try again.";
            }
          }
          if (!saved) {
            show(false, lastMessage || "Could not submit.");
            return;
          }
          form.reset();
          show(true, body.message || "Your request has been submitted. Thank you — we will review it and follow up.");
        } catch (err) {
          show(false, "Network error — please try again.");
        } finally {
          btn.disabled = false;
        }
      });
    })();
  </script>
</body>
</html>`;
}

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: { Allow: "GET, HEAD, OPTIONS" }, body: "" };
  }

  if (event.httpMethod !== "GET" && event.httpMethod !== "HEAD") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json", Allow: "GET, HEAD, OPTIONS" },
      body: JSON.stringify({ ok: false, message: "Method not allowed." }),
    };
  }

  const html = pageHtml();
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
    body: event.httpMethod === "HEAD" ? "" : html,
  };
}
