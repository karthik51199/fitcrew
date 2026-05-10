import { ChevronLeft } from 'lucide-react'

export default function ChartContainer({ title, onBack, children }) {
  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-primary mb-3">
        <ChevronLeft className="w-4 h-4" />
        Back to summary
      </button>
      <h3 className="text-sm font-semibold text-text mb-3">{title}</h3>
      <div className="bg-surface rounded-2xl p-4">
        {children}
      </div>
    </div>
  )
}
