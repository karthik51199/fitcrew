import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Loader2 } from 'lucide-react'

const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/

export default function UsernameInput({ onSubmit }) {
  const { checkUsername, isRegistrationLocked } = useAuth()
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function handleChange(e) {
    const val = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
    setUsername(val)
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!USERNAME_REGEX.test(username)) {
      setError('3-20 characters, lowercase letters, numbers, underscores')
      return
    }

    setLoading(true)
    setError('')

    try {
      const exists = await checkUsername(username)

      if (!exists) {
        // New user — check if registration is locked
        const locked = await isRegistrationLocked()
        if (locked) {
          setError('Registration is closed. Contact the group admin.')
          setLoading(false)
          return
        }
      }

      onSubmit(username, exists)
    } catch (err) {
      setError('Something went wrong. Try again.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-sm mx-auto">
      <label htmlFor="username" className="block text-sm font-medium text-text-muted mb-2">
        What's your username?
      </label>
      <input
        id="username"
        type="text"
        value={username}
        onChange={handleChange}
        maxLength={20}
        autoFocus
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck="false"
        placeholder="e.g. alex"
        className="w-full px-4 py-3 rounded-xl bg-surface text-text text-lg border border-surface-light focus:border-primary focus:outline-none transition-colors"
      />
      {error && (
        <p className="mt-2 text-sm text-danger">{error}</p>
      )}
      <button
        type="submit"
        disabled={username.length < 3 || loading}
        className="mt-4 w-full py-3 rounded-xl bg-primary text-white font-semibold text-lg disabled:opacity-40 transition-opacity flex items-center justify-center gap-2"
      >
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Continue'}
      </button>
    </form>
  )
}
