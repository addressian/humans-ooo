import { useEffect, useRef, useState, type ReactNode } from 'react'

const THRESHOLD = 64

export function PullToRefresh({
  onRefresh,
  refreshing,
  children,
}: {
  onRefresh: () => void
  refreshing: boolean
  children: ReactNode
}) {
  const [offset, setOffset] = useState(0)
  const [armed, setArmed] = useState(false)
  const [pulling, setPulling] = useState(false)
  const onRefreshRef = useRef(onRefresh)
  onRefreshRef.current = onRefresh

  useEffect(() => {
    let startX = 0
    let startY = 0
    let active = false
    let current = 0

    const reset = () => {
      active = false
      current = 0
      setOffset(0)
      setArmed(false)
      setPulling(false)
    }

    const onStart = (event: TouchEvent) => {
      if (refreshing || event.touches.length !== 1 || window.scrollY > 0) return
      const touch = event.touches[0]
      if (!touch) return
      startX = touch.clientX
      startY = touch.clientY
      active = true
      setPulling(true)
    }

    const onMove = (event: TouchEvent) => {
      if (!active) return
      const touch = event.touches[0]
      if (!touch) return
      const dx = Math.abs(touch.clientX - startX)
      const dy = touch.clientY - startY
      if (dx > 8 && dx > dy) {
        active = false
        current = 0
        setOffset(0)
        setArmed(false)
        setPulling(false)
        return
      }
      if (dy <= 0 || window.scrollY > 0) {
        current = 0
        setOffset(0)
        setArmed(false)
        if (dy <= 0) active = false
        return
      }
      event.preventDefault()
      current = Math.min(112, dy * 0.45)
      setOffset(current)
      setArmed(current >= THRESHOLD)
    }

    const onEnd = () => {
      if (!active && current === 0) {
        setPulling(false)
        return
      }
      if (current >= THRESHOLD) onRefreshRef.current()
      reset()
    }

    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', onEnd)
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onEnd)
    }
  }, [refreshing])

  const label = refreshing ? '正在刷新' : armed ? '松开刷新' : '下拉刷新'
  const height = refreshing ? 36 : offset

  return (
    <div className={pulling ? 'pull-root is-pulling' : 'pull-root'}>
      <div className="pull-indicator" style={{ height }} role="status" aria-live="polite">
        {(offset > 8 || refreshing) && label}
      </div>
      {children}
    </div>
  )
}
