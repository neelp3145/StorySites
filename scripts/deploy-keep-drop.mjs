#!/usr/bin/env node
/**
 * Deploy Netlify Functions (+ /contact wiring) while keeping the current
 * production Drop HTML intact.
 *
 * Does NOT store Drop HTML in Git. It downloads the live production files,
 * overlays site/pay + site/_redirects, and deploys with netlify/functions.
 *
 * Usage:
 *   NETLIFY_AUTH_TOKEN=... NETLIFY_SITE_ID=... npm run deploy:keep-drop
 *
 * Or after `npx netlify link` (token from netlify CLI login):
 *   npm run deploy:keep-drop
 *
 * If a Git publish already replaced Drop, restore the Drop deploy in the
 * Netlify UI first, then run this script.
 */
import { spawnSync } from "node:child_process";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  cpSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".netlify-keep-drop-publish");
const entryUrl = (
  process.env.STORYSITES_PUBLIC_URL || "https://storysite-entry.netlify.app"
).replace(/\/$/, "");

function fail(message) {
  console.error(message);
  process.exit(1);
}

/**
 * Point the Drop #contact form at POST /api/inquiries (JSON).
 * Keeps Drop markup/layout; replaces whichever submit handler the current Drop uses.
 */
function patchDropContactForm(html) {
  const marker = "const form=byId('story-form'),feedback=byId('form-feedback');";
  if (!html.includes(marker)) {
    console.warn(
      "Warning: story-form submit handler not found; leaving index.html submit JS unchanged.",
    );
    return html;
  }

  const replacement = `const form=byId('story-form'),feedback=byId('form-feedback');
form.addEventListener('submit',async function(e){e.preventDefault();feedback.className='feedback';feedback.textContent='';if(!form.reportValidity())return;const button=byId('submit-btn');if(location.protocol==='file:'){feedback.className='feedback bad show';feedback.textContent='This file is being opened locally. Deploy to Netlify to test submissions.';return}button.disabled=true;button.firstElementChild.textContent='Sending…';try{const data=new FormData(form);const payload={full_name:String(data.get('full_name')||'').trim(),email:String(data.get('email')||'').trim(),phone:String(data.get('phone')||'').trim()||null,request_type:String(data.get('request_type')||'').trim(),service_type:String(data.get('service_type')||'').trim(),hosting_preference:String(data.get('hosting_preference')||'').trim()||null,project_details:String(data.get('project_details')||'').trim(),contact_consent:data.get('contact_consent')==='yes',terms_acknowledged:data.get('terms_acknowledged')==='yes',terms_version:String(data.get('terms_version')||''),quote_displayed:String(data.get('quote_displayed')||'')||null,'bot-field':String(data.get('bot-field')||'')};const response=await fetch('/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload)});const body=await response.json().catch(function(){return{}});if(!response.ok||body.ok===false)throw Error(body.message||('HTTP '+response.status));form.reset();location.assign('/storysite-request-confirmed/');}catch(err){feedback.className='feedback bad show';feedback.textContent=(err&&err.message)?err.message:'Your request could not be confirmed. Please try again.';}finally{button.disabled=false;button.firstElementChild.textContent='Send my request'}});
window.addEventListener('pageshow',function(){const button=byId('submit-btn');button.disabled=false;button.firstElementChild.textContent='Send my request'});`;

  const start = html.indexOf(marker);
  const nextBlock = html.indexOf(
    "// Opening an example never navigates the host page",
    start,
  );
  if (start < 0 || nextBlock < 0) {
    console.warn(
      "Warning: could not locate full story-form listener; leaving submit JS unchanged.",
    );
    return html;
  }

  let patched =
    html.slice(0, start) + replacement + "\n\n" + html.slice(nextBlock);

  // Keep the Drop form action. After keep-drop, native POSTs to
  // /storysite-request-confirmed/ or /thank-you are handled by
  // thank-you-intake, which saves then shows the confirmation page.
  return patched;
}

