import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'

export default function ConfirmDialog({ isOpen, title, message, confirmLabel, danger, onConfirm, onCancel }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isOpen) {
      setError('')
      setConfirming(false)
    }
  }, [isOpen])

  if (!isOpen) return null

  async function handleConfirm() {
    if (confirming) return
    setConfirming(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.')
    } finally {
      setConfirming(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 animate-fade-in" onClick={confirming ? undefined : onCancel} />
      <div className="relative bg-surface rounded-2xl p-6 w-full max-w-sm animate-fade-in">
        <h3 className="text-lg font-bold text-text mb-2">{title}</h3>
        <p className="text-sm text-text-muted mb-6">{message}</p>
        {error && <p className="text-sm text-danger mb-4">{error}</p>}
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={confirming}
            className="flex-1 py-2.5 rounded-xl bg-surface-light text-text font-medium disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={confirming}
            className={`flex-1 py-2.5 rounded-xl font-medium text-white disabled:opacity-50 flex items-center justify-center gap-2 ${
              danger ? 'bg-danger' : 'bg-primary'
            }`}
          >
            {confirming ? <Loader2 className="w-4 h-4 animate-spin" /> : (confirmLabel || 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
