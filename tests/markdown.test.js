import { describe, it, expect } from 'vitest'
import { renderMarkdown, markdownExcerpt } from '../src/utils/markdown.js'

// 共學筆記的 Markdown 轉譯：重點是「escape-first」保證不會產生可執行的 HTML。
describe('markdown 轉譯：XSS 安全', () => {
  it('HTML 標籤被 escape，不會變成真的標籤', () => {
    const html = renderMarkdown('<script>alert(1)</script>')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('img onerror 之類的注入不會變成真的元素', () => {
    const html = renderMarkdown('<img src=x onerror=alert(1)>')
    expect(html).not.toContain('<img')
  })

  it('javascript: 連結不會變成可點的 <a>', () => {
    const html = renderMarkdown('[x](javascript:alert(1))')
    expect(html).not.toContain('<a ')
    expect(html).not.toContain('href=')
  })

  it('data: 連結也不接受', () => {
    const html = renderMarkdown('[x](data:text/html,<script>)')
    expect(html).not.toContain('<a ')
  })
})

describe('markdown 轉譯：基本語法', () => {
  it('https 連結會轉成 <a>，而且帶 rel=noopener', () => {
    const html = renderMarkdown('[Google](https://google.com)')
    expect(html).toContain('href="https://google.com"')
    expect(html).toContain('rel="noopener')
    expect(html).toContain('>Google</a>')
  })

  it('粗體、行內程式碼（程式碼裡的 < 也會 escape）', () => {
    expect(renderMarkdown('**hi**')).toContain('<strong>hi</strong>')
    expect(renderMarkdown('`x<y`')).toContain('<code>x&lt;y</code>')
  })

  it('標題：# → h2、## → h3', () => {
    expect(renderMarkdown('# Title')).toContain('<h2>Title</h2>')
    expect(renderMarkdown('## Sub')).toContain('<h3>Sub</h3>')
  })

  it('程式碼區塊裡的 HTML 全部 escape', () => {
    const html = renderMarkdown('```\n<b>&\n```')
    expect(html).toContain('<pre><code>&lt;b&gt;&amp;</code></pre>')
  })

  it('清單', () => {
    const html = renderMarkdown('- a\n- b')
    expect(html).toContain('<ul><li>a</li><li>b</li></ul>')
  })
})

describe('markdownExcerpt', () => {
  it('去掉符號、截斷長度', () => {
    expect(markdownExcerpt('# 標題\n**重點**內容')).toBe('標題 重點內容')
    expect(markdownExcerpt('a'.repeat(200), 10)).toHaveLength(11) // 10 字 + …
  })
})
