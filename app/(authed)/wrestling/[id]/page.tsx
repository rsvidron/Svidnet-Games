import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronLeft, CalendarDays, Lock, Trophy } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import PredictionForm, { type FormQuestion } from "./prediction-form";
import ReactionBar from "./reactions";
import Comments, { type Comment } from "./comments";
import CopyLink from "./copy-link";
import { REACTION_EMOJIS } from "./constants";
import FormattedDateTime from "@/app/_components/FormattedDateTime";

export const dynamic = "force-dynamic";

type AnswerValue = string | string[] | null;

type RawQuestion = {
  id: string;
  question_text: string;
  question_type: "short_answer" | "multiple_choice" | "dropdown" | "checkbox";
  options: unknown;
  correct_answer: unknown;
  points: number | null;
  sort_order: number;
};

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idOrSlug } = await params;
  const supabase = await createClient();
  const user = await getUser();

  // Route param may be either the event UUID or its URL slug. UUIDs
  // match a strict 8-4-4-4-12 pattern; anything else is treated as a
  // slug lookup.
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    idOrSlug
  );
  const { data: event } = await supabase
    .from("wrestling_events")
    .select(
      "id, slug, title, description, image_url, event_date, lock_at, is_graded"
    )
    .eq(isUuid ? "id" : "slug", idOrSlug)
    .maybeSingle();
  if (!event) notFound();
  const id = event.id;

  const { data: questionsRaw } = await supabase
    .from("wrestling_questions")
    .select(
      "id, question_text, question_type, options, correct_answer, points, sort_order"
    )
    .eq("event_id", id)
    .order("sort_order", { ascending: true });

  const rawQuestions = (questionsRaw ?? []) as RawQuestion[];
  const formQuestions: FormQuestion[] = rawQuestions.map((q) => ({
    id: q.id,
    question_text: q.question_text,
    question_type: q.question_type,
    options: normalizeStringArray(q.options),
    points: q.points ?? 1,
  }));

  const locked = !!event.lock_at && new Date(event.lock_at) <= new Date();

  // Load this user's submission (if any) and its answers.
  let defaultAnswers: Record<string, AnswerValue> = {};
  let alreadySubmitted = false;
  let mySubmission: {
    id: string;
    score: number | null;
    max_score: number | null;
  } | null = null;
  let myAnswers: {
    question_id: string;
    answer_value: AnswerValue;
    is_correct: boolean | null;
    points_earned: number | null;
  }[] = [];

  if (user) {
    const { data: submission } = await supabase
      .from("wrestling_submissions")
      .select("id, score, max_score")
      .eq("event_id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (submission) {
      alreadySubmitted = true;
      mySubmission = submission;
      const { data: answers } = await supabase
        .from("wrestling_answers")
        .select("question_id, answer_value, is_correct, points_earned")
        .eq("submission_id", submission.id);
      myAnswers = (answers ?? []).map((a) => ({
        question_id: a.question_id,
        answer_value: normalizeAnswerValue(a.answer_value),
        is_correct: a.is_correct,
        points_earned: a.points_earned,
      }));
      defaultAnswers = Object.fromEntries(
        myAnswers.map((a) => [a.question_id, a.answer_value])
      );
    }
  }

  // Reactions: counts per emoji + which emojis the current user is on.
  const { data: reactionRows } = await supabase
    .from("wrestling_reactions")
    .select("emoji, user_id")
    .eq("event_id", id);
  const reactionCounts: Record<string, number> = {};
  for (const e of REACTION_EMOJIS) reactionCounts[e] = 0;
  const myReactions: string[] = [];
  for (const r of reactionRows ?? []) {
    if ((REACTION_EMOJIS as readonly string[]).includes(r.emoji)) {
      reactionCounts[r.emoji] = (reactionCounts[r.emoji] ?? 0) + 1;
      if (user && r.user_id === user.id) myReactions.push(r.emoji);
    }
  }

  // Comments: load with profile names.
  const { data: commentRows } = await supabase
    .from("wrestling_comments")
    .select("id, user_id, body, created_at")
    .eq("event_id", id)
    .order("created_at", { ascending: false });

  const commentUserIds = Array.from(
    new Set((commentRows ?? []).map((c) => c.user_id))
  );
  let commentProfilesMap = new Map<
    string,
    { display_name: string; avatar_url: string | null }
  >();
  if (commentUserIds.length > 0) {
    const { data: commentProfiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", commentUserIds);
    commentProfilesMap = new Map(
      (commentProfiles ?? []).map((p) => [
        p.id,
        { display_name: p.display_name, avatar_url: p.avatar_url },
      ])
    );
  }
  const comments: Comment[] = (commentRows ?? []).map((c) => {
    const p = commentProfilesMap.get(c.user_id);
    return {
      id: c.id,
      user_id: c.user_id,
      body: c.body,
      created_at: c.created_at,
      display_name: p?.display_name ?? "Someone",
      avatar_url: p?.avatar_url ?? null,
    };
  });

  // Is the current user an admin? Needed so admins can moderate comments.
  let viewerIsAdmin = false;
  if (user) {
    const { data: viewerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    viewerIsAdmin = viewerProfile?.role === "admin";
  }

  // For the leaderboard and picks comparison: pull every submission on
  // this event once the window is locked (RLS also enforces this). This
  // powers both the leaderboard and the "who picked what" chips on each
  // match.
  // user_id is nullable for imported Google-Form submissions; guest_name
  // carries the original submitter name so the leaderboard still reads
  // correctly until an admin remaps them to a real account.
  type LeaderboardRow = {
    user_id: string | null;
    score: number | null;
    max_score: number | null;
    display_name: string;
    avatar_url: string | null;
    is_guest: boolean;
  };
  let leaderboard: LeaderboardRow[] = [];
  let pickersByQuestion: Map<
    string,
    Map<
      string,
      {
        user_id: string | null;
        display_name: string;
        avatar_url: string | null;
      }[]
    >
  > = new Map();

  // Load the full picks dataset when ANY of these hold:
  //   - The event is locked (everyone can see per RLS)
  //   - The event is graded
  //   - The viewer has submitted their own picks (so showing them
  //     others' picks doesn't let them peek before committing)
  const canSeeConsensus = locked || event.is_graded || alreadySubmitted;
  if (canSeeConsensus) {
    const { data: subs } = await supabase
      .from("wrestling_submissions")
      .select("id, user_id, guest_name, score, max_score")
      .eq("event_id", id)
      .order("score", { ascending: false, nullsFirst: false });

    const userIds = (subs ?? [])
      .map((s) => s.user_id)
      .filter((u): u is string => !!u);
    let profileMap = new Map<
      string,
      { display_name: string; avatar_url: string | null }
    >();
    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", userIds);
      profileMap = new Map(
        (profiles ?? []).map((p) => [
          p.id,
          { display_name: p.display_name, avatar_url: p.avatar_url },
        ])
      );
    }

    leaderboard = (subs ?? []).map((s) => {
      const p = s.user_id ? profileMap.get(s.user_id) : null;
      return {
        user_id: s.user_id,
        score: s.score,
        max_score: s.max_score,
        display_name: p?.display_name ?? s.guest_name ?? "Someone",
        avatar_url: p?.avatar_url ?? null,
        is_guest: !s.user_id,
      };
    });

    // Load every answer across every submission, then group by question
    // and by the picked option value.
    const submissionIds = (subs ?? []).map((s) => s.id);
    if (submissionIds.length > 0) {
      const subUserMap = new Map(
        (subs ?? []).map((s) => [
          s.id,
          { user_id: s.user_id, guest_name: s.guest_name },
        ])
      );
      const { data: allAnswers } = await supabase
        .from("wrestling_answers")
        .select("submission_id, question_id, answer_value");
      for (const a of allAnswers ?? []) {
        if (!subUserMap.has(a.submission_id)) continue;
        const subInfo = subUserMap.get(a.submission_id)!;
        const profile = subInfo.user_id
          ? profileMap.get(subInfo.user_id)
          : null;
        const picker = {
          user_id: subInfo.user_id,
          display_name:
            profile?.display_name ?? subInfo.guest_name ?? "Someone",
          avatar_url: profile?.avatar_url ?? null,
        };

        // Each answer may be a single string (mc/dropdown/short) or an
        // array (checkbox); normalize to a list of keys.
        const raw = a.answer_value;
        const keys: string[] = Array.isArray(raw)
          ? raw.map(String)
          : raw === null || raw === undefined
            ? []
            : [String(raw)];

        let perOption = pickersByQuestion.get(a.question_id);
        if (!perOption) {
          perOption = new Map();
          pickersByQuestion.set(a.question_id, perOption);
        }
        for (const key of keys) {
          const list = perOption.get(key) ?? [];
          list.push(picker);
          perOption.set(key, list);
        }
      }
    }
  }

  return (
    <div className="space-y-8">
      <Link
        href="/wrestling"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        All events
      </Link>

      <PosterHero
        title={event.title}
        imageUrl={event.image_url}
        eventDate={event.event_date}
        lockAt={event.lock_at}
        locked={locked}
        isGraded={event.is_graded}
        description={event.description}
        slug={event.slug}
      />

      <ReactionBar
        eventId={event.id}
        initialCounts={reactionCounts}
        initialMine={myReactions}
      />

      {/* Picks: only show the pick form when the event is open AND not
          graded. Once grades are in, the form disappears in favour of the
          final card below. */}
      {!event.is_graded && !locked && (
        <section>
          <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
            <span className="inline-block w-1 h-5 bg-wrestling rounded-full" />
            Make your picks
          </h2>
          {formQuestions.length === 0 ? (
            <p className="text-fg-muted">
              No questions have been added to this event yet.
            </p>
          ) : (
            <PredictionForm
              eventId={event.id}
              questions={formQuestions}
              defaultAnswers={defaultAnswers}
              locked={false}
              alreadySubmitted={alreadySubmitted}
            />
          )}
        </section>
      )}

      {/* Leaderboard first once graded — gives the at-a-glance scoreboard
          before diving into the per-match detail below. */}
      {event.is_graded && (
        <Leaderboard
          leaderboard={leaderboard}
          currentUserId={user?.id ?? null}
        />
      )}

      {/* Final / consensus card: shown once the event is locked, graded,
          OR the viewer has already submitted picks (they've committed,
          so seeing others' picks is fair). Winners highlight only when
          graded; each option carries chips for the people who picked it,
          and your own pick is marked by a "You" chip. */}
      {canSeeConsensus && rawQuestions.length > 0 && (
        <FinalCard
          questions={rawQuestions}
          isGraded={event.is_graded}
          locked={locked}
          myAnswers={myAnswers}
          alreadySubmitted={alreadySubmitted}
          pickersByQuestion={pickersByQuestion}
          currentUserId={user?.id ?? null}
        />
      )}

      <Comments
        eventId={event.id}
        comments={comments}
        currentUserId={user?.id ?? null}
        canModerate={viewerIsAdmin}
      />
    </div>
  );
}

