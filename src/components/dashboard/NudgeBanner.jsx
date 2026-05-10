import { useState, useEffect } from 'react'
import { useNudges } from '../../hooks/useNudges'
import { useRealtime } from '../../contexts/RealtimeContext'
import { X } from 'lucide-react'

export default function NudgeBanner() {
  const { getUnseenNudges, dismissNudge } = useNudges()
  const { newNudge } = useRealtime()
  const [nudge, setNudge] = useState(null)

  // Load unseen nudges on mount
  useEffect(() => {
    getUnseenNudges().then(nudges => {
      if (nudges.length > 0) setNudge(nudges[0])
    }).catch(() => {})
  }, [])

  // React to real-time nudge — re-fetch to get profile join data
  useEffect(() => {
    if (newNudge) {
      getUnseenNudges().then(nudges => {
        if (nudges.length > 0) setNudge(nudges[0])
      }).catch(() => {})
    }
  }, [newNudge])

  async function handleDismiss() {
    if (nudge?.id) {
      await dismissNudge(nudge.id).catch(() => {})
    }
    setNudge(null)
  }

  if (!nudge) return null

  const senderName = nudge.profiles?.display_name || nudge.profiles?.username || 'Someone'

  return (
    <div className="bg-primary/10 border border-primary/30 rounded-2xl p-3 mb-4 flex items-center gap-3 animate-fade-in">
      <div className="flex-1">
        <p className="text-sm text-text">
          <span className="font-semibold">{senderName}</span> says: {nudge.message}
        </p>
      </div>
      <button onClick={handleDismiss} className="p-3 -mr-2 text-text-muted hover:text-text">
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
