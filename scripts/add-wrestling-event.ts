#!/usr/bin/env node
/**
 * Add a wrestling PLE to Svidnet from a JSON card file.
 *
 *   npm run add-event -- path/to/card.json
 *
 * Reads:
 *   - ADMIN_API_TOKEN (required): bearer token the server expects
 *   - SVIDNET_SITE_URL (optional): defaults to the Railway production URL
 *
 * The JSON file is the exact body POST /api/admin/wrestling/events takes,
 * so what works in curl works here. See docs/admin-api.md for the schema.
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const DEFAULT_SITE = "https://svidnet-games-production.up.railway.app";

function die(msg: string, code = 1): never {
  console.error(`✖ ${msg}`);
  process.exit(code);
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    die(
      "Usage: npm run add-event -- <card.json>\n" +
        "       See scripts/sample-card.json for the payload shape."
    );
  }

  const token = process.env.ADMIN_API_TOKEN;
  if (!token) {
    die(
      "ADMIN_API_TOKEN is not set. Export it first, e.g.\n" +
        "  (PowerShell) $env:ADMIN_API_TOKEN = '…'\n" +
        "  (bash)       export ADMIN_API_TOKEN='…'"
    );
  }

  const site = (process.env.SVIDNET_SITE_URL ?? DEFAULT_SITE).replace(
    /\/+$/,
    ""
  );
  const url = `${site}/api/admin/wrestling/events`;

  let body: string;
  try {
    body = await readFile(resolve(file), "utf8");
    JSON.parse(body); // validate shape locally before POSTing
  } catch (e) {
    die(`Could not read JSON from ${file}: ${(e as Error).message}`);
  }

  console.log(`→ POST ${url}`);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body,
  });

  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text };
  }

  if (!res.ok) {
    console.error(`✖ HTTP ${res.status}`);
    console.error(JSON.stringify(parsed, null, 2));
    process.exit(1);
  }

  const data = parsed as {
    event_id?: string;
    admin_url?: string | null;
    public_url?: string | null;
    question_count?: number;
  };

  console.log(`✓ Added ${data.question_count ?? "?"} matches.`);
  console.log(`  event_id   ${data.event_id}`);
  if (data.public_url) console.log(`  public     ${data.public_url}`);
  else console.log(`  public     ${site}/wrestling/${data.event_id}`);
  if (data.admin_url) console.log(`  admin      ${data.admin_url}`);
  else console.log(`  admin      ${site}/admin/wrestling/${data.event_id}`);
}

main().catch((e) => die(e instanceof Error ? e.message : String(e)));
