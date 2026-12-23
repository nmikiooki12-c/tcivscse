// 手機推播：收到通知就跳出來，點了打開那一頁。由 PWA 的 service worker 載入（vite.config.js 的 importScripts）。
// 內容是 scripts/send-push.mjs 送的 data：title、body、url（站內路徑）、id。
self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data?.json()?.data ?? {}
  } catch {
    /* 內容壞掉也要顯示一則，不然 iPhone 會取消這台裝置的通知 */
  }
  const url = typeof d.url === 'string' && /^\/(?![/\\])/.test(d.url) ? d.url : '/'
  event.waitUntil(
    self.registration.showNotification(d.title || '科網有新通知', {
      body: d.body || '',
      icon: '/icons/icon-192.png',
      tag: d.id || 'cse',
      lang: 'zh-Hant-TW',
      data: { url }
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const tab of tabs) {
        try {
          await tab.focus()
          if (await tab.navigate(url)) return
        } catch {
          /* 換下一個分頁，都不行就開新的 */
        }
      }
      await self.clients.openWindow(url)
    })()
  )
})
