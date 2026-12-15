#!/usr/bin/env node
/**
 * Netlify build for storysite-entry when Git is connected.
 * Downloads the live Drop homepage and assets, then publishes those files
 * with this repo's redirects, pay pages, and contact wiring.
 * Does not replace Drop HTML with the Git stub in site/.
 */
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  cpSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";
import { patchDropContactForm } from "./drop-contact.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".netlify-keep-drop-publish");
const entryUrl = (
  process.env.STORYSITES_PUBLIC_URL || "https://storysite-entry.netlify.app"
).replace(/\/$/, "");

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function download(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${url} → HTTP ${res.status}`);
  mkdirSync(dirname(dest), { recursive: true });
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

function assetPaths(html) {
  const paths = new Set([
    "/",
    "/index.html",
    "/thank-you.html",
    "/favicon.ico",
    "/storysite-request-confirmed/",
  ]);
  const patterns = [
    /(?:href|src)=["'](\/[^"'#?]+)/gi,
    /url\(["']?(\/[^"')]+)["']?\)/gi,
  ];
  for (const pattern of patterns) {
    for (const match of html.matchAll(pattern)) {
      const path = match[1];
      if (path.startsWith("//") || path.startsWith("/.netlify/")) continue;
      paths.add(path);
    }
  }
  return [...paths];
}

async function main() {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const homeRes = await fetch(`${entryUrl}/`);
  if (!homeRes.ok) fail(`Could not download live Drop homepage: HTTP ${homeRes.status}`);
  let home = await homeRes.text();
  if (
    home.includes("marketing homepage is maintained via") ||
    home.includes("Netlify Drop</strong>")
  ) {
    fail(
      "Live homepage is the Git stub, not Drop. Publish the Drop deploy, then rebuild.",
    );
  }

  writeFileSync(join(outDir, "index.html"), home);
  for (const path of assetPaths(home)) {
    if (path === "/" || path === "/index.html") continue;
    const relative = path.replace(/^\//, "").replace(/\/$/, "");
    const dest = path.endsWith("/")
      ? join(outDir, relative, "index.html")
      : join(outDir, relative);
    try {
      await download(`${entryUrl}${path}`, dest);
    } catch (err) {
      console.warn(`Skip ${path}: ${err.message || err}`);
    }
  }

  const paySrc = join(root, "site/pay");
  if (existsSync(paySrc)) cpSync(paySrc, join(outDir, "pay"), { recursive: true });
  const apiConfig = join(root, "site/api-config.js");
  if (existsSync(apiConfig)) cpSync(apiConfig, join(outDir, "api-config.js"));
  const redirects = join(root, "site/_redirects");
  if (existsSync(redirects)) cpSync(redirects, join(outDir, "_redirects"));

  home = patchDropContactForm(readFileSync(join(outDir, "index.html"), "utf8"));
  writeFileSync(join(outDir, "index.html"), home);
  console.log(`Preserved Drop homepage from ${entryUrl} into ${outDir}`);
}

main().catch((err) => fail(err.stack || String(err)));
