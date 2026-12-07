function clearReloadParam(): void {
  const url = new URL(window.location.href)
  if (url.searchParams.get('sw-reload') !== '1') return
  url.searchParams.delete('sw-reload')
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
}

const RELOAD_GUARD_KEY = 'humans-ooo.sw-reload'
const RELOAD_GUARD_MS = 10_000
const RELOAD_FALLBACK_MS = 500

function reloadOnceWhenControlled(): void {
  let hadController = navigator.serviceWorker.controller !== null
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = navigator.serviceWorker.controller !== null
      return
    }
    window.setTimeout(() => {
      if (reloading) return
      const url = new URL(window.location.href)
      if (url.searchParams.get('sw-reload') === '1') return
      try {
        if (sessionStorage.getItem(RELOAD_GUARD_KEY) === '1') return
        sessionStorage.setItem(RELOAD_GUARD_KEY, '1')
      } catch {
        // 隐私模式没有 sessionStorage 时，这次页面里的标记仍然只刷新一次。
      }
      reloading = true
      url.searchParams.set('sw-reload', '1')
      window.location.replace(url.href)
    }, RELOAD_FALLBACK_MS)
  })
  window.setTimeout(() => {
    try {
      sessionStorage.removeItem(RELOAD_GUARD_KEY)
    } catch {
      // 标记留到下次打开再清掉，避免这次接管连续刷新。
    }
  }, RELOAD_GUARD_MS)
}

function watchForUpdates(registration: ServiceWorkerRegistration): void {
  const update = () => {
    void registration.update()
  }
  if (document.readyState === 'complete') update()
  else window.addEventListener('load', update, { once: true })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') update()
  })
}

export function registerAppUpdates(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  clearReloadParam()
  reloadOnceWhenControlled()
  void navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
      updateViaCache: 'none',
    })
    .then(watchForUpdates)
    .catch(() => {
      // 注册失败时页面仍可在线阅读，只是不能离线打开。
    })
}
