// 備註裡的網址：顯示成短短的網站名稱，不要整串網址塞在清單裡
const URL_RE = /https?:\/\/[^\s<>"'）)]+/g

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** 切成 [{ text }, { url, text }]，網址那段的 text 是網站名稱 */
export function splitNote(note = '') {
  const out = []
  let last = 0
  for (const m of String(note).matchAll(URL_RE)) {
    if (m.index > last) out.push({ text: note.slice(last, m.index) })
    out.push({ url: m[0], text: hostOf(m[0]) })
    last = m.index + m[0].length
  }
  if (last < note.length) out.push({ text: note.slice(last) })
  return out
}

/** 純文字版本（放在本身就是連結的列裡，不能再包一層連結） */
export function prettyNote(note = '') {
  return splitNote(note)
    .map((p) => p.text)
    .join('')
}
