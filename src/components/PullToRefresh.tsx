import { useEffect, useRef, useState, type ReactNode } from 'react'

const PTR_COPY = '正在计算你的可替代率……'
const OFFLINE_COPY = '断网了，AI 暂时找不到你。'
const TRIGGER = 40

export function PullToRefresh({
  onRefresh,
  refreshing,
  online,
  children,
}: {
  onRefresh: () => void
  refreshing: boolean
  online: boolean
  children: ReactNode
}) {
  const [offset, setOffset] = useState(0)
  const [holding, setHolding] = useState(false)
  const onRefreshRef = useRef(onRefresh)
  const refreshingRef = useRef(refreshing)
  onRefreshRef.current = onRefresh
  refreshingRef.current = refreshing

  useEffect(() => {
    if (!refreshing) setHolding(false)
  }, [refreshing])

  useEffect(() => {
    let origin: number | null = null
    let delta = 0

    const onStart = (event: TouchEvent) => {
      if (refreshingRef.current || window.scrollY > 0) {
        origin = null
        return
      }
      const touch = event.touches[0]
      if (!touch) return
      origin = touch.clientY
      delta = 0
    }

    const onMove = (event: TouchEvent) => {
      if (origin === null) return
      const touch = event.touches[0]
      if (!touch) return
      delta = Math.max(0, touch.clientY - origin)
      setOffset(Math.min(56, delta * 0.5))
    }

    const onEnd = () => {
      if (origin === null) return
      const pulled = Math.min(56, delta * 0.5)
      origin = null
      delta = 0
      setOffset(0)
      if (pulled >= TRIGGER) {
        setHolding(true)
        onRefreshRef.current()
      }
    }

    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: true })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [])

  const height = refreshing || holding ? 40 : offset
  const label = online ? PTR_COPY : OFFLINE_COPY

  return (
    <div className="pull-root">
      <div className="ptr" style={{ height }} role="status" aria-live="polite">
        {height > 0 ? <span>{label}</span> : null}
      </div>
      {children}
    </div>
  )
}
