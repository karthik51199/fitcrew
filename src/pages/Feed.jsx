import { useState, useEffect, useRef } from 'react'
import PageLayout from '../components/layout/PageLayout'
import FeedItem from '../components/feed/FeedItem'
import { useFeed } from '../hooks/useFeed'
import { useCharts } from '../hooks/useCharts'
import { useAuth } from '../contexts/AuthContext'
import { useRealtime } from '../contexts/RealtimeContext'
import { Loader2 } from 'lucide-react'

export default function Feed() {
  const { user } = useAuth()
  const { getFeed } = useFeed()
  const { generateWeeklyRecap } = useCharts()
  const { newFeedItem } = useRealtime()
  const [items, setItems] = useState([])
  const [initialLoad, setInitialLoad] = useState(true)
  const itemsRef = useRef(items)
  itemsRef.current = items

  useEffect(() => {
    generateWeeklyRecap().catch(() => {})
    getFeed().then(data => {
      setItems(data)
      setInitialLoad(false)
    }).catch(() => setInitialLoad(false))
  }, [])

  useEffect(() => {
    if (!newFeedItem) return
    if (itemsRef.current.find(i => i.id === newFeedItem.id)) return
    getFeed().then(setItems).catch(() => {})
  }, [newFeedItem])

  return (
    <PageLayout title="Feed">
      {initialLoad && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
        </div>
      )}

      {!initialLoad && items.length === 0 && (
        <div className="flex flex-col items-center justify-center h-64 text-text-muted">
          <p className="text-sm">No activity yet</p>
          <p className="text-xs mt-1">Log a workout to get started!</p>
        </div>
      )}

      <div className="space-y-3">
        {items.map(item => (
          <FeedItem key={item.id} item={item} currentUserId={user?.id} />
        ))}
      </div>
    </PageLayout>
  )
}
