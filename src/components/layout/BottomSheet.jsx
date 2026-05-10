import { useEffect } from 'react'
import { X } from 'lucide-react'

export default function BottomSheet({ isOpen, onClose, title, children }) {
  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 animate-fade-in"
        onClick={onClose}
      />
      {/* Sheet */}
      <div className="absolute bottom-16 left-0 right-0 bg-surface rounded-t-2xl animate-slide-up max-h-[90vh] flex flex-col safe-bottom">
        <div className="flex items-center justify-between px-4 py-3 border-b border-surface-light">
          <h2 className="text-lg font-semibold text-text">{title}</h2>
          <button
            onClick={onClose}
            className="p-2.5 -mr-1.5 rounded-full hover:bg-surface-light transition-colors"
          >
            <X className="w-5 h-5 text-text-muted" />
          </button>
        </div>
        <div className="overflow-y-auto p-4">
          {children}
        </div>
      </div>
    </div>
  )
}
