import { useEffect, useState, useRef } from 'react'
import { formatXP } from '../../utils/formatters'

export default function XPPopup({ xpInfo, onDone }) {
  const [visible, setVisible] = useState(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    if (!xpInfo) return
    setVisible(true)
    let fadeTimer
    const showTimer = setTimeout(() => {
      setVisible(false)
      fadeTimer = setTimeout(() => onDoneRef.current?.(), 300)
    }, 1500)
    return () => {
      clearTimeout(showTimer)
      clearTimeout(fadeTimer)
    }
  }, [xpInfo])

  if (!xpInfo) return null

  return (
    <div
      className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-all duration-300 ${
        visible ? 'opacity-100 -translate-y-2' : 'opacity-0 -translate-y-8'
      }`}
    >
      <div className="bg-primary text-white px-4 py-2 rounded-full text-lg font-bold shadow-lg">
        {formatXP(xpInfo.amount)}
      </div>
    </div>
  )
}
