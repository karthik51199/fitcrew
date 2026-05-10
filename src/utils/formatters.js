export function formatNumber(num) {
  if (num == null || typeof num !== 'number' || !isFinite(num)) return '0'
  return num.toLocaleString()
}

// Format duration in minutes to human readable ("1h 30m")
export function formatDuration(minutes) {
  if (!minutes) return '0m'
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hrs === 0) return `${mins}m`
  if (mins === 0) return `${hrs}h`
  return `${hrs}h ${mins}m`
}

export function formatHours(hours) {
  if (hours == null) return '0h'
  const n = Number(hours)
  if (!isFinite(n)) return '0h'
  return `${n.toFixed(1)}h`
}

export function formatXP(amount) {
  if (amount == null || typeof amount !== 'number' || !isFinite(amount)) return '+0 XP'
  const sign = amount >= 0 ? '+' : ''
  return `${sign}${amount} XP`
}
