// 中文／英文切換（「我的帳號 → 設定 → 語言」）。存在這台裝置（localStorage cse-lang）。
// 做法：不改每個元件，直接把畫面上的中文換成英文（翻譯表 src/i18n/en.js，整段一樣才換），
// 用 MutationObserver 跟著 Vue 更新畫面；切回中文時把原本的字放回去。
// 沒在翻譯表裡的字（公告、活動等後台輸入的內容）維持中文。
import { ref } from 'vue'
import { EN, PATTERNS } from './en'
import { canForce } from '@/utils/mobileApp'

const KEY = 'cse-lang'
const ATTRS = ['aria-label', 'placeholder', 'title', 'data-cursor']
export const lang = ref(read())
const orig = new WeakMap() // 文字節點 → 原本的中文
const origAttr = new WeakMap() // 元素 → { attr: 原本的中文 }
let observer = null
// 預覽網址加 ?i18n=debug：把還沒翻的字收集起來，放在畫面右下角，方便補翻譯表（正式網站不會開）
const debugMode = typeof location !== 'undefined' && canForce() ? new URLSearchParams(location.search).get('i18n') : null
const debug = debugMode === 'debug' || debugMode === 'crawl'
const missing = new Set()
if (debug) {
  setInterval(() => {
    let box = document.getElementById('i18n-missing')
    if (!box) {
      box = document.createElement('pre')
      box.id = 'i18n-missing'
      box.setAttribute('data-no-i18n', '')
      box.style.cssText = 'position:fixed;right:0;bottom:0;z-index:9999;max-width:50vw;max-height:60vh;overflow:auto;margin:0;padding:8px;font:12px monospace;background:#ffe;color:#000;white-space:pre-wrap'
      document.body.appendChild(box)
    }
    box.textContent = 'I18N-MISSING ' + missing.size + '\n' + [...missing].join('\n')
  }, 1500)
}

function read() {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'zh'
  } catch (e) {
    return 'zh'
  }
}

function tr(s) {
  const key = s.trim()
  if (!key || !/[一-鿿\u3000-\u303f\uff00-\uffef]/.test(key)) return null
  let out = EN[key]
  if (out == null) {
    for (const [re, rep] of PATTERNS) if (re.test(key)) { out = key.replace(re, rep); break }
  }
  if (out == null) {
    if (debug) missing.add(key)
    return null
  }
  // 保留前後空白
  return s.replace(key, out)
}

function doText(node) {
  if (node.parentNode?.closest?.('[data-no-i18n]')) return
  const v = node.nodeValue
  const t = tr(v)
  if (t == null || t === v) return
  orig.set(node, v)
  node.nodeValue = t
}
function doEl(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute?.(a)
    if (!v) continue
    const t = tr(v)
    if (t == null || t === v) continue
    const m = origAttr.get(el) || {}
    m[a] = v
    origAttr.set(el, m)
    el.setAttribute(a, t)
  }
}
function walk(root) {
  if (root.nodeType === 3) return doText(root)
  if (root.nodeType !== 1 || root.closest?.('[data-no-i18n]')) return
  doEl(root)
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  let n
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) {
      const p = n.parentNode
      if (p && !/^(SCRIPT|STYLE|TEXTAREA|CODE)$/.test(p.nodeName)) doText(n)
    } else doEl(n)
  }
}

function start() {
  walk(document.body)
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target)
      else if (m.type === 'attributes') doEl(m.target)
      else m.addedNodes.forEach(walk)
    }
  })
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
}
function stop() {
  observer?.disconnect()
  observer = null
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  let n
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) {
      if (orig.has(n)) n.nodeValue = orig.get(n)
    } else {
      const m = origAttr.get(n)
      if (m) for (const [a, v] of Object.entries(m)) n.setAttribute(a, v)
    }
  }
}

export function setLang(v) {
  lang.value = v === 'en' ? 'en' : 'zh'
  try {
    localStorage.setItem(KEY, lang.value)
  } catch (e) {}
  apply()
}

function apply() {
  document.documentElement.lang = lang.value === 'en' ? 'en' : 'zh-Hant'
  stop()
  if (lang.value === 'en') start()
}

export function initI18n() {
  if (typeof document === 'undefined') return
  // 預覽網址可以加 ?lang=en 直接看英文
  const q = new URLSearchParams(location.search).get('lang')
  if (q === 'en' || q === 'zh') lang.value = q
  if (document.body) apply()
  else document.addEventListener('DOMContentLoaded', apply, { once: true })
}

// 預覽網址加 ?i18n=crawl：自動逛過每一頁，把還沒翻的字收集到右下角
export function crawlI18n(router) {
  if (debugMode !== 'crawl') return
  const pages = ['/calendar', '/news', '/news/site-115-craft', '/council', '/message', '/sig', '/awards', '/play', '/play/farm', '/play/fish', '/fees', '/more', '/security', '/changelog', '/terms', '/login', '/nope', '/']
  let i = 0
  const next = () => {
    if (i >= pages.length) return
    router.push({ path: pages[i++], query: { ...router.currentRoute.value.query } })
    setTimeout(next, 3500)
  }
  setTimeout(next, 3000)
}
