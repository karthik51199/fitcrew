import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useProfile } from '../contexts/ProfileContext'
import { useAdmin } from '../hooks/useAdmin'
import MemberList from '../components/admin/MemberList'
import UserActions from '../components/admin/UserActions'
import GroupHealth from '../components/admin/GroupHealth'
import AdminSettings from '../components/admin/AdminSettings'

export default function AdminPanel() {
  const navigate = useNavigate()
  const { profile } = useProfile()
  const { fetchAllMembers, loading } = useAdmin()
  const [members, setMembers] = useState([])
  const [tab, setTab] = useState('members')
  const [selectedMember, setSelectedMember] = useState(null)

  // Admin guard + load members only if admin
  useEffect(() => {
    if (!profile) return
    if (!profile.is_admin) {
      navigate('/', { replace: true })
      return
    }
    loadMembers()
  }, [profile?.is_admin])

  async function loadMembers() {
    try {
      const data = await fetchAllMembers()
      setMembers(data)
    } catch (err) {
      console.error('Failed to load members:', err)
    }
  }

  function handleActionComplete() {
    setSelectedMember(null)
    loadMembers()
  }

  if (!profile?.is_admin) return null

  return (
    <div className="min-h-screen bg-bg pb-20">
      <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-sm border-b border-surface-light safe-top">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-text-muted">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold text-text">Admin Panel</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-4">
        {/* Tab toggle */}
        <div className="flex bg-surface rounded-xl p-1 mb-4">
          {['members', 'health', 'settings'].map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${
                tab === t ? 'bg-primary text-white' : 'text-text-muted'
              }`}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'members' && (
          <MemberList
            members={members}
            loading={loading}
            onSelectMember={setSelectedMember}
          />
        )}
        {tab === 'health' && <GroupHealth members={members} />}
        {tab === 'settings' && <AdminSettings />}
      </div>

      <UserActions
        member={selectedMember}
        isOpen={!!selectedMember}
        onClose={() => setSelectedMember(null)}
        onActionComplete={handleActionComplete}
      />
    </div>
  )
}