async function api(path, token) {
  const res = await fetch(`https://api.netlify.com/api/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    fail(`Netlify API ${path} → HTTP ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

async function download(url, dest) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Download failed ${url} → HTTP ${res.status}`);
  }
  mkdirSync(dirname(dest), { recursive: true });
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

function isPublicDropFile(path) {
  const p = String(path || "");
  if (!p.startsWith("/") || p.includes("..")) return false;
  // Netlify lists deploy metadata that is not a public Drop asset.
  if (
    p === "/netlify.toml" ||
    p === "/package.json" ||
    p === "/package-lock.json" ||
    p.startsWith("/.netlify/") ||
    p.startsWith("/netlify/")
  ) {
    return false;
  }
  return true;
}

function run(cmd, args) {
  const result = spawnSync(cmd, args, { cwd: root, stdio: "inherit", shell: false });
  if (result.status !== 0) {
    fail(`Command failed: ${cmd} ${args.join(" ")}`);
  }
}

function tokenFromCliConfig(configPath) {
  if (!existsSync(configPath)) return null;
  try {
    const cfg = JSON.parse(readFileSync(configPath, "utf8"));
    const users = cfg.users || {};
    const preferredId = cfg.userId;
    const preferred = preferredId ? users[preferredId] : null;
    const user = preferred || Object.values(users)[0];
    return user?.auth?.token || user?.token || null;
  } catch {
    return null;
  }
}

function resolveToken() {
  if (process.env.NETLIFY_AUTH_TOKEN) return process.env.NETLIFY_AUTH_TOKEN;
  // Creating a PAT in the Netlify UI does not set this automatically.
  // `npx netlify login` stores the CLI token in OS-specific config files.
  const home = process.env.HOME || "";
  const configPaths = [
    process.env.XDG_CONFIG_HOME
      ? join(process.env.XDG_CONFIG_HOME, "netlify/config.json")
      : null,
    join(home, ".config/netlify/config.json"), // Linux
    join(home, "Library/Preferences/netlify/config.json"), // macOS
  ].filter(Boolean);
  for (const configPath of configPaths) {
    const token = tokenFromCliConfig(configPath);
    if (token) return token;
  }
  return null;
}

function resolveSiteId() {
  if (process.env.NETLIFY_SITE_ID) return process.env.NETLIFY_SITE_ID;
  const statePath = join(root, ".netlify/state.json");
  if (existsSync(statePath)) {
    try {
      const state = JSON.parse(readFileSync(statePath, "utf8"));
      if (state.siteId) return state.siteId;
    } catch {
      // ignore
    }
  }
  return null;
}

async function main() {
  const token = resolveToken();
  const siteId = resolveSiteId();
  if (!token) {
    fail(
      "Missing Netlify auth. Creating a token in the dashboard is not enough unless you export it.\n" +
        "On this machine run one of:\n" +
        "  export NETLIFY_AUTH_TOKEN='your-personal-access-token'\n" +
        "  npm run deploy:keep-drop\n" +
        "or rely on `npx netlify login` (CLI config on macOS is ~/Library/Preferences/netlify/config.json).",
    );
  }
  if (!siteId) {
    fail(
      "Missing NETLIFY_SITE_ID (or run `npx netlify link` in this repo first).",
    );
  }

  console.log("Fetching production file list from Netlify…");
  const files = await api(`/sites/${siteId}/files`, token);
  if (!Array.isArray(files) || files.length === 0) {
    fail(
      "No production files found. Publish your Netlify Drop deploy first, then re-run.",
    );
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  console.log(`Downloading ${files.length} live file(s) from ${entryUrl}…`);
  for (const file of files) {
    const path = String(file.path || "");
    if (!isPublicDropFile(path)) {
      console.warn(`Skip non-public file ${path || "(empty path)"}`);
      continue;
    }
    const dest = join(outDir, path.slice(1));
    const url = `${entryUrl}${path}`;
    try {
      await download(url, dest);
    } catch (err) {
      console.warn(`Skip ${path}: ${err.message || err}`);
    }
  }

  // Overlay repo pay pages + redirects + api-config (never a Drop HTML copy from Git)
  const paySrc = join(root, "site/pay");
  if (existsSync(paySrc)) {
    cpSync(paySrc, join(outDir, "pay"), { recursive: true });
  }
  const apiConfig = join(root, "site/api-config.js");
  if (existsSync(apiConfig)) {
    cpSync(apiConfig, join(outDir, "api-config.js"));
  }
  const redirects = join(root, "site/_redirects");
  if (existsSync(redirects)) {
    cpSync(redirects, join(outDir, "_redirects"));
  }

  // Sanity: homepage should exist (from Drop)
  if (!existsSync(join(outDir, "index.html"))) {
    fail(
      "Live site has no index.html after download. Restore your Drop deploy in Netlify, then re-run.",
    );
  }

  // Guard: refuse if homepage looks like our Git stub
  let home = readFileSync(join(outDir, "index.html"), "utf8");
  if (
    home.includes("marketing homepage is maintained via") ||
    home.includes("Netlify Drop</strong>")
  ) {
    fail(
      "Live homepage looks like the Git stub, not Drop. In Netlify → Deploys, publish your Drop deploy, then re-run.",
    );
  }

  // Wire #contact without redesigning Drop.
  // Current Drop POSTs to /storysite-request-confirmed/ and shows success even when nothing is saved.
  home = patchDropContactForm(home);
  writeFileSync(join(outDir, "index.html"), home);

  writeFileSync(
    join(outDir, ".keep-drop-deploy.json"),
    JSON.stringify(
      {
        preservedFrom: entryUrl,
        fileCount: files.length,
        contactWiredTo: "/api/inquiries",
        at: new Date().toISOString(),
      },
      null,
      2,
    ),
  );

  console.log("Deploying preserved Drop HTML + functions (including /contact)…");
  run("npx", [
    "--yes",
    "netlify-cli",
    "deploy",
    "--prod",
    "--no-build",
    "--dir",
    relative(root, outDir),
    "--functions",
    "netlify/functions",
    "--message",
    "keep-drop + #contact→/api/inquiries + /contact function",
  ]);

  console.log("Done. Verify:");
  console.log(`  ${entryUrl}/#contact  (Drop form → /api/inquiries → portal)`);
  console.log(`  ${entryUrl}/contact   (Function form → /api/inquiries → portal)`);
}

main().catch((err) => fail(err.stack || String(err)));
