import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Delete, Loader2 } from 'lucide-react'

export default function PinPad({ username, isExistingUser, onBack }) {
  const { signIn, signUp, getLoginAttempts, recordFailedAttempt, clearLoginAttempts, isLockedOut } = useAuth()
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [phase, setPhase] = useState(isExistingUser ? 'enter' : 'create')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [lockoutEnd, setLockoutEnd] = useState(null)
  const [lockoutRemaining, setLockoutRemaining] = useState(0)
  const submittingRef = useRef(false)

  useEffect(() => {
    if (isExistingUser) {
      getLoginAttempts(username).then(attempts => {
        if (attempts && isLockedOut(attempts)) {
          setLockoutEnd(new Date(attempts.locked_until))
        }
      }).catch(() => {})
    }
  }, [username, isExistingUser])

  useEffect(() => {
    if (!lockoutEnd) return
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((lockoutEnd - Date.now()) / 1000))
      setLockoutRemaining(remaining)
      if (remaining <= 0) {
        setLockoutEnd(null)
        setError('')
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [lockoutEnd])

  function handleDigit(digit) {
    if (loading || lockoutEnd || submittingRef.current) return
    const current = phase === 'confirm' ? confirmPin : pin
    if (current.length >= 6) return

    const newPin = current + digit
    if (phase === 'confirm') {
      setConfirmPin(newPin)
    } else {
      setPin(newPin)
    }
    setError('')

    if (newPin.length === 6) {
      submittingRef.current = true
      setTimeout(() => handleComplete(newPin), 150)
    }
  }

  function handleDelete() {
    if (loading || lockoutEnd) return
    if (phase === 'confirm') {
      setConfirmPin(prev => prev.slice(0, -1))
    } else {
      setPin(prev => prev.slice(0, -1))
    }
    setError('')
  }

  async function handleComplete(currentPin) {
    if (phase === 'create') {
      submittingRef.current = false
      setPhase('confirm')
      return
    }

    if (phase === 'confirm') {
      if (currentPin !== pin) {
        setError("PINs don't match. Try again.")
        setConfirmPin('')
        setPhase('create')
        setPin('')
        submittingRef.current = false
        return
      }

      setLoading(true)
      try {
        await signUp(username, pin)
      } catch (err) {
        setError('Failed to create account. Try again.')
        setPin('')
        setConfirmPin('')
        setPhase('create')
        console.error(err)
      } finally {
        setLoading(false)
        submittingRef.current = false
      }
      return
    }

    // Sign in — separate success path from failure path
    setLoading(true)
    try {
      await signIn(username, currentPin)
      // Sign-in succeeded — clear attempts as fire-and-forget
      clearLoginAttempts(username).catch(() => {})
    } catch (err) {
      if (err?.message === 'Invalid login credentials') {
        await recordFailedAttempt(username)
      }
      const attempts = await getLoginAttempts(username).catch(() => null)
      if (attempts && isLockedOut(attempts)) {
        setLockoutEnd(new Date(attempts.locked_until))
        setError('Too many attempts. Try again later.')
      } else {
        const remaining = 5 - (attempts?.attempts || 0)
        setError(`Wrong PIN. ${remaining} attempt${remaining !== 1 ? 's' : ''} left.`)
      }
      setPin('')
    } finally {
      setLoading(false)
      submittingRef.current = false
    }
  }

  const dots = phase === 'confirm' ? confirmPin : pin
  const title = phase === 'create'
    ? 'Create your PIN'
    : phase === 'confirm'
    ? 'Confirm your PIN'
    : 'Enter your PIN'

  const subtitle = phase === 'create'
    ? `Welcome, ${username}! Choose a 6-digit PIN.`
    : phase === 'confirm'
    ? 'Enter it one more time.'
    : `Welcome back, ${username}`

  return (
    <div className="w-full max-w-sm mx-auto flex flex-col items-center">
      <button
        onClick={onBack}
        className="self-start text-text-muted text-sm mb-6 hover:text-text transition-colors"
      >
        &larr; Change username
      </button>

      <h2 className="text-xl font-bold text-text mb-1">{title}</h2>
      <p className="text-sm text-text-muted mb-8">{subtitle}</p>

      {/* PIN dots */}
      <div className="flex gap-3 mb-8">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className={`w-4 h-4 rounded-full transition-all ${
              i < dots.length ? 'bg-primary scale-110' : 'bg-surface-light'
            }`}
          />
        ))}
      </div>

      {/* Error / lockout */}
      {error && <p className="text-sm text-danger mb-4">{error}</p>}
      {lockoutEnd && lockoutRemaining > 0 && (
        <p className="text-sm text-text-muted mb-4">
          Locked for {Math.floor(lockoutRemaining / 60)}:{String(lockoutRemaining % 60).padStart(2, '0')}
        </p>
      )}

      {loading && (
        <Loader2 className="w-6 h-6 text-primary animate-spin mb-4" />
      )}

      {/* Number pad */}
      <div className="grid grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit => (
          <button
            key={digit}
            onClick={() => handleDigit(String(digit))}
            disabled={loading || !!lockoutEnd}
            className="pin-btn bg-surface text-text hover:bg-surface-light disabled:opacity-30"
          >
            {digit}
          </button>
        ))}
        <div /> {/* empty cell */}
        <button
          onClick={() => handleDigit('0')}
          disabled={loading || !!lockoutEnd}
          className="pin-btn bg-surface text-text hover:bg-surface-light disabled:opacity-30"
        >
          0
        </button>
        <button
          onClick={handleDelete}
          disabled={loading || !!lockoutEnd}
          className="pin-btn bg-surface text-text-muted hover:bg-surface-light disabled:opacity-30"
        >
          <Delete className="w-6 h-6" />
        </button>
      </div>
    </div>
  )
}
