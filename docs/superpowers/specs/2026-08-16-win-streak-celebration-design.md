# Win Streak Celebration — Design

## Goal
Add a motivational celebration when a user completes a fast, driven by their
current win streak. Every completion shows a small reward; milestone streaks
show a bigger one. This surfaces the streak the app already tracks
(`getCurrentStreak`) at the emotional high point — the moment a fast finishes —
instead of leaving it as a passive number on the stats page.

## Scope
- **In:** celebration UI on fast completion, server-computed streak returned
  from the completion actions, one new pure helper, one new display component.
- **Out:** no changes to how streaks are counted, no new streak/achievements
  page, no forgiveness/freeze mechanic, no notifications, no persistence of
  "which milestones were celebrated" (a milestone celebrates each time it is hit).

## Streak rules (unchanged)
Strict, exactly as `getCurrentStreak` already behaves: each `completed` fast is
+1; any `missed` fast resets the streak to 0; the count only holds if the most
recent fast is within ~1 calendar day. No math changes.

## Trigger boundary
Celebration fires **only** on the client completion paths that write `completed`:
- `handleConfirm` in `DashboardClient` — user taps stop **at/after** target
  (`updateFastingLog` resolves to `completed`). A stop before target is
  `missed`/`discard` → no celebration.
- `handleTargetReached` in `DashboardClient` — timer auto-completes at target
  (`completeFastingLogAtTarget`).

Nothing fires on the cron `missed` sweep. A missed fast silently resets the
streak; the next completion after a reset simply celebrates "1 day streak".

## New logic: `getStreakCelebration`
One pure function in `lib/fasting.ts`, beside `getCurrentStreak`. Milestone list
is hardcoded.

```ts
const STREAK_MILESTONES = [7, 14, 30, 60, 100]

export function getStreakCelebration(
  streak: number
): { tier: 'toast' | 'milestone'; streak: number } {
  const isMilestone =
    STREAK_MILESTONES.includes(streak) || (streak > 100 && streak % 100 === 0)
  return { tier: isMilestone ? 'milestone' : 'toast', streak }
}
```

- `streak <= 0` → still returns `{ tier: 'toast', streak }`; the caller does not
  render a celebration for a non-positive streak (see UI). Keeping the helper
  total (no throw) keeps it trivially testable.
- Every positive non-milestone streak → `toast`.
- 7, 14, 30, 60, 100, then every multiple of 100 (200, 300, …) → `milestone`.

## Server change: return the streak from completion actions
The dashboard only receives `initialProfile` — it does **not** have the logs, so
it cannot count the streak client-side. The completion actions already hold DB
access and run on server time (the app's "never trust the client clock" rule),
so they compute the streak and return it.

Both actions in `app/actions/fasting.ts`:

- `updateFastingLog` — after the update, **only when `status === 'completed'`**,
  fetch the user's fasting logs and compute the streak; return it. When the
  derived status is `missed`, return `{ success: true }` with no streak.
- `completeFastingLogAtTarget` — after a successful update, always compute and
  return the streak (this path is always `completed`).

Return shape (extends the existing `{ success, error }` convention):

```ts
{ success: true, streak?: number }        // streak present only on a completed fast
{ error: string }                          // unchanged failure shape
```

Streak computation inside the action:
```ts
const { data: logs } = await supabase
  .from('fasting_logs')
  .select('start_time, status, phase')
  .eq('user_id', user.id)
const streak = getCurrentStreak(logs ?? [], new Date(), 'fasting')
```
`getCurrentStreak` already filters to `phase = 'fasting'`, so eating windows do
not count. This runs after the completing row is written, so the just-finished
fast is included.

Note: `completeFastingLogAtTarget` currently returns `{ error }` on failure
without `success: false`; leave that as-is (callers check `result.success`).
Only the success branch gains `streak`.

## Display: `StreakCelebration` component
Dependency-free (no toast library is installed). A new client component rendered
inside `DashboardClient`, driven by a piece of state holding the current
celebration (or `null`).

- On a completed fast, the handler sets celebration state from
  `getStreakCelebration(streak)` — **only if `streak > 0`**.
- `tier: 'toast'` → small banner, e.g. `🔥 5 day streak!`, auto-dismisses after
  ~3s (setTimeout, cleared on unmount / re-trigger).
- `tier: 'milestone'` → full-screen 🔥 moment (e.g. `🔥 30 day streak!` with a
  larger treatment), dismissed by tap; may still auto-dismiss on a timer as a
  fallback.
- Styling matches the existing dashboard/overlay style (plain React + CSS/utility
  classes already used in the project). Reuses the app's existing
  overlay/confirm patterns rather than introducing a new UI paradigm.

### Data flow
```
user taps stop at/after target      timer reaches target
        │                                   │
   handleConfirm                      handleTargetReached
        │ updateFastingLog                  │ completeFastingLogAtTarget
        ▼                                   ▼
  { success, streak? } ◄── server computes getCurrentStreak ──► { success, streak }
        │                                   │
        └───────────────┬───────────────────┘
                        ▼
        if streak > 0: getStreakCelebration(streak)
                        ▼
              set celebration state
                        ▼
              <StreakCelebration/> renders toast or milestone
```

## Error handling
- If a completion action fails, the existing error path runs unchanged; no
  celebration is shown.
- If a completed action returns `success` but no `streak` (unexpected), the
  client shows no celebration — never a fabricated count.
- The overlay is purely cosmetic: a render failure must never block or reverse a
  completion. State is set only after a confirmed successful action.

## Testing
- `lib/fasting.test.ts` — unit tests for `getStreakCelebration`:
  - non-milestone positive streaks (1, 5, 13, 29) → `toast`
  - each hardcoded milestone (7, 14, 30, 60, 100) → `milestone`
  - multiples of 100 past 100 (200, 300) → `milestone`
  - near-milestone non-milestones (99, 101) → `toast`
  - `0` and negative → `toast` (helper stays total; caller suppresses render)
- Manual/existing coverage for the actions returning the streak; no new
  integration harness introduced (YAGNI).

## Files touched
- `lib/fasting.ts` — add `getStreakCelebration` + `STREAK_MILESTONES`.
- `lib/fasting.test.ts` — tests for the helper.
- `app/actions/fasting.ts` — `updateFastingLog` and `completeFastingLogAtTarget`
  return `streak` on completion.
- `app/(app)/dashboard/DashboardClient.tsx` — capture streak from action
  results, drive celebration state.
- `app/(app)/dashboard/StreakCelebration.tsx` (new) — the overlay component.
