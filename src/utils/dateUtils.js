import { toZonedTime } from 'date-fns-tz'
import { format, formatDistanceToNow, parseISO } from 'date-fns'

const IST = 'Asia/Kolkata'

// Returns today's date in IST as a YYYY-MM-DD string
export function getTodayIST() {
  const now = new Date()
  const istNow = toZonedTime(now, IST)
  return format(istNow, 'yyyy-MM-dd')
}

// Returns the current time in IST as a Date object
export function getNowIST() {
  return toZonedTime(new Date(), IST)
}

// Returns the current hour in IST (0-23)
export function getHourIST() {
  const istNow = toZonedTime(new Date(), IST)
  return istNow.getHours()
}

// Format a date string for display
export function formatDate(dateStr) {
  if (!dateStr) return ''
  const date = parseISO(dateStr)
  return format(date, 'MMM d, yyyy')
}

// Format a timestamp for relative display ("2 hours ago")
export function formatRelativeTime(timestamp) {
  if (!timestamp) return ''
  const date = typeof timestamp === 'string' ? parseISO(timestamp) : timestamp
  return formatDistanceToNow(date, { addSuffix: true })
}

// Format a date string (YYYY-MM-DD) as short display ("Apr 30")
export function formatShortDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
}

// Convert a UTC timestamp to IST date string (YYYY-MM-DD)
export function toISTDateString(timestamp) {
  const ist = toZonedTime(new Date(timestamp), IST)
  return format(ist, 'yyyy-MM-dd')
}

// Get the start of the current week (Monday) in IST
export function getWeekStartIST() {
  const now = getNowIST()
  const day = now.getDay()
  const diff = day === 0 ? 6 : day - 1 // Monday = 0
  const monday = new Date(now)
  monday.setDate(now.getDate() - diff)
  return format(monday, 'yyyy-MM-dd')
}
