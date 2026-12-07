import { useEffect, useRef, useState, type ReactNode } from 'react'

const PTR_COPY = '正在测量人类生命体征……'
const OFFLINE_COPY = '断网了，AI 暂时找不到你。'
const RESISTANCE = 3
const DEAD_ZONE = 10
const TRIGGER_DISTANCE = 120
const MAX_OFFSET = 56
const HOLD_HEIGHT = 40
const VERTICAL_RATIO = 1.5

type PullAxis = 'pending' | 'pull' | 'ignore'

function isAtTop(): boolean {
  const tops = [window.scrollY, document.scrollingElement?.scrollTop ?? 0, document.body?.scrollTop ?? 0]
  return tops.every((top) => top <= 0)
}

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
    let originX: number | null = null
    let originY: number | null = null
    let axis: PullAxis = 'pending'
    let distance = 0

    const disarm = () => {
      originX = null
      originY = null
      axis = 'pending'
      distance = 0
    }

    const onStart = (event: TouchEvent) => {
      disarm()
      if (refreshingRef.current || !isAtTop()) return
      const touch = event.touches[0]
      if (!touch) return
      originX = touch.clientX
      originY = touch.clientY
    }

    const onMove = (event: TouchEvent) => {
      if (originX === null || originY === null) return
      if (refreshingRef.current || !isAtTop()) {
        disarm()
        setOffset(0)
        return
      }
      const touch = event.touches[0]
      if (!touch) return
      const dx = touch.clientX - originX
      const dy = touch.clientY - originY

      if (axis === 'pending') {
        if (Math.hypot(dx, dy) < DEAD_ZONE) return
        if (dy > Math.abs(dx) * VERTICAL_RATIO) axis = 'pull'
        else if (Math.abs(dx) > Math.abs(dy) * VERTICAL_RATIO) axis = 'ignore'
        else return
      }

      if (axis !== 'pull') return
      distance = dy
      setOffset(Math.min(MAX_OFFSET, Math.max(0, dy - DEAD_ZONE) / RESISTANCE))
    }

    const onEnd = () => {
      if (originY === null) return
      const triggered = axis === 'pull' && distance >= TRIGGER_DISTANCE && isAtTop()
      disarm()
      setOffset(0)
      if (triggered) {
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

  const height = refreshing || holding ? HOLD_HEIGHT : offset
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
