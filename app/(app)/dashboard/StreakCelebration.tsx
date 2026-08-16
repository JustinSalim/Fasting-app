'use client'

import * as React from 'react'

interface StreakCelebrationProps {
  celebration: { tier: 'toast' | 'milestone'; streak: number } | null
  onDismiss: () => void
}

const CONFETTI_COLORS = ['#ffb84c', '#ff7a1a', '#ff4d4d', '#ffd93d', '#ffffff']

// A fixed set of confetti pieces with randomized spread/spin/delay, computed
// once per milestone show. Pure CSS animation drives the fall — no library.
function makeConfetti() {
  return Array.from({ length: 24 }, (_, i) => ({
    id: i,
    left: `${Math.random() * 100}%`,
    dx: `${(Math.random() - 0.5) * 160}px`,
    r: `${360 + Math.random() * 540}deg`,
    delay: `${Math.random() * 0.4}s`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  }))
}

export default function StreakCelebration({ celebration, onDismiss }: StreakCelebrationProps) {
  const [confetti, setConfetti] = React.useState<ReturnType<typeof makeConfetti>>([])

  React.useEffect(() => {
    if (!celebration) return
    setConfetti(celebration.tier === 'milestone' ? makeConfetti() : [])
    const ms = celebration.tier === 'milestone' ? 6000 : 3000
    const t = setTimeout(onDismiss, ms)
    return () => clearTimeout(t)
  }, [celebration, onDismiss])

  if (!celebration) return null

  if (celebration.tier === 'milestone') {
    return (
      <div
        role="status"
        onClick={onDismiss}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-black/80 cursor-pointer animate-celebrate-fade"
      >
        {confetti.map((c) => (
          <span
            key={c.id}
            className="absolute top-0 h-2.5 w-2.5 rounded-[2px] animate-confetti-fall"
            style={{
              left: c.left,
              backgroundColor: c.color,
              animationDelay: c.delay,
              ['--dx' as string]: c.dx,
              ['--r' as string]: c.r,
            }}
          />
        ))}
        <div className="flex flex-col items-center gap-2 text-center animate-celebrate-pop">
          <div className="text-7xl drop-shadow-[0_0_24px_rgba(255,122,26,0.7)]">🔥</div>
          <div className="bg-gradient-to-b from-orange-300 to-red-500 bg-clip-text text-7xl font-black leading-none tracking-tighter text-transparent">
            {celebration.streak}
          </div>
          <div className="text-lg font-bold uppercase tracking-widest text-white">Day Streak</div>
          <div className="mt-2 text-sm text-white/60">Tap to keep it going</div>
        </div>
      </div>
    )
  }

  return (
    <div
      role="status"
      className="fixed left-1/2 top-6 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-500 to-red-500 px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(255,77,77,0.4)] animate-toast-in"
    >
      <span className="text-base">🔥</span>
      {celebration.streak} day streak!
    </div>
  )
}
