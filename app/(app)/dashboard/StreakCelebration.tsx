'use client'

import * as React from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Flame } from 'lucide-react'

interface StreakCelebrationProps {
  celebration: { tier: 'toast' | 'milestone'; streak: number } | null
  onDismiss: () => void
}

const GLIDE = [0.2, 0.8, 0.2, 1] as const

export default function StreakCelebration({ celebration, onDismiss }: StreakCelebrationProps) {
  React.useEffect(() => {
    if (!celebration) return
    const ms = celebration.tier === 'milestone' ? 6000 : 3000
    const t = setTimeout(onDismiss, ms)
    return () => clearTimeout(t)
  }, [celebration, onDismiss])

  return (
    <AnimatePresence>
      {celebration?.tier === 'milestone' && (
        <motion.div
          key="milestone"
          role="status"
          onClick={onDismiss}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-md cursor-pointer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: GLIDE }}
        >
          <motion.div
            className="relative aspect-square w-[min(320px,42vh)] flex flex-col items-center justify-center rounded-full bg-surface/50 shadow-float backdrop-blur-md"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: GLIDE }}
          >
            <div className="absolute inset-0 rounded-full border border-outline-variant/40 pointer-events-none" />
            <div className="font-label-caps text-label-caps text-on-surface-variant opacity-70 mb-2">
              DAY STREAK
            </div>
            <div className="font-display-clock text-display-clock tracking-tighter leading-none text-primary tabular-nums">
              {celebration.streak}
            </div>
            <div className="flex items-center gap-2 mt-4 bg-secondary-container/30 px-4 py-1.5 rounded-full">
              <Flame size={16} className="text-secondary" />
              <span className="font-label-caps text-label-caps text-secondary">
                {celebration.streak} DAYS STRONG
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}

      {celebration?.tier === 'toast' && (
        <motion.div
          key="toast"
          role="status"
          className="fixed left-1/2 top-6 z-50 flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 shadow-float"
          initial={{ opacity: 0, y: -12, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: -12, x: '-50%' }}
          transition={{ duration: 0.35, ease: GLIDE }}
        >
          <Flame size={16} className="text-primary" />
          <span className="font-label-caps text-label-caps text-on-surface-variant">
            {celebration.streak} DAY STREAK
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
