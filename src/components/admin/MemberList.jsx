import { useState } from 'react'
import { Search } from 'lucide-react'
import Avatar from '../shared/Avatar'
import { getTodayIST } from '../../utils/dateUtils'
import { getLevelInfo } from '../../utils/levelUtils'

export default function MemberList({ members, loading, onSelectMember }) {
  const [search, setSearch] = useState('')

  const filtered = members.filter(m => {
    const q = search.toLowerCase()
    return (m.display_name || '').toLowerCase().includes(q) || m.username.toLowerCase().includes(q)
  })

  function getLastActiveLabel(member) {
    if (!member.streak_last_logged_date) return 'Never logged'
    const today = getTodayIST()
    if (member.streak_last_logged_date === today) return 'Today'
    const last = new Date(member.streak_last_logged_date + 'T00:00:00')
    const now = new Date(today + 'T00:00:00')
    const days = Math.round((now - last) / 86400000)
    if (days === 1) return 'Yesterday'
    return `${days}d ago`
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-16 bg-surface rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div>
      {/* Search */}
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search members..."
          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-surface text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
        />
      </div>

      {/* Member rows */}
      <div className="space-y-1">
        {filtered.map(member => (
          <button
            key={member.id}
            onClick={() => onSelectMember(member)}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-surface-light transition-colors text-left"
          >
            <Avatar profile={member} size="md" showFlame />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-text truncate">
                  {member.display_name || member.username}
                </span>
                {member.is_admin && (
                  <span className="text-[10px] font-semibold bg-accent/20 text-accent px-1.5 py-0.5 rounded-full">
                    Admin
                  </span>
                )}
                {member.is_held && (
                  <span className="text-[10px] font-semibold bg-danger/20 text-danger px-1.5 py-0.5 rounded-full">
                    Held
                  </span>
                )}
              </div>
              <span className="text-xs text-text-muted">
                @{member.username} · {getLevelInfo(member.total_xp || 0).title}
              </span>
            </div>
            <span className="text-xs text-text-muted whitespace-nowrap">
              {getLastActiveLabel(member)}
            </span>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="text-center text-sm text-text-muted py-8">No members found</p>
        )}
      </div>
    </div>
  )
}
