import { useState, useEffect } from 'react'
import { useFeed } from '../../hooks/useFeed'
import Avatar from '../shared/Avatar'
import { formatRelativeTime } from '../../utils/dateUtils'
import { Send } from 'lucide-react'

export default function CommentSection({ feedItemId }) {
  const { getComments, addComment } = useFeed()
  const [comments, setComments] = useState([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    getComments(feedItemId).then(setComments).catch(() => {})
  }, [feedItemId])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)
    try {
      const comment = await addComment(feedItemId, text.trim())
      setComments(prev => [...prev, comment])
      setText('')
    } catch (err) {
      console.error('Comment failed:', err)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mt-3 space-y-2">
      {comments.map(c => (
        <div key={c.id} className="flex items-start gap-2">
          <Avatar profile={c.profiles} size="sm" />
          <div>
            <span className="text-xs font-semibold text-text">
              {c.profiles?.display_name || c.profiles?.username}
            </span>
            <span className="text-xs text-text-muted ml-1">{c.text}</span>
            <p className="text-xs text-text-muted mt-0.5">{formatRelativeTime(c.created_at)}</p>
          </div>
        </div>
      ))}

      <form onSubmit={handleSubmit} className="flex items-center gap-2 mt-2">
        <input
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Add a comment..."
          maxLength={140}
          className="flex-1 px-3 py-1.5 rounded-full bg-bg text-text text-xs border border-surface-light focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="p-1.5 rounded-full bg-primary text-white disabled:opacity-30"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  )
}
