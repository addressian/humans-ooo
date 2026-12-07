import type { MouseEvent } from 'react'

export function jumpTo(event: MouseEvent<HTMLAnchorElement>, elementId: string) {
  event.preventDefault()
  const target = document.getElementById(elementId)
  if (!target) return
  const bar = document.querySelector('.topbar')
  const offset = (bar instanceof HTMLElement ? bar.getBoundingClientRect().height : 52) + 8
  const top = window.scrollY + target.getBoundingClientRect().top - offset
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' })
}
