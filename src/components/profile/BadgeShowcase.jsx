import { useState, useEffect } from 'react'
import { useBadges } from '../../hooks/useBadges'
import { useProfile } from '../../contexts/ProfileContext'
import { getBadgeById } from '../../constants/badges'
import { Award, Pencil, Check } from 'lucide-react'
import BottomSheet from '../layout/BottomSheet'

const TIER_COLORS = {
  starter: 'text-green-500',
  effort: 'text-blue-500',
  social: 'text-pink-500',
  rare: 'text-purple-500',
  legendary: 'text-yellow-400',
  group: 'text-amber-500',
}

export default function BadgeShowcase({ userId, pinnedBadgeIds, editable }) {
  const { getEarnedBadges } = useBadges()
  const { updateProfile } = useProfile()
  const [badges, setBadges] = useState([])
  const [allEarned, setAllEarned] = useState([])
  const [showPicker, setShowPicker] = useState(false)
  const [selected, setSelected] = useState([])
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    if (!userId) return
    getEarnedBadges(userId).then(earned => {
      if (editable) setAllEarned(earned)

      const pinned = (pinnedBadgeIds || [])
        .map(id => earned.find(b => b.badge_id === id))
        .filter(Boolean)

      if (pinned.length >= 3) {
        setBadges(pinned.slice(0, 3))
      } else {
        const rest = earned.filter(b => !(pinnedBadgeIds || []).includes(b.badge_id))
        setBadges([...pinned, ...rest].slice(0, 3))
      }
    }).catch(() => {})
  }, [userId, pinnedBadgeIds, getEarnedBadges, editable])

  function openPicker() {
    setSelected(pinnedBadgeIds || [])
    setSaveError(false)
    setShowPicker(true)
  }

  function toggleBadge(badgeId) {
    setSelected(prev => {
      if (prev.includes(badgeId)) return prev.filter(id => id !== badgeId)
      if (prev.length >= 3) return prev
      return [...prev, badgeId]
    })
  }

  async function savePins() {
    setSaveError(false)
    try {
      await updateProfile({ pinned_badges: selected })
      setShowPicker(false)
    } catch {
      setSaveError(true)
    }
  }

  if (badges.length === 0) {
    return (
      <div className="bg-surface rounded-2xl p-4 flex items-center justify-center">
        <p className="text-sm text-text-muted">No badges earned yet</p>
      </div>
    )
  }

  return (
    <>
      <div className="bg-surface rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Award className="w-4 h-4 text-accent" />
          <span className="text-sm font-semibold text-text">Badges</span>
          <span className="text-xs text-text-muted">({badges.length})</span>
          {editable && allEarned.length > 0 && (
            <button onClick={openPicker} className="ml-auto p-1.5 rounded-full hover:bg-surface-light transition-colors">
              <Pencil className="w-3.5 h-3.5 text-text-muted" />
            </button>
          )}
        </div>
        <div className="flex gap-3">
          {badges.map(earned => {
            const def = getBadgeById(earned.badge_id)
            if (!def) return null
            const tierColor = TIER_COLORS[def.tier] || 'text-text-muted'
            return (
              <div key={earned.badge_id} className="flex-1 text-center">
                <div className={`text-2xl mb-1 ${tierColor}`}>
                  <Award className="w-8 h-8 mx-auto" />
                </div>
                <p className="text-xs font-medium text-text truncate">{def.name}</p>
              </div>
            )
          })}
        </div>
      </div>

      <BottomSheet isOpen={showPicker} onClose={() => setShowPicker(false)} title="Pin Badges (max 3)">
        <div className="space-y-2 mb-4">
          {allEarned.map(earned => {
            const def = getBadgeById(earned.badge_id)
            if (!def) return null
            const isPinned = selected.includes(earned.badge_id)
            const tierColor = TIER_COLORS[def.tier] || 'text-text-muted'
            return (
              <button
                key={earned.badge_id}
                onClick={() => toggleBadge(earned.badge_id)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors ${
                  isPinned ? 'bg-primary/10 border border-primary/30' : 'bg-bg'
                }`}
              >
                <Award className={`w-6 h-6 ${tierColor}`} />
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium text-text truncate">{def.name}</p>
                  <p className="text-xs text-text-muted truncate">{def.description}</p>
                </div>
                {isPinned && <Check className="w-4 h-4 text-primary flex-shrink-0" />}
              </button>
            )
          })}
        </div>
        {saveError && <p className="text-sm text-danger mb-2">Failed to save. Try again.</p>}
        <button
          onClick={savePins}
          className="w-full py-2.5 rounded-xl bg-primary text-white font-semibold"
        >
          Save
        </button>
      </BottomSheet>
    </>
  )
}
