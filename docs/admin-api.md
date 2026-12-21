# Admin ingest API

Built to be driven by an AI (or a one-off script / Claude skill / MCP tool),
not by a browser. One HTTP call = a whole event ready to pick / grade.

## Setup

In Railway → Variables, set (once):

- `ADMIN_API_TOKEN` — any long random string. Treat as a password.
- `SUPABASE_SERVICE_ROLE_KEY` — already set if the app was deployed from
  `.env.example`.
- `NEXT_PUBLIC_SITE_URL` — e.g. `https://svidnet-games-production.up.railway.app`
  (only used so the response can return clickable admin/public URLs).

Redeploy after adding them.

## Endpoint

```
POST /api/admin/wrestling/events
Authorization: Bearer <ADMIN_API_TOKEN>
Content-Type: application/json
```

### Body

```json
{
  "title":        "WrestlePalooza 2026",
  "description":  "WWE Premium Live Event · RAC Arena, Perth · December 12, 2026.",
  "image_url":    null,
  "event_date":   "2026-12-12T00:00:00Z",
  "lock_at":      "2026-12-12T00:00:00Z",
  "is_graded":    true,
  "replace_if_title_exists": true,
  "questions": [
    {
      "question_text": "Undisputed WWE Championship: Sami Zayn (c) vs. Kevin Owens",
      "question_type": "multiple_choice",
      "options":       ["Sami Zayn", "Kevin Owens"],
      "correct_answer":"Sami Zayn",
      "points":        1
    },
    …
  ]
}
```

Rules:

- `question_type` is one of `multiple_choice`, `dropdown`, `checkbox`,
  `short_answer`. The first three need ≥ 2 `options`.
- `correct_answer` is a string for single-answer types, an array of strings
  for `checkbox`, or `null` / omitted for ungraded questions.
- `points` defaults to `1`.
- `is_graded: true` means the event is already resolved — submissions are
  scored immediately. Leave it `false` to accept picks and grade later from
  `/admin/wrestling/[id]`.
- `replace_if_title_exists: true` wipes any existing event with the same
  title (and its questions, submissions, answers — cascade), then creates
  the new one. Safe for idempotent re-runs. Default is `false`.

### Response

Success:

```json
{
  "ok": true,
  "event_id": "…uuid…",
  "admin_url": "https://…/admin/wrestling/<id>",
  "public_url": "https://…/wrestling/<id>",
  "question_count": 5
}
```

Failure: HTTP 400 / 401 / 500 with `{ "ok": false, "error": "…" }` and
(for 400) a `details` field with per-field Zod errors.

## Posting results after an event

Once a PLE actually airs, call this to write per-match winners, re-score
every submission, and flip the event to `is_graded`.

```
POST /api/admin/wrestling/events/<event_id>/results
Authorization: Bearer <ADMIN_API_TOKEN>
Content-Type: application/json
```

Body:

```json
{
  "winners": {
    "Undisputed WWE Championship: Sami Zayn (c) vs. Kevin Owens": "Sami Zayn",
    "Intercontinental Championship: Ethan Page (c) vs. Chad Gable": "Chad Gable",
    "Demon Rules Match: \"The Demon\" Finn Bálor vs. GUNTHER": "Finn Bálor"
  },
  "mark_graded": true
}
```

Rules:

- Keys of `winners` are either the question's uuid **or** its exact
  `question_text`. Text is the friendlier option for an AI-authored call.
- Values are strings for single-answer types or arrays of strings for
  `checkbox`.
- Questions not named in `winners` keep whatever `correct_answer` they
  already had (which may be `null`). `mark_graded: false` writes the
  answers and re-scores without flipping the event to graded.
- The response reports `questions_graded`, `questions_total`,
  `unknown_winners` (keys that didn't match anything), and
  `submissions_rescored`.

## Usage

### curl

```bash
curl -X POST "$SITE/api/admin/wrestling/events" \
  -H "Authorization: Bearer $ADMIN_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary @wrestlepalooza-2026.json
```

### As a Claude skill / MCP tool

A one-tool skill is enough:

```yaml
# .claude/skills/add-wrestling-event.yaml
name: add-wrestling-event
description: Add a WWE / wrestling PLE card to Svidnet in one shot.
arguments:
  title: { type: string, required: true }
  description: { type: string }
  event_date: { type: string, description: "ISO-8601" }
  lock_at: { type: string, description: "ISO-8601" }
  is_graded: { type: boolean, default: true }
  replace_if_title_exists: { type: boolean, default: true }
  questions:
    type: array
    required: true
    items:
      type: object
      properties:
        question_text: { type: string, required: true }
        options: { type: array, items: { type: string } }
        correct_answer: { type: string }
        points: { type: integer, default: 1 }

# At run time the skill POSTs the payload to
# https://svidnet-games-production.up.railway.app/api/admin/wrestling/events
# with Authorization: Bearer $ADMIN_API_TOKEN, and shows the admin_url it
# returns.
```

The payload for a whole card is small enough that an AI can author it
directly from a web search of the event's results.
