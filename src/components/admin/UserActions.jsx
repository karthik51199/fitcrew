import { useState } from 'react'
import { Pause, Play, KeyRound, TrendingUp, Shield, ShieldOff, Trash2, Loader2 } from 'lucide-react'
import BottomSheet from '../layout/BottomSheet'
import ConfirmDialog from '../shared/ConfirmDialog'
import Avatar from '../shared/Avatar'
import { useAdmin } from '../../hooks/useAdmin'
import { useAuth } from '../../contexts/AuthContext'
import { useProfile } from '../../contexts/ProfileContext'

export default function UserActions({ member, isOpen, onClose, onActionComplete }) {
  const { user } = useAuth()
  const { profile } = useProfile()
  const { resetPin, deleteUser, toggleHold, toggleAdmin, adjustXP } = useAdmin()
  const [activeAction, setActiveAction] = useState(null) // 'pin' | 'xp'
  const [pinValue, setPinValue] = useState('')
  const [xpAmount, setXpAmount] = useState('')
  const [xpReason, setXpReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  if (!member || !profile?.is_admin) return null

  const isSelf = member.id === user?.id

  function resetState() {
    setActiveAction(null)
    setPinValue('')
    setXpAmount('')
    setXpReason('')
    setError('')
    setActionLoading(false)
  }

  function handleClose() {
    resetState()
    setShowDeleteConfirm(false)
    onClose()
  }

  async function runAction(fn) {
    if (actionLoading) return // rapid-tap guard
    setActionLoading(true)
    setError('')
    try {
      await fn()
      resetState()
      onActionComplete()
    } catch (err) {
      setError(err.message || 'Action failed')
      setActionLoading(false)
    }
  }

  async function handleToggleHold() {
    await runAction(() => toggleHold(member.id, !member.is_held))
  }

  async function handleResetPin() {
    if (pinValue.length !== 6) {
      setError('PIN must be 6 digits')
      return
    }
    await runAction(() => resetPin(member.id, pinValue))
  }

  async function handleAdjustXP() {
    const amt = parseInt(xpAmount)
    if (!amt || amt === 0) {
      setError('Enter a non-zero amount')
      return
    }
    if (!xpReason.trim()) {
      setError('Reason is required')
      return
    }
    await runAction(() => adjustXP(member.id, amt, xpReason.trim()))
  }

  async function handleToggleAdmin() {
    await runAction(() => toggleAdmin(member.id, !member.is_admin))
  }

  async function handleDelete() {
    setShowDeleteConfirm(false)
    setActionLoading(true)
    setError('')
    try {
      await deleteUser(member.id)
      resetState()
      onActionComplete()
      handleClose()
    } catch (err) {
      setError(err.message || 'Delete failed')
      setActionLoading(false)
    }
  }

  const actions = [
    {
      key: 'hold',
      icon: member.is_held ? Play : Pause,
      label: member.is_held ? 'Activate' : 'Hold',
      disabled: isSelf,
      onClick: handleToggleHold,
    },
    {
      key: 'pin',
      icon: KeyRound,
      label: 'Reset PIN',
      disabled: false,
      onClick: () => setActiveAction('pin'),
    },
    {
      key: 'xp',
      icon: TrendingUp,
      label: 'Adjust XP',
      disabled: false,
      onClick: () => setActiveAction('xp'),
    },
    {
      key: 'admin',
      icon: member.is_admin ? ShieldOff : Shield,
      label: member.is_admin ? 'Demote Admin' : 'Promote Admin',
      disabled: isSelf,
      onClick: handleToggleAdmin,
    },
    {
      key: 'delete',
      icon: Trash2,
      label: 'Delete User',
      danger: true,
      disabled: isSelf,
      onClick: () => setShowDeleteConfirm(true),
    },
  ]

  return (
    <>
      <BottomSheet isOpen={isOpen} onClose={handleClose} title="Member Actions">
        {/* Member header */}
        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-surface-light">
          <Avatar profile={member} size="lg" showFlame />
          <div>
            <p className="font-semibold text-text">{member.display_name || member.username}</p>
            <p className="text-sm text-text-muted">@{member.username}</p>
          </div>
        </div>

        {/* Error */}
        {error && (
          <p className="text-sm text-danger mb-3">{error}</p>
        )}

        {/* Inline forms */}
        {activeAction === 'pin' && (
          <div className="mb-4 p-3 bg-bg rounded-xl space-y-2">
            <p className="text-xs font-medium text-text-muted">New 6-digit PIN</p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinValue}
              onChange={e => { setPinValue(e.target.value.replace(/\D/g, '')); setError('') }}
              placeholder="000000"
              className="w-full px-3 py-2 rounded-lg bg-surface text-text border border-surface-light focus:border-primary focus:outline-none text-sm tracking-widest"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setActiveAction(null); setPinValue(''); setError('') }}
                className="flex-1 py-2 rounded-lg bg-surface-light text-text text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleResetPin}
                disabled={actionLoading || pinValue.length !== 6}
                className="flex-1 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-40 flex items-center justify-center gap-1"
              >
                {actionLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Set PIN'}
              </button>
            </div>
          </div>
        )}

        {activeAction === 'xp' && (
          <div className="mb-4 p-3 bg-bg rounded-xl space-y-2">
            <p className="text-xs font-medium text-text-muted">Adjust XP (use negative to deduct)</p>
            <input
              type="number"
              value={xpAmount}
              onChange={e => { setXpAmount(e.target.value); setError('') }}
              placeholder="e.g. 100 or -50"
              className="w-full px-3 py-2 rounded-lg bg-surface text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
            />
            <input
              type="text"
              value={xpReason}
              onChange={e => { setXpReason(e.target.value); setError('') }}
              placeholder="Reason"
              maxLength={200}
              className="w-full px-3 py-2 rounded-lg bg-surface text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setActiveAction(null); setXpAmount(''); setXpReason(''); setError('') }}
                className="flex-1 py-2 rounded-lg bg-surface-light text-text text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleAdjustXP}
                disabled={actionLoading}
                className="flex-1 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-40 flex items-center justify-center gap-1"
              >
                {actionLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Adjust'}
              </button>
            </div>
          </div>
        )}

        {/* Action buttons */}
        {!activeAction && (
          <div className="space-y-1">
            {actions.map(({ key, icon: Icon, label, danger, disabled, onClick }) => (
              <button
                key={key}
                onClick={onClick}
                disabled={disabled || actionLoading}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-colors disabled:opacity-30 ${
                  danger ? 'text-danger hover:bg-danger/10' : 'text-text hover:bg-surface-light'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-sm font-medium">{label}</span>
                {actionLoading && <Loader2 className="w-4 h-4 animate-spin ml-auto" />}
              </button>
            ))}
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete User"
        message={`Are you sure you want to permanently delete ${member.display_name || member.username}? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  )
}
