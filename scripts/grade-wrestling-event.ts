#!/usr/bin/env node
/**
 * Post results to a wrestling PLE on Svidnet.
 *
 *   npm run grade-event -- <event_id> path/to/results.json
 *
 * Reads:
 *   - ADMIN_API_TOKEN (required)
 *   - SVIDNET_SITE_URL (optional, defaults to the Railway production URL)
 *
 * results.json shape:
 *   {
 *     "winners": {
 *       "<question_text_or_id>": "<winner_string>" | ["<winner1>", ...]
 *     },
 *     "mark_graded": true
 *   }
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const DEFAULT_SITE = "https://svidnet-games-production.up.railway.app";

function die(msg: string, code = 1): never {
  console.error(`✖ ${msg}`);
  process.exit(code);
}

async function main() {
  const [, , eventId, file] = process.argv;
  if (!eventId || !file) {
    die(
      "Usage: npm run grade-event -- <event_id> <results.json>\n" +
        "       See scripts/sample-results.json for the payload shape."
    );
  }
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) {
    die(`"${eventId}" doesn't look like a UUID.`);
  }

  const token = process.env.ADMIN_API_TOKEN;
  if (!token) die("ADMIN_API_TOKEN is not set.");

  const site = (process.env.SVIDNET_SITE_URL ?? DEFAULT_SITE).replace(
    /\/+$/,
    ""
  );
  const url = `${site}/api/admin/wrestling/events/${eventId}/results`;

  let body: string;
  try {
    body = await readFile(resolve(file), "utf8");
    JSON.parse(body);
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

  const d = parsed as {
    questions_graded?: number;
    questions_total?: number;
    unknown_winners?: string[];
    submissions_rescored?: number;
    max_score?: number;
    is_graded?: boolean;
    public_url?: string | null;
  };
  console.log(
    `✓ Graded ${d.questions_graded ?? "?"} / ${d.questions_total ?? "?"} questions, ` +
      `re-scored ${d.submissions_rescored ?? 0} submissions (max ${d.max_score ?? 0}).`
  );
  if (d.is_graded) console.log(`  Event marked as graded.`);
  if (d.unknown_winners?.length) {
    console.warn(
      `! Keys that matched no question: ${JSON.stringify(d.unknown_winners)}`
    );
  }
  if (d.public_url) console.log(`  public ${d.public_url}`);
  else console.log(`  public ${site}/wrestling/${eventId}`);
}

main().catch((e) => die(e instanceof Error ? e.message : String(e)));
