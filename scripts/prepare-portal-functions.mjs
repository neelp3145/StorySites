#!/usr/bin/env node
/**
 * Copy Netlify Functions into the portal publish folder so portal-experiment
 * can host the backend. A Drop upload on storysite-entry cannot remove these.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const portal = join(root, "portal");
const functionsSrc = join(root, "netlify/functions");
const libSrc = join(root, "netlify/lib");
const paySrc = join(root, "site/pay");

if (!existsSync(functionsSrc) || !existsSync(libSrc)) {
  console.error("Missing netlify/functions or netlify/lib");
  process.exit(1);
}

rmSync(join(portal, "functions"), { recursive: true, force: true });
rmSync(join(portal, "lib"), { recursive: true, force: true });
rmSync(join(portal, "pay"), { recursive: true, force: true });
mkdirSync(portal, { recursive: true });
cpSync(functionsSrc, join(portal, "functions"), { recursive: true });
cpSync(libSrc, join(portal, "lib"), { recursive: true });
if (existsSync(paySrc)) {
  cpSync(paySrc, join(portal, "pay"), { recursive: true });
}
console.log("Prepared portal/functions, portal/lib, and portal/pay");
