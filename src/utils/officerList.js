// 把 IG 幹介貼文那種名單轉成一筆一筆的科幹資料（後台「貼上名單」用）。
//
//   ✦ 總幹　江丞宇
//   ✦ 文美　余宇倫・黃宥忻
//
// 每一行是「職位＋名字」，一個職位可以有好幾個人（用 ・、、、/ 或空白隔開）。
// 行首的符號（✦ ★ • - 數字. 之類）會自動去掉；空白行、只有一個詞的行會略過。
const BULLET = /^[\s　]*(?:[✦✧★☆•●○◆◇▪▫■□►▶➤→\-*·]+|\d+[.、)])[\s　]*/
const NAME_SEP = /[・·•、，,/／\s　]+/

export function parseOfficerList(text) {
  const rows = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(BULLET, '').trim()
    if (!line) continue
    // 職位和名字之間可能是全形空白、半形空白、冒號
    const m = line.match(/^(.+?)[\s　:：]+(.+)$/)
    if (!m) continue
    const position = m[1].trim()
    const names = m[2].split(NAME_SEP).map((n) => n.trim()).filter(Boolean)
    for (const name of names) rows.push({ position, name })
  }
  return rows.map((r, i) => ({ ...r, order: i + 1 }))
}
