let updating = false

self.addEventListener('install', () => {
  updating = self.registration.active !== null
})

// 已经打开的旧页面没有 controllerchange 监听时，由新的 worker 把窗口打开一次。
// 地址上的 sw-reload 保证同一次 activate 不会反复导航。
self.addEventListener('activate', (event) => {
  if (!updating) return
  event.waitUntil(reloadOpenWindows())
})

async function reloadOpenWindows() {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  await Promise.all(
    windows.map((client) => {
      if (!client.url || typeof client.navigate !== 'function') return undefined
      const url = new URL(client.url)
      if (url.searchParams.get('sw-reload') === '1') return undefined
      url.searchParams.set('sw-reload', '1')
      return client.navigate(url.href)
    }),
  )
}
