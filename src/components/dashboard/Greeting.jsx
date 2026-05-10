import { getHourIST } from '../../utils/dateUtils'

function getGreeting() {
  const hour = getHourIST()
  if (hour < 5) return 'Night owl'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  if (hour < 21) return 'Good evening'
  return 'Night owl'
}

export default function Greeting({ name }) {
  return (
    <div className="mb-4">
      <h2 className="text-2xl font-bold text-text">
        {getGreeting()}, {name || 'there'}
      </h2>
    </div>
  )
}