function PosterHero({
  title,
  imageUrl,
  eventDate,
  lockAt,
  locked,
  isGraded,
  description,
  slug,
}: {
  title: string;
  imageUrl: string | null;
  eventDate: string | null;
  lockAt: string | null;
  locked: boolean;
  isGraded: boolean;
  description: string | null;
  slug: string;
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl ring-1 ring-border bg-poster-fallback shadow-card">
      <div className="absolute top-3 right-3 z-10">
        <CopyLink slug={slug} />
      </div>
      <div className="relative aspect-[16/9] sm:aspect-[21/9]">
        {imageUrl && (
          <Image
            src={imageUrl}
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
            unoptimized
            priority
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/10" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10">
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-semibold tracking-tight leading-tight text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.8)]">
            {title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            {eventDate && (
              <span className="inline-flex items-center gap-1.5 text-white/85">
                <CalendarDays className="w-4 h-4" />
                <FormattedDateTime
                  iso={eventDate}
                  dateStyle="full"
                  timeStyle="short"
                />
              </span>
            )}
            {isGraded ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/95 text-black px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider">
                <Trophy className="w-3.5 h-3.5" />
                Graded
              </span>
            ) : locked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-wrestling px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
                <Lock className="w-3.5 h-3.5" />
                Locked
              </span>
            ) : lockAt ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-bg/70 text-white ring-1 ring-white/20 backdrop-blur px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5" />
                Locks{" "}
                <FormattedDateTime
                  iso={lockAt}
                  month="short"
                  day="numeric"
                  hour="numeric"
                  minute="2-digit"
                />
              </span>
            ) : null}
          </div>
          {description && (
            <p className="mt-3 max-w-2xl text-white/80 text-sm sm:text-base">
              {description}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

type Picker = {
  user_id: string | null;
  display_name: string;
  avatar_url: string | null;
};

const INITIALS_THRESHOLD = 4;

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function PickerChip({
  picker,
  isMe,
  isCorrect,
  compact,
}: {
  picker: Picker;
  isMe: boolean;
  isCorrect: boolean;
  compact: boolean;
}) {
  const label = isMe ? "You" : picker.display_name;
  const shown = compact && !isMe ? initialsOf(picker.display_name) : label;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ring-1 font-medium ${
        isMe
          ? "bg-wrestling/20 ring-wrestling/60 text-fg"
          : isCorrect
            ? "bg-gold/20 ring-gold/50 text-fg"
            : "bg-bg-muted ring-border text-fg-muted"
      }`}
      title={picker.display_name}
      aria-label={picker.display_name}
    >
      {picker.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={picker.avatar_url}
          alt=""
          className="w-4 h-4 rounded-full object-cover"
        />
      ) : (
        <span className="w-4 h-4 rounded-full bg-accent/20 text-accent text-[8px] font-bold inline-flex items-center justify-center">
          {picker.display_name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="max-w-[9rem] truncate">{shown}</span>
    </span>
  );
}

function FinalCard({
  questions,
  isGraded,
  locked,
  myAnswers,
  alreadySubmitted,
  pickersByQuestion,
  currentUserId,
}: {
  questions: RawQuestion[];
  isGraded: boolean;
  locked: boolean;
  myAnswers: {
    question_id: string;
    answer_value: AnswerValue;
  }[];
  alreadySubmitted: boolean;
  pickersByQuestion: Map<string, Map<string, Picker[]>>;
  currentUserId: string | null;
}) {
  const myPickByQ = new Map(myAnswers.map((a) => [a.question_id, a.answer_value]));
  const heading = isGraded
    ? "Final Card · Results"
    : locked
      ? "Final Card"
      : "Consensus So Far";
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
        <span className="inline-block w-1 h-5 bg-wrestling rounded-full" />
        {heading}
      </h2>
      <ol className="space-y-3">
        {questions.map((q, i) => {
          const options = normalizeStringArray(q.options) ?? [];
          const correct = normalizeAnswerValue(q.correct_answer);
          const myPick = myPickByQ.get(q.id) ?? null;
          return (
            <li key={q.id} className="card p-5"
            >
              <div className="text-[10px] uppercase tracking-wider text-fg-muted font-medium">
                Match {i + 1} · {q.points ?? 1} pt
                {(q.points ?? 1) === 1 ? "" : "s"}
              </div>
              <div className="mt-1 font-semibold text-base">
                {q.question_text}
              </div>

              {options.length > 0 ? (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-sm">
                  {options.map((opt) => {
                    const isWinner =
                      isGraded &&
                      (Array.isArray(correct)
                        ? correct.includes(opt)
                        : correct === opt);
                    const pickers =
                      pickersByQuestion.get(q.id)?.get(opt) ?? [];
                    return (
                      <li
                        key={opt}
                        className={`rounded-xl px-3 py-2.5 ring-1 transition-colors ${
                          isWinner
                            ? "bg-gold/15 ring-gold/60 text-fg"
                            : "bg-bg ring-border text-fg-muted"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isWinner && (
                            <Trophy className="w-3.5 h-3.5 text-gold shrink-0" />
                          )}
                          <span className="flex-1 font-medium">{opt}</span>
                        </div>
                        {pickers.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {pickers.map((p) => (
                              <PickerChip
                                key={p.user_id}
                                picker={p}
                                isMe={p.user_id === currentUserId}
                                isCorrect={isWinner}
                                compact={pickers.length > INITIALS_THRESHOLD}
                              />
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                isGraded &&
                correct !== null && (
                  <div className="mt-3 rounded-xl bg-gold/15 px-3 py-2 ring-1 ring-gold/60 text-sm">
                    <div className="text-[10px] uppercase tracking-wider text-gold font-semibold">
                      Winner
                    </div>
                    <div className="mt-0.5 font-medium">{renderAnswer(correct)}</div>
                  </div>
                )
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Leaderboard({
  leaderboard,
  currentUserId,
}: {
  leaderboard: {
    user_id: string | null;
    score: number | null;
    max_score: number | null;
    display_name: string;
    avatar_url: string | null;
    is_guest: boolean;
  }[];
  currentUserId: string | null;
}) {
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
        <span className="inline-block w-1 h-5 bg-wrestling rounded-full" />
        Leaderboard
      </h2>
      {leaderboard.length === 0 ? (
        <p className="text-fg-muted text-sm">No submissions.</p>
      ) : (
        <ol className="card divide-y divide-border overflow-hidden">
          {leaderboard.map((row, i) => {
            const isMe = currentUserId && row.user_id === currentUserId;
            const rank = i + 1;
            return (
              <li
                // Guests have no user_id, so rank + name keeps them unique.
                key={row.user_id ?? `guest:${row.display_name}:${rank}`}
                className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                  isMe ? "bg-wrestling/10" : ""
                }`}
              >
                <div
                  className={`text-xl font-bold w-8 shrink-0 text-center tabular-nums ${
                    rank === 1
                      ? "text-gold"
                      : rank <= 3
                        ? "text-fg"
                        : "text-fg-muted"
                  }`}
                >
                  {rank}
                </div>
                {row.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={row.avatar_url}
                    alt=""
                    className="w-8 h-8 rounded-full ring-1 ring-border object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-accent/15 ring-1 ring-border flex items-center justify-center text-accent text-xs font-semibold">
                    {row.display_name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="truncate font-medium text-sm">
                    {row.display_name}
                    {isMe && (
                      <span className="ml-2 text-[10px] uppercase tracking-wider text-wrestling font-semibold">
                        You
                      </span>
                    )}
                    {row.is_guest && (
                      <span
                        className="ml-2 text-[10px] uppercase tracking-wider text-fg-muted font-semibold"
                        title="Imported Google-Form submission — not yet linked to a Svidnet account"
                      >
                        Guest
                      </span>
                    )}
                  </div>
                </div>
                <div className="font-semibold text-base tabular-nums">
                  {row.score ?? 0}
                  <span className="text-fg-muted text-sm font-normal">
                    {" "}
                    / {row.max_score ?? 0}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function normalizeStringArray(raw: unknown): string[] | null {
  if (raw === null || raw === undefined) return null;
  if (Array.isArray(raw)) return raw.map((v) => String(v));
  return null;
}

function normalizeAnswerValue(raw: unknown): AnswerValue {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw.map((v) => String(v));
  return null;
}

function renderAnswer(v: AnswerValue): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
}
