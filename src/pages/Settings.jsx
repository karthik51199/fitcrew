import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Sun, Moon, Monitor, LogOut, Trash2, KeyRound, Download } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useProfile } from '../contexts/ProfileContext'
import BottomSheet from '../components/layout/BottomSheet'
import ConfirmDialog from '../components/shared/ConfirmDialog'

export default function Settings() {
  const navigate = useNavigate()
  const { signOut, changePIN } = useAuth()
  const { profile, updateProfile, deleteAccount } = useProfile()

  const [editField, setEditField] = useState(null) // 'display_name', 'units', 'goals', 'theme', 'notifications'
  const [editValue, setEditValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [showChangePIN, setShowChangePIN] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [pinError, setPinError] = useState('')
  const [installPrompt, setInstallPrompt] = useState(null)

  useEffect(() => {
    function handleBeforeInstall(e) {
      e.preventDefault()
      setInstallPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
  }, [])

  async function handleInstall() {
    if (!installPrompt) return
    installPrompt.prompt()
    const { outcome } = await installPrompt.userChoice
    if (outcome === 'accepted') setInstallPrompt(null)
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full max-w-lg px-4">
          <div className="h-8 bg-surface rounded w-1/3" />
          <div className="h-16 bg-surface rounded-2xl" />
          <div className="h-16 bg-surface rounded-2xl" />
          <div className="h-16 bg-surface rounded-2xl" />
        </div>
      </div>
    )
  }

  async function handleSave(field, value) {
    setSaving(true)
    setSaveError(false)
    try {
      await updateProfile({ [field]: value })
      setEditField(null)

      if (field === 'theme') {
        applyTheme(value)
      }
    } catch (err) {
      console.error('Failed to save:', err)
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    try {
      await signOut()
    } catch (err) {
      console.error('Logout failed:', err)
    }
  }

  async function handleDeleteAccount() {
    try {
      await deleteAccount()
      await signOut().catch(() => {})
    } catch (err) {
      alert(err.message || 'Failed to delete account')
    }
  }

  async function handleChangePIN(pin) {
    try {
      await changePIN(pin)
      setShowChangePIN(false)
      setPinError('')
    } catch (err) {
      setPinError(err.message || 'Failed to change PIN')
    }
  }

  const themeOptions = [
    { value: 'system', label: 'System', icon: Monitor },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'light', label: 'Light', icon: Sun },
  ]

  return (
    <div className="min-h-screen bg-bg pb-20">
      <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-sm border-b border-surface-light safe-top">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-text-muted">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold text-text">Settings</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-6">
        {saveError && !editField && (
          <p className="text-sm text-danger text-center">Failed to save. Try again.</p>
        )}
        {/* Display Name */}
        <Section title="Profile">
          <Row
            label="Display Name"
            value={profile.display_name || profile.username}
            onClick={() => {
              setEditValue(profile.display_name || profile.username)
              setEditField('display_name')
            }}
          />
        </Section>

        {/* Units */}
        <Section title="Units">
          <Row
            label="Weight"
            value={profile.weight_unit}
            onClick={() => setEditField('weight_unit')}
          />
          <Row
            label="Distance"
            value={profile.distance_unit}
            onClick={() => setEditField('distance_unit')}
          />
        </Section>

        {/* Goals */}
        <Section title="Daily Goals">
          <Row
            label="Water"
            value={`${profile.water_goal} bottles`}
            onClick={() => setEditField('water_goal')}
          />
          <Row
            label="Sleep"
            value={`${profile.sleep_goal}h`}
            onClick={() => setEditField('sleep_goal')}
          />
        </Section>

        {/* Theme */}
        <Section title="Appearance">
          <div className="flex gap-2 p-1">
            {themeOptions.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => handleSave('theme', value)}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  profile.theme === value
                    ? 'bg-primary text-white'
                    : 'bg-surface-light text-text-muted'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </Section>

        {/* Install App — only shows when browser supports PWA install */}
        {installPrompt && (
          <Section title="App">
            <button
              onClick={handleInstall}
              className="w-full flex items-center gap-3 px-4 py-3"
            >
              <Download className="w-5 h-5 text-primary" />
              <div className="text-left">
                <p className="text-sm text-text">Install FitCrew</p>
                <p className="text-xs text-text-muted">Add to home screen</p>
              </div>
            </button>
          </Section>
        )}

        {/* Notifications */}
        <Section title="Notifications">
          <Toggle
            label="Nudge alerts"
            checked={profile.notify_nudges}
            onChange={(v) => handleSave('notify_nudges', v)}
          />
          <Toggle
            label="Streak alerts"
            checked={profile.notify_streaks}
            onChange={(v) => handleSave('notify_streaks', v)}
          />
          <Toggle
            label="Challenge alerts"
            checked={profile.notify_challenges}
            onChange={(v) => handleSave('notify_challenges', v)}
          />
        </Section>

        {/* Security */}
        <Section title="Security">
          <button
            onClick={() => setShowChangePIN(true)}
            className="w-full flex items-center gap-3 px-4 py-3"
          >
            <KeyRound className="w-5 h-5 text-text-muted" />
            <span className="text-sm text-text">Change PIN</span>
          </button>
        </Section>

        {/* Account */}
        <Section title="Account">
          <button
            onClick={() => setShowLogoutConfirm(true)}
            className="w-full flex items-center gap-3 px-4 py-3"
          >
            <LogOut className="w-5 h-5 text-text-muted" />
            <span className="text-sm text-text">Log out</span>
          </button>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full flex items-center gap-3 px-4 py-3"
          >
            <Trash2 className="w-5 h-5 text-danger" />
            <span className="text-sm text-danger">Delete my account</span>
          </button>
        </Section>

        <p className="text-xs text-text-muted text-center pt-4">
          All dates use IST (Asia/Kolkata)
        </p>
      </div>

      {/* Edit Display Name Sheet */}
      <BottomSheet
        isOpen={editField === 'display_name'}
        onClose={() => setEditField(null)}
        title="Display Name"
      >
        <input
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          maxLength={30}
          className="w-full px-4 py-3 rounded-xl bg-bg text-text border border-surface-light focus:border-primary focus:outline-none mb-4"
        />
        {saveError && <p className="text-sm text-danger mb-2">Failed to save. Try again.</p>}
        <button
          onClick={() => handleSave('display_name', editValue)}
          disabled={saving || !editValue.trim()}
          className="w-full py-3 rounded-xl bg-primary text-white font-semibold disabled:opacity-40"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </BottomSheet>

      {/* Edit Weight Unit Sheet */}
      <BottomSheet
        isOpen={editField === 'weight_unit'}
        onClose={() => setEditField(null)}
        title="Weight Unit"
      >
        <div className="flex gap-3">
          {['kg', 'lbs'].map(unit => (
            <button
              key={unit}
              onClick={() => handleSave('weight_unit', unit)}
              className={`flex-1 py-3 rounded-xl font-medium ${
                profile.weight_unit === unit
                  ? 'bg-primary text-white'
                  : 'bg-bg text-text-muted'
              }`}
            >
              {unit}
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Edit Distance Unit Sheet */}
      <BottomSheet
        isOpen={editField === 'distance_unit'}
        onClose={() => setEditField(null)}
        title="Distance Unit"
      >
        <div className="flex gap-3">
          {['km', 'miles'].map(unit => (
            <button
              key={unit}
              onClick={() => handleSave('distance_unit', unit)}
              className={`flex-1 py-3 rounded-xl font-medium ${
                profile.distance_unit === unit
                  ? 'bg-primary text-white'
                  : 'bg-bg text-text-muted'
              }`}
            >
              {unit}
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Edit Water Goal Sheet */}
      <BottomSheet
        isOpen={editField === 'water_goal'}
        onClose={() => setEditField(null)}
        title="Daily Water Goal"
      >
        <div className="grid grid-cols-4 gap-3">
          {[2, 3, 4, 5, 6, 7, 8].map(n => (
            <button
              key={n}
              onClick={() => handleSave('water_goal', n)}
              className={`py-3 rounded-xl font-medium ${
                profile.water_goal === n
                  ? 'bg-primary text-white'
                  : 'bg-bg text-text-muted'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="text-xs text-text-muted mt-2">bottles per day</p>
      </BottomSheet>

      {/* Edit Sleep Goal Sheet */}
      <BottomSheet
        isOpen={editField === 'sleep_goal'}
        onClose={() => setEditField(null)}
        title="Daily Sleep Goal"
      >
        <div className="grid grid-cols-4 gap-3">
          {[5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 12].map(n => (
            <button
              key={n}
              onClick={() => handleSave('sleep_goal', n)}
              className={`py-3 rounded-xl font-medium text-sm ${
                profile.sleep_goal == n
                  ? 'bg-primary text-white'
                  : 'bg-bg text-text-muted'
              }`}
            >
              {n}h
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Change PIN Sheet */}
      <BottomSheet
        isOpen={showChangePIN}
        onClose={() => { setShowChangePIN(false); setPinError('') }}
        title="Change PIN"
      >
        <ChangePINFlow onComplete={handleChangePIN} error={pinError} />
      </BottomSheet>

      {/* Confirm Dialogs */}
      <ConfirmDialog
        isOpen={showLogoutConfirm}
        title="Log out?"
        message="You'll need your PIN to log back in."
        confirmLabel="Log out"
        onConfirm={handleLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete account?"
        message="This permanently deletes your account and all data. This cannot be undone."
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteAccount}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 px-1">
        {title}
      </h3>
      <div className="bg-surface rounded-xl divide-y divide-surface-light">
        {children}
      </div>
    </div>
  )
}

function Row({ label, value, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between px-4 py-3"
    >
      <span className="text-sm text-text">{label}</span>
      <span className="text-sm text-text-muted">{value} &rsaquo;</span>
    </button>
  )
}

function Toggle({ label, checked, onChange }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="text-sm text-text">{label}</span>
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

function ChangePINFlow({ onComplete, error }) {
  const [step, setStep] = useState('new')
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [localError, setLocalError] = useState('')

  const currentPin = step === 'confirm' ? confirmPin : pin

  function handleDigit(d) {
    if (currentPin.length >= 6) return
    const next = currentPin + d
    if (step === 'confirm') setConfirmPin(next)
    else setPin(next)
    setLocalError('')

    if (next.length === 6) {
      if (step === 'new') {
        setTimeout(() => setStep('confirm'), 150)
      } else {
        if (next !== pin) {
          setLocalError("PINs don't match")
          setConfirmPin('')
          setStep('new')
          setPin('')
        } else {
          onComplete(pin)
        }
      }
    }
  }

  function handleDelete() {
    if (step === 'confirm') setConfirmPin(p => p.slice(0, -1))
    else setPin(p => p.slice(0, -1))
  }

  const displayError = error || localError

  return (
    <div className="flex flex-col items-center">
      <p className="text-sm text-text-muted mb-4">
        {step === 'new' ? 'Enter new PIN' : 'Confirm new PIN'}
      </p>
      <div className="flex gap-3 mb-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className={`w-3.5 h-3.5 rounded-full ${
              i < currentPin.length ? 'bg-primary' : 'bg-surface-light'
            }`}
          />
        ))}
      </div>
      {displayError && <p className="text-sm text-danger mb-3">{displayError}</p>}
      <div className="grid grid-cols-3 gap-3">
        {[1,2,3,4,5,6,7,8,9].map(d => (
          <button key={d} onClick={() => handleDigit(String(d))} className="pin-btn bg-bg text-text">
            {d}
          </button>
        ))}
        <div />
        <button onClick={() => handleDigit('0')} className="pin-btn bg-bg text-text">0</button>
        <button onClick={handleDelete} className="pin-btn bg-bg text-text-muted text-xl">&larr;</button>
      </div>
    </div>
  )
}

// Apply theme to DOM
function applyTheme(theme) {
  localStorage.setItem('fitcrew-theme', theme)
  const root = document.documentElement

  if (theme === 'light') {
    root.classList.add('light')
    root.classList.remove('dark')
  } else if (theme === 'dark') {
    root.classList.remove('light')
    root.classList.add('dark')
  } else {
    // system
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    root.classList.toggle('light', !prefersDark)
    root.classList.toggle('dark', prefersDark)
  }
}

// Initialize theme on load
export function initTheme() {
  const saved = localStorage.getItem('fitcrew-theme') || 'system'
  applyTheme(saved)
}
