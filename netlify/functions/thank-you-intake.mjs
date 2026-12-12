/**
 * Current Drop #contact posts natively to /thank-you.
 * GET keeps the Drop thank-you page. POST saves the inquiry, then redirects.
 */
import { handler as inquiriesHandler } from "./inquiries.mjs";

function decodeBody(event) {
  if (!event?.body) return event;
  if (!event.isBase64Encoded) return event;
  return {
    ...event,
    body: Buffer.from(event.body, "base64").toString("utf8"),
    isBase64Encoded: false,
  };
}

function errorPage(message) {
  const safe = String(message || "Could not save your request.")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Request not saved | StorySites</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f6f2;color:#111317;font-family:Arial,Helvetica,sans-serif}
    main{width:min(560px,calc(100% - 40px));background:#fff;border:1px solid #dddcd7;border-top:4px solid #ef6543;padding:36px}
    h1{margin:0 0 12px;letter-spacing:-.04em}
    p{line-height:1.6;color:#555a62}
    a{color:#bf482d;font-weight:700}
  </style>
</head>
<body>
  <main>
    <h1>Your request was not saved.</h1>
    <p>${safe}</p>
    <p><a href="/#contact">Back to the contact form</a></p>
  </main>
</body>
</html>`;
}

export async function handler(event) {
  const method = event.httpMethod || "GET";

  if (method === "GET" || method === "HEAD") {
    return {
      statusCode: 302,
      headers: {
        Location: "/thank-you.html",
        "Cache-Control": "no-store",
      },
      body: "",
    };
  }

  if (method !== "POST") {
    return {
      statusCode: 405,
      headers: { Allow: "GET, HEAD, POST", "Content-Type": "text/plain" },
      body: "Method not allowed.",
    };
  }

  const result = await inquiriesHandler(decodeBody(event));
  let payload = {};
  try {
    payload = JSON.parse(result.body || "{}");
  } catch {
    payload = {};
  }

  if (result.statusCode >= 200 && result.statusCode < 300 && payload.ok !== false) {
    return {
      statusCode: 303,
      headers: {
        Location: "/thank-you.html",
        "Cache-Control": "no-store",
      },
      body: "",
    };
  }

  return {
    statusCode: result.statusCode || 500,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
    body: errorPage(payload.message || "Please go back and try again."),
  };
}
