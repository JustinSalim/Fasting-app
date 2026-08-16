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
      🔥 {celebration.streak} day streak!
    </div>
  )
}
