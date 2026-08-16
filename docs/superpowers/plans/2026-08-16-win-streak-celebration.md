# Win Streak Celebration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Celebrate the user's win streak the moment a fast completes — a toast every time, a full-screen moment at milestones.

**Architecture:** A pure helper in `lib/fasting.ts` decides toast vs milestone from a streak count. The two completion server actions compute the streak server-side (never trusting the client clock) and return it. `DashboardClient` captures that number and renders a dependency-free `StreakCelebration` overlay.

**Tech Stack:** Next.js 16 App Router, TypeScript, Supabase, vitest. No new dependencies.

## Global Constraints

- Never trust the client clock: streak/completion always derived from server time. Streaks are computed inside the server actions, not the client.
- Tests live in `lib/*.test.ts` (vitest, `describe`/`it`/`expect`). Pure logic goes in `lib/`, not in actions/components.
- `getCurrentStreak` filters to `phase = 'fasting'`; keep that phase argument as `'fasting'`.
- Milestones are hardcoded: `[7, 14, 30, 60, 100]` plus every multiple of 100 after 100.
- No new dependencies (no toast library).

---

### Task 1: `getStreakCelebration` helper + tests

**Files:**
- Modify: `lib/fasting.ts` (add after `getCurrentStreak`, ~line 72)
- Test: `lib/fasting.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `getStreakCelebration(streak: number): { tier: 'toast' | 'milestone'; streak: number }` and `STREAK_MILESTONES`.

- [ ] **Step 1: Write the failing test**

Add to `lib/fasting.test.ts`. First extend the existing import on line 2 to include `getStreakCelebration`, then append:

```ts
describe('getStreakCelebration', () => {
  it('returns toast for positive non-milestone streaks', () => {
    for (const s of [1, 5, 13, 29, 99, 101]) {
      expect(getStreakCelebration(s)).toEqual({ tier: 'toast', streak: s })
    }
  })

  it('returns milestone for each hardcoded milestone', () => {
    for (const s of [7, 14, 30, 60, 100]) {
      expect(getStreakCelebration(s).tier).toBe('milestone')
    }
  })

  it('returns milestone for multiples of 100 past 100', () => {
    expect(getStreakCelebration(200).tier).toBe('milestone')
    expect(getStreakCelebration(300).tier).toBe('milestone')
  })

  it('returns toast (not milestone) for 0 and negative streaks', () => {
    expect(getStreakCelebration(0)).toEqual({ tier: 'toast', streak: 0 })
    expect(getStreakCelebration(-3)).toEqual({ tier: 'toast', streak: -3 })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/fasting.test.ts -t getStreakCelebration`
Expected: FAIL — `getStreakCelebration is not a function` / import error.

- [ ] **Step 3: Write minimal implementation**

Add to `lib/fasting.ts` after `getCurrentStreak` (after line 72):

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

- [ ] **Step 4: Run tests + typecheck**

Run: `npx vitest run lib/fasting.test.ts && npx tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add lib/fasting.ts lib/fasting.test.ts
git commit -m "Add getStreakCelebration helper"
```

---

### Task 2: Return streak from completion actions

**Files:**
- Modify: `app/actions/fasting.ts` — `updateFastingLog` (~line 57), `completeFastingLogAtTarget` (~line 86)

**Interfaces:**
- Consumes: `getCurrentStreak` from `@/lib/fasting` (already exists).
- Produces: `updateFastingLog` → `{ success: true; streak?: number } | { error: string }` (streak present only when the derived status is `completed`); `completeFastingLogAtTarget` → `{ success: true; streak: number } | { error: string }`.

- [ ] **Step 1: Import the helper**

At the top of `app/actions/fasting.ts`, ensure `getCurrentStreak` is imported from `@/lib/fasting`. If there's an existing import from that module, add to it; otherwise add:

```ts
import { getCurrentStreak } from '@/lib/fasting'
```

- [ ] **Step 2: Return streak from `updateFastingLog`**

Replace the tail of `updateFastingLog` (from the `.update({ status, end_time })` block through its `return`) with:

```ts
  const { error } = await supabase.from('fasting_logs').update({
    status,
    end_time: now.toISOString()
  }).eq('id', id).eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard', 'layout')

  if (status !== 'completed') return { success: true as const }

  const { data: logs } = await supabase
    .from('fasting_logs')
    .select('start_time, status, phase')
    .eq('user_id', user.id)
  const streak = getCurrentStreak(logs ?? [], now, 'fasting')
  return { success: true as const, streak }
```

- [ ] **Step 3: Return streak from `completeFastingLogAtTarget`**

Replace the tail of `completeFastingLogAtTarget` (from `if (error) return ...` onward) with:

```ts
  if (error) return { error: error.message }
  revalidatePath('/dashboard', 'layout')

  const { data: logs } = await supabase
    .from('fasting_logs')
    .select('start_time, status, phase')
    .eq('user_id', user.id)
  const streak = getCurrentStreak(logs ?? [], new Date(), 'fasting')
  return { success: true as const, streak }
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. (If `getCurrentStreak`'s `StreakLog[]` param complains about the selected columns, the select already returns `start_time`, `status`, `phase` which satisfy `StreakLog` — no cast needed.)

- [ ] **Step 5: Commit**

```bash
git add app/actions/fasting.ts
git commit -m "Return server-computed streak from completion actions"
```

---

### Task 3: `StreakCelebration` overlay component

**Files:**
- Create: `app/(app)/dashboard/StreakCelebration.tsx`

**Interfaces:**
- Consumes: nothing from other tasks (self-contained UI).
- Produces: default export `StreakCelebration` with props `{ celebration: { tier: 'toast' | 'milestone'; streak: number } | null; onDismiss: () => void }`.

- [ ] **Step 1: Create the component**

Create `app/(app)/dashboard/StreakCelebration.tsx`:

```tsx
'use client'

import * as React from 'react'

interface StreakCelebrationProps {
  celebration: { tier: 'toast' | 'milestone'; streak: number } | null
  onDismiss: () => void
}

export default function StreakCelebration({ celebration, onDismiss }: StreakCelebrationProps) {
  React.useEffect(() => {
    if (!celebration) return
    const ms = celebration.tier === 'milestone' ? 6000 : 3000
    const t = setTimeout(onDismiss, ms)
    return () => clearTimeout(t)
  }, [celebration, onDismiss])

  if (!celebration) return null

  const label = `🔥 ${celebration.streak} day streak!`

  if (celebration.tier === 'milestone') {
    return (
      <div
        role="status"
        onClick={onDismiss}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/70 text-center cursor-pointer"
      >
        <div className="text-6xl">🔥</div>
        <div className="text-2xl font-bold text-white">{celebration.streak} day streak!</div>
        <div className="text-sm text-white/70">Tap to dismiss</div>
      </div>
    )
  }

  return (
    <div
      role="status"
      className="fixed left-1/2 top-6 z-50 -translate-x-1/2 rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white shadow-lg"
    >
      {label}
    </div>
  )
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add "app/(app)/dashboard/StreakCelebration.tsx"
git commit -m "Add StreakCelebration overlay component"
```

---

### Task 4: Wire celebration into DashboardClient

**Files:**
- Modify: `app/(app)/dashboard/DashboardClient.tsx` — imports, state, `handleConfirm` (~line 50), `handleTargetReached` (~line 78), render.

**Interfaces:**
- Consumes: `getStreakCelebration` (Task 1), `StreakCelebration` (Task 3), the `streak` returned by `updateFastingLog` / `completeFastingLogAtTarget` (Task 2).
- Produces: nothing downstream.

- [ ] **Step 1: Add imports**

In `DashboardClient.tsx`, add `getStreakCelebration` to the existing `@/lib/fasting` import (currently `computeStopOutcome, formatTargetDuration`), and add the component import:

```ts
import { computeStopOutcome, formatTargetDuration, getStreakCelebration } from '@/lib/fasting'
import StreakCelebration from './StreakCelebration'
```

- [ ] **Step 2: Add state**

Alongside the other `React.useState` calls near the top of the component, add:

```ts
const [celebration, setCelebration] = React.useState<{ tier: 'toast' | 'milestone'; streak: number } | null>(null)
```

- [ ] **Step 3: Celebrate on manual stop (`handleConfirm`)**

In `handleConfirm`, the completed branch uses `updateFastingLog`. After `stopFast()` in that path, use the returned streak. Replace:

```ts
        : await updateFastingLog(activeFastId, outcome.status)
      if (!result.success) {
        setConfirmError(result.error)
        setIsSubmitting(false)
        return
      }
      stopFast()
```

with:

```ts
        : await updateFastingLog(activeFastId, outcome.status)
      if (!result.success) {
        setConfirmError(result.error)
        setIsSubmitting(false)
        return
      }
      stopFast()
      if ('streak' in result && typeof result.streak === 'number' && result.streak > 0) {
        setCelebration(getStreakCelebration(result.streak))
      }
```

- [ ] **Step 4: Celebrate on auto-complete (`handleTargetReached`)**

Replace the body of `handleTargetReached`:

```ts
  const handleTargetReached = React.useCallback(async () => {
    if (!activeFastId || !startTime || !targetDuration) return
    await completeFastingLogAtTarget(activeFastId, startTime.toISOString(), targetDuration)
    setJustCompletedPhase(phase)
    stopFast()
  }, [activeFastId, startTime, targetDuration, phase, stopFast])
```

with:

```ts
  const handleTargetReached = React.useCallback(async () => {
    if (!activeFastId || !startTime || !targetDuration) return
    const result = await completeFastingLogAtTarget(activeFastId, startTime.toISOString(), targetDuration)
    setJustCompletedPhase(phase)
    stopFast()
    if (result.success && phase === 'fasting' && result.streak > 0) {
      setCelebration(getStreakCelebration(result.streak))
    }
  }, [activeFastId, startTime, targetDuration, phase, stopFast])
```

(Guard on `phase === 'fasting'` so a completed eating window doesn't celebrate — the streak is fasting-only.)

- [ ] **Step 5: Render the overlay**

Add near the top of the component's returned JSX (just inside the outermost wrapper):

```tsx
<StreakCelebration celebration={celebration} onDismiss={() => setCelebration(null)} />
```

- [ ] **Step 6: Typecheck + full test run**

Run: `npx tsc --noEmit && npx vitest run`
Expected: no type errors, all tests pass.

- [ ] **Step 7: Commit**

```bash
git add "app/(app)/dashboard/DashboardClient.tsx"
git commit -m "Show streak celebration on fast completion"
```

---

## Self-Review

- **Spec coverage:** trigger boundary (Task 4, both paths + fasting-only guard); `getStreakCelebration` hardcoded milestones (Task 1); server-computed streak returned from both actions (Task 2); dependency-free overlay, toast + milestone tiers (Task 3); `streak > 0` render suppression (Task 4). Cron `missed` path untouched — correct. All spec sections map to a task.
- **Placeholder scan:** none — every code step is concrete.
- **Type consistency:** the celebration object shape `{ tier: 'toast' | 'milestone'; streak: number }` is identical across Task 1 (return), Task 3 (prop), Task 4 (state). `updateFastingLog` uses `'streak' in result` narrowing because its streak is optional; `completeFastingLogAtTarget` always returns `streak` so `result.streak` is direct.
