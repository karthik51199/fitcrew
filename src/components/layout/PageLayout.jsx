import BottomNav from './BottomNav'

export default function PageLayout({ children, title }) {
  return (
    <div className="min-h-screen bg-bg pb-20">
      {title && (
        <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-sm border-b border-surface-light safe-top">
          <div className="max-w-lg mx-auto px-4 h-14 flex items-center">
            <h1 className="text-lg font-bold text-text">{title}</h1>
          </div>
        </header>
      )}
      <main className="max-w-lg mx-auto px-4 py-4">
        {children}
      </main>
      <BottomNav />
    </div>
  )
}
