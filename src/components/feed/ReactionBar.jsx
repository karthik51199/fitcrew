import { useState, useEffect } from 'react'
import { useFeed } from '../../hooks/useFeed'

const REACTION_TYPES = [
  { type: 'fire', emoji: '\u{1F525}' },
  { type: 'clap', emoji: '\u{1F44F}' },
  { type: 'flex', emoji: '\u{1F4AA}' },
  { type: 'heart', emoji: '\u{2764}\u{FE0F}' },
]

export default function ReactionBar({ feedItemId, currentUserId }) {
  const { getReactions, toggleReaction } = useFeed()
  const [reactions, setReactions] = useState([])
  const [toggling, setToggling] = useState(null)

  useEffect(() => {
    getReactions(feedItemId).then(setReactions).catch(() => {})
  }, [feedItemId])

  async function handleToggle(type) {
    setToggling(type)
    try {
      const added = await toggleReaction(feedItemId, type)
      if (added === undefined) return
      if (added) {
        setReactions(prev => [...prev, { type, user_id: currentUserId }])
      } else {
        setReactions(prev => prev.filter(r => !(r.type === type && r.user_id === currentUserId)))
      }
    } catch (err) {
      console.error('Reaction failed:', err)
    } finally {
      setToggling(null)
    }
  }

  return (
    <div className="flex gap-1.5">
      {REACTION_TYPES.map(({ type, emoji }) => {
        const count = reactions.filter(r => r.type === type).length
        const myReaction = reactions.some(r => r.type === type && r.user_id === currentUserId)
        return (
          <button
            key={type}
            onClick={() => handleToggle(type)}
            disabled={toggling === type}
            className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs transition-colors ${
              myReaction
                ? 'bg-primary/20 text-primary'
                : 'bg-surface-light text-text-muted hover:bg-surface-light/80'
            }`}
          >
            <span>{emoji}</span>
            {count > 0 && <span>{count}</span>}
          </button>
        )
      })}
    </div>
  )
}
