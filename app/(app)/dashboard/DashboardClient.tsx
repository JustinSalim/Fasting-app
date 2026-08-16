'use client'

import * as React from 'react'
import { Bell, BellOff, Play, Square, Info } from 'lucide-react'
import { useFasting } from '@/components/fasting/FastingContext'
import { DurationSelector } from '@/components/fasting/DurationSelector'
import { FastingClock } from '@/components/fasting/FastingClock'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { startFastingLog, updateFastingLog, cancelFastingLog, completeFastingLogAtTarget } from '@/app/actions/fasting'
import { computeStopOutcome, formatTargetDuration, getStreakCelebration } from '@/lib/fasting'
import StreakCelebration from './StreakCelebration'

interface DashboardClientProps {
  initialProfile: {
    full_name: string | null
    min_fasting_threshold_minutes?: number | null
    eating_window_enabled?: boolean | null
    eating_window_hours?: number | null
  }
}

export default function DashboardClient({ initialProfile }: DashboardClientProps) {
  const { isFasting, startTime, targetDuration, activeFastId, phase, startFast, stopFast } = useFasting()
  const [duration, setDuration] = React.useState<number | null>(targetDuration)
  const [showConfirm, setShowConfirm] = React.useState(false)
  const [showEatingInfo, setShowEatingInfo] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [confirmError, setConfirmError] = React.useState<string | null>(null)
  const [showNotifications, setShowNotifications] = React.useState(false)
  // Tracks the phase that just auto-completed, so the dashboard can offer a
  // manual "start the next phase" CTA instead of the normal start/stop button.
  const [justCompletedPhase, setJustCompletedPhase] = React.useState<'fasting' | 'eating' | null>(null)
  const [viewPhase, setViewPhase] = React.useState<'fasting' | 'eating'>('fasting')
  const [celebration, setCelebration] = React.useState<{ tier: 'toast' | 'milestone'; streak: number } | null>(null)

  const firstName = initialProfile.full_name?.split(' ')[0] || 'there'
  const thresholdMinutes = initialProfile.min_fasting_threshold_minutes ?? 5
  const eatingWindowEnabled = initialProfile.eating_window_enabled ?? false
  const eatingWindowHours = initialProfile.eating_window_hours ?? 8

  const openConfirm = () => {
    setConfirmError(null)
    setShowConfirm(true)
  }

  const closeConfirm = () => {
    setConfirmError(null)
    setShowConfirm(false)
  }

  const handleConfirm = async () => {
    setIsSubmitting(true)
    setConfirmError(null)
    if (isFasting && startTime && targetDuration && activeFastId) {
      const outcome = computeStopOutcome(startTime, targetDuration, new Date(), thresholdMinutes)
      const result = outcome.action === 'discard'
        ? await cancelFastingLog(activeFastId)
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
    } else if (duration) {
      const result = await startFastingLog(duration, viewPhase)
      if (!result.success) {
        setConfirmError(result.error)
        setIsSubmitting(false)
        return
      }
      setJustCompletedPhase(null)
      startFast(duration, result.data.id, new Date(result.data.start_time), viewPhase)
    }
    setIsSubmitting(false)
    setShowConfirm(false)
  }

  const handleTargetReached = React.useCallback(async () => {
    if (!activeFastId || !startTime || !targetDuration) return
    const result = await completeFastingLogAtTarget(activeFastId, startTime.toISOString(), targetDuration)
    setJustCompletedPhase(phase)
    stopFast()
    if (result.success && phase === 'fasting' && result.streak > 0) {
      setCelebration(getStreakCelebration(result.streak))
    }
  }, [activeFastId, startTime, targetDuration, phase, stopFast])

  const startPhase = async (nextPhase: 'fasting' | 'eating', nextDuration: number) => {
    setIsSubmitting(true)
    const result = await startFastingLog(nextDuration, nextPhase)
    setIsSubmitting(false)
    if (!result.success) {
      setConfirmError(result.error)
      return
    }
    setJustCompletedPhase(null)
    startFast(nextDuration, result.data.id, new Date(result.data.start_time), nextPhase)
  }

  const handleStartNextPhase = () => {
    const nextPhase = justCompletedPhase === 'fasting' ? 'eating' : 'fasting'
    startPhase(nextPhase, nextPhase === 'eating' ? eatingWindowHours : (duration ?? 16))
  }

  const selectViewPhase = (target: 'fasting' | 'eating') => {
    if (isFasting) return
    setViewPhase(target)
    setDuration(target === 'eating' ? eatingWindowHours : 16)
  }

  const showNextPhaseCta = eatingWindowEnabled && !isFasting && justCompletedPhase !== null

  React.useEffect(() => {
    if (isFasting && phase) setViewPhase(phase)
  }, [isFasting, phase])

  return (
    <div className="flex flex-col flex-1">
      <StreakCelebration celebration={celebration} onDismiss={() => setCelebration(null)} />
      <header className="flex justify-between items-center px-container-margin py-4">
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile text-primary tracking-tighter">
          Hi, {firstName}
        </h1>
        <button
          type="button"
          onClick={() => setShowNotifications(true)}
          className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant bg-surface-container-low shadow-float hover:bg-surface-container transition-colors"
        >
          <Bell size={18} />
        </button>
      </header>

      <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-container-margin py-4 gap-5">
        {eatingWindowEnabled && (
          <button
            type="button"
            onClick={() => setShowEatingInfo(true)}
            className="flex items-center gap-1 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1 text-on-surface-variant text-label-caps font-label-caps"
          >
            <Info size={14} />
            FAQ
          </button>
        )}

        {eatingWindowEnabled && (
          <div className="flex rounded-full bg-surface-container-low p-1 shadow-float">
            {(['fasting', 'eating'] as const).map((p) => {
              const active = isFasting ? phase === p : viewPhase === p
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => selectViewPhase(p)}
                  disabled={isFasting}
                  className={`px-5 py-2 rounded-full font-label-caps text-label-caps transition-colors disabled:cursor-default ${
                    active
                      ? p === 'eating'
                        ? 'bg-tertiary text-on-tertiary'
                        : 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {p === 'fasting' ? 'FASTING' : 'EATING'}
                </button>
              )
            })}
          </div>
        )}

        <FastingClock
          isFasting={isFasting}
          startTime={startTime}
          targetDuration={targetDuration}
          phase={phase}
          onTargetReached={eatingWindowEnabled ? handleTargetReached : undefined}
        />

        {!isFasting && !showNextPhaseCta && (
          <DurationSelector
            duration={duration}
            setDuration={setDuration}
            presets={viewPhase === 'eating' ? [4, 6, 8, 10] : [12, 14, 16, 18]}
            maxHours={viewPhase === 'eating' ? 24 : 72}
          />
        )}

        {showNextPhaseCta ? (
          <button
            onClick={handleStartNextPhase}
            disabled={isSubmitting}
            className="px-6 py-3 rounded-full bg-primary-container text-on-primary-container font-label-caps text-label-caps shadow-float hover:shadow-float-hover transition-shadow disabled:opacity-50"
          >
            {isSubmitting
              ? 'STARTING...'
              : justCompletedPhase === 'fasting'
                ? 'START EATING WINDOW'
                : 'START FAST'}
          </button>
        ) : (
          <button
            onClick={openConfirm}
            disabled={!isFasting && !duration}
            className="w-24 h-24 rounded-full bg-primary-container text-on-primary-container flex flex-col items-center justify-center shadow-float animate-pulse-glow hover:scale-105 active:scale-95 transition-transform duration-300 ease-glide disabled:opacity-50 disabled:animate-none"
          >
            {isFasting ? <Square size={20} /> : <Play size={20} />}
            <span className="font-label-caps text-label-caps mt-1">{isFasting ? 'STOP' : 'START'}</span>
          </button>
        )}
      </main>

      <Modal
        isOpen={showConfirm}
        onClose={closeConfirm}
        title={isFasting ? (phase === 'eating' ? 'End Eating Window' : 'Stop Fasting') : viewPhase === 'eating' ? 'Start Eating Window' : 'Start Fasting'}
      >
        <p className="font-body-md text-body-md text-on-surface mb-6">
          Are you sure you want to {isFasting
            ? `stop your current ${phase === 'eating' ? 'eating window' : 'fast'}`
            : `start a ${duration ? formatTargetDuration(duration) : ''} ${viewPhase === 'eating' ? 'eating window' : 'fast'}`}?
        </p>
        {confirmError && (
          <p className="font-body-md text-body-md text-error text-sm px-1 mb-4">{confirmError}</p>
        )}
        <div className="flex gap-3">
          <button
            onClick={closeConfirm}
            disabled={isSubmitting}
            className="flex-1 py-3 rounded-full font-label-caps text-label-caps bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors"
          >
            CANCEL
          </button>
          <button
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="flex-1 py-3 rounded-full font-label-caps text-label-caps bg-primary-container text-on-primary-container hover:shadow-float-hover transition-shadow disabled:opacity-50"
          >
            {isSubmitting ? 'SAVING...' : isFasting ? 'YES, STOP' : 'YES, START'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={showNotifications} onClose={() => setShowNotifications(false)} title="Notifications">
        <EmptyState icon={BellOff} title="No notifications yet" subtitle="We'll let you know when there's something new." />
      </Modal>

      <Modal isOpen={showEatingInfo} onClose={() => setShowEatingInfo(false)} title="FAQ">
        <p className="text-body text-on-surface-variant">
          Your eating window is the time between fasts when you can eat. Switch to
          &quot;EATING&quot; when you break your fast, then back to &quot;FASTING&quot; when your next fast starts.
        </p>
      </Modal>
    </div>
  )
}
