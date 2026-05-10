import { useState, useEffect } from 'react'
import { Lock, UserPlus, Trophy, Loader2 } from 'lucide-react'
import { supabase } from '../../supabaseClient'
import { useChallenges } from '../../hooks/useChallenges'
import { useProfile } from '../../contexts/ProfileContext'
import ConfirmDialog from '../shared/ConfirmDialog'
import { formatDate } from '../../utils/dateUtils'

export default function AdminSettings() {
  const { profile } = useProfile()
  const { getChallenges, cancelChallenge } = useChallenges()
  const [settings, setSettings] = useState(null)
  const [activeChallenges, setActiveChallenges] = useState([])
  const [cancelTarget, setCancelTarget] = useState(null)
  const [toggleError, setToggleError] = useState(false)

  useEffect(() => {
    if (!profile?.is_admin) return
    supabase
      .from('app_settings')
      .select('*')
      .single()
      .then(({ data }) => { if (data) setSettings(data) })

    getChallenges('active')
      .then(setActiveChallenges)
      .catch(() => {})
  }, [profile?.is_admin])

  if (!profile?.is_admin) return null

  async function handleToggle(field, value) {
    if (!settings) return
    const prev = settings[field]
    setSettings(s => ({ ...s, [field]: value }))
    setToggleError(false)
    const { error } = await supabase
      .from('app_settings')
      .update({ [field]: value })
      .eq('id', 1)
    if (error) {
      setSettings(s => ({ ...s, [field]: prev }))
      setToggleError(true)
    }
  }

  async function handleCancelChallenge() {
    if (!cancelTarget) return
    await cancelChallenge(cancelTarget)
    setActiveChallenges(prev => prev.filter(c => c.id !== cancelTarget))
    setCancelTarget(null)
  }

  if (!settings) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="w-5 h-5 text-primary animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Registration controls */}
      <div className="bg-surface rounded-2xl divide-y divide-surface-light">
        <Toggle
          icon={Lock}
          label="Lock Registration"
          description="Block all new signups"
          checked={settings.registration_locked}
          onChange={v => handleToggle('registration_locked', v)}
        />
        <Toggle
          icon={UserPlus}
          label="Auto-Hold New Users"
          description="New signups start on hold until activated"
          checked={settings.auto_hold_new_users}
          onChange={v => handleToggle('auto_hold_new_users', v)}
        />
      </div>
      {toggleError && <p className="text-sm text-danger text-center">Failed to save setting. Try again.</p>}

      {/* Active challenges */}
      <div className="bg-surface rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Trophy className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-text">Active Challenges</h3>
          <span className="text-xs text-text-muted ml-auto">{activeChallenges.length}</span>
        </div>
        {activeChallenges.length === 0 ? (
          <p className="text-xs text-text-muted">No active challenges</p>
        ) : (
          <div className="space-y-2">
            {activeChallenges.map(ch => (
              <div key={ch.id} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-text truncate">{ch.title}</p>
                  <p className="text-xs text-text-muted">
                    {ch.mode.replace(/_/g, ' ')} — ends {formatDate(ch.end_date)}
                  </p>
                </div>
                <button
                  onClick={() => setCancelTarget(ch.id)}
                  className="text-xs text-danger font-medium px-2 py-1 rounded-lg hover:bg-danger/10"
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={!!cancelTarget}
        title="Cancel challenge?"
        message="This will end the challenge immediately. No XP will be awarded."
        confirmLabel="Cancel Challenge"
        danger
        onConfirm={handleCancelChallenge}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  )
}

function Toggle({ icon: Icon, label, description, checked, onChange }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Icon className="w-5 h-5 text-text-muted" />
      <div className="flex-1">
        <p className="text-sm text-text">{label}</p>
        {description && <p className="text-xs text-text-muted">{description}</p>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`w-11 h-6 rounded-full transition-colors relative ${
          checked ? 'bg-primary' : 'bg-surface-light'
        }`}
      >
        <div
          className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </div>
  )
}
