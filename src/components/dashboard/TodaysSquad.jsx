import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSquad } from '../../hooks/useSquad'
import { useNudges } from '../../hooks/useNudges'
import { useAuth } from '../../contexts/AuthContext'
import Avatar from '../shared/Avatar'
import { Check } from 'lucide-react'

export default function TodaysSquad() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { getSquad } = useSquad()
  const { sendNudge } = useNudges()
  const [members, setMembers] = useState([])
  const [nudging, setNudging] = useState(null)
  const [sentNudges, setSentNudges] = useState(new Set())

  useEffect(() => {
    getSquad().then(setMembers).catch(() => {})
  }, [])

  async function handleNudge(memberId) {
    setNudging(memberId)
    try {
      await sendNudge(memberId)
      setSentNudges(prev => new Set(prev).add(memberId))
    } catch (err) {
      console.error('Nudge failed:', err)
    } finally {
      setNudging(null)
    }
  }

  function handleTap(member) {
    const isMe = member.id === user?.id
    if (isMe) return
    if (member.loggedToday) {
      // Tap green → opens their profile (Phase 7 will add /user/:id route)
      navigate(`/user/${member.id}`)
    } else {
      // Tap gray → instant nudge
      handleNudge(member.id)
    }
  }

  if (members.length === 0) return null

  return (
    <div className="mb-4">
      <p className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 px-1">
        Today's Squad
      </p>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {members.map(member => {
          const isMe = member.id === user?.id
          const logged = member.loggedToday
          const nudged = sentNudges.has(member.id)
          return (
            <button
              key={member.id}
              onClick={() => handleTap(member)}
              disabled={isMe || nudging === member.id || nudged}
              className="flex flex-col items-center gap-1 min-w-[56px]"
            >
              <div className={`relative rounded-full mt-2 p-0.5 ring-2 ${logged ? 'ring-success' : 'ring-surface-light'}`}>
                <Avatar profile={member} size="md" />
                {nudged && (
                  <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-success rounded-full flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </div>
                )}
              </div>
              <span className="text-xs text-text-muted truncate max-w-[56px]">
                {nudged ? 'Sent!' : isMe ? 'You' : member.display_name || member.username}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
