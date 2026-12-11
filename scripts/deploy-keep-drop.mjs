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
    fail(`Download failed ${url} → HTTP ${res.status}`);
  }
  mkdirSync(dirname(dest), { recursive: true });
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

function run(cmd, args) {
  const result = spawnSync(cmd, args, { cwd: root, stdio: "inherit", shell: false });
  if (result.status !== 0) {
    fail(`Command failed: ${cmd} ${args.join(" ")}`);
  }
}

function resolveToken() {
  if (process.env.NETLIFY_AUTH_TOKEN) return process.env.NETLIFY_AUTH_TOKEN;
  // Fall back to Netlify CLI config if present
  const configPath = join(
    process.env.HOME || "",
    ".config/netlify/config.json",
  );
  if (existsSync(configPath)) {
    try {
      const cfg = JSON.parse(readFileSync(configPath, "utf8"));
      const users = cfg.users || {};
      const user = Object.values(users)[0];
      if (user?.auth?.token) return user.auth.token;
    } catch {
      // ignore
    }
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
      "Missing NETLIFY_AUTH_TOKEN (or netlify CLI login). Refusing to deploy.",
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
    if (!path.startsWith("/") || path.includes("..")) continue;
    // Skip prior Git stub if somehow still listed alone — still download all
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
  const home = readFileSync(join(outDir, "index.html"), "utf8");
  if (
    home.includes("marketing homepage is maintained via") ||
    home.includes("Netlify Drop</strong>")
  ) {
    fail(
      "Live homepage looks like the Git stub, not Drop. In Netlify → Deploys, publish your Drop deploy, then re-run.",
    );
  }

  writeFileSync(
    join(outDir, ".keep-drop-deploy.json"),
    JSON.stringify(
      {
        preservedFrom: entryUrl,
        fileCount: files.length,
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
    "keep-drop + /contact function",
  ]);

  console.log("Done. Verify:");
  console.log(`  ${entryUrl}/          (Drop homepage)`);
  console.log(`  ${entryUrl}/contact   (Function form → /api/inquiries → portal)`);
}

main().catch((err) => fail(err.stack || String(err)));
